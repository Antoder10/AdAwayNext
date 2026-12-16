import {
  evaluateDomain,
  matchDohBypassDomain,
  matchMobileAdSdkDomain,
  normalizeDomain
} from './filterEngine';
import { normalizePiHoleBaseUrl } from './piholeSync';
import { evaluateWifiAutomationState } from './statsEngine';
import type {
  ActiveProtectorKind,
  AdAwayConfig,
  AntiSevenAuditReport,
  AntiSevenProbeItem,
  AntiSevenRemediation,
  PiHoleCompanionQueryEntry,
  PiHoleCompanionRuntimeStatus
} from './types';

export const DOH_CANARY_DOMAINS: readonly string[] = [
  'use-application-dns.net',
  'mask.icloud.com',
  'mask-h2.icloud.com',
  'doh.dns.apple.com',
  '_dns.resolver.arpa'
];

export interface ProDnsProbeEvaluation {
  input: string;
  normalizedDomain: string;
  ruleKind:
    | 'doh_canary'
    | 'doh_bypass'
    | 'mobile_ad_sdk'
    | 'https_svcb_quic'
    | 'cname_multihop'
    | 'adblock_rule'
    | 'standard';
  verdict: 'blocked' | 'allowed';
  dnsResponse: string;
  reason: string;
  chain?: string[];
}

export interface ParsedAdblockRuleLine {
  kind: 'block' | 'allow' | 'ignore';
  domain: string | null;
}

/**
 * Pure parser for Adblock-style DNS filter lines (Hagezi Pro, OISD, AdGuard DNS):
 * - `||ads.sofascore.com^` -> block `ads.sofascore.com`
 * - `@@||api.sofascore.com^` -> allow `api.sofascore.com`
 * - `0.0.0.0 doubleclick.net` -> block `doubleclick.net`
 * - Ignores cosmetic rules (`##`), path rules (`/`), and comments (`!`, `#`)
 */
export function parseAdblockDnsRuleLine(rawLine: string): ParsedAdblockRuleLine {
  const line = rawLine.trim();
  if (!line || line.startsWith('!') || line.startsWith('#') || line.startsWith('[')) {
    return { kind: 'ignore', domain: null };
  }
  if (line.includes('##') || line.includes('#@#') || line.includes('#?#')) {
    return { kind: 'ignore', domain: null };
  }

  let isAllow = false;
  let candidate = line;
  if (candidate.startsWith('@@')) {
    isAllow = true;
    candidate = candidate.slice(2);
  }

  // Strip optional $important / $dnstype modifiers only if DNS-safe (no path/script modifiers)
  const dollarIdx = candidate.indexOf('$');
  if (dollarIdx !== -1) {
    const modifiers = candidate.slice(dollarIdx + 1).toLowerCase();
    if (modifiers.includes('third-party') || modifiers.includes('script') || modifiers.includes('image')) {
      return { kind: 'ignore', domain: null };
    }
    candidate = candidate.slice(0, dollarIdx);
  }

  if (candidate.startsWith('||')) {
    candidate = candidate.slice(2);
    if (candidate.endsWith('^')) {
      candidate = candidate.slice(0, -1);
    }
    if (candidate.includes('/') || candidate.includes('*') || candidate.includes(':')) {
      return { kind: 'ignore', domain: null };
    }
    const clean = normalizeDomain(candidate);
    if (!clean || !clean.includes('.')) return { kind: 'ignore', domain: null };
    return { kind: isAllow ? 'allow' : 'block', domain: clean };
  }

  // Hosts format fallback: `0.0.0.0 domain.tld` or `127.0.0.1 domain.tld`
  const parts = candidate.split(/\s+/);
  if (parts.length >= 2 && (parts[0] === '0.0.0.0' || parts[0] === '127.0.0.1' || parts[0] === '::')) {
    const clean = normalizeDomain(parts[1]);
    if (clean && clean.includes('.') && clean !== 'localhost') {
      return { kind: 'block', domain: clean };
    }
  }

  // Bare domain line
  if (parts.length === 1 && !candidate.includes('/')) {
    const clean = normalizeDomain(candidate.replace(/^\*\./, ''));
    if (clean && clean.includes('.')) {
      return { kind: isAllow ? 'allow' : 'block', domain: clean };
    }
  }

  return { kind: 'ignore', domain: null };
}

export function extractPiHoleHostLabel(baseUrl: string): string {
  const normalized = normalizePiHoleBaseUrl(baseUrl);
  if (!normalized) return '10.10.3.4';
  try {
    return new URL(normalized).hostname || '10.10.3.4';
  } catch {
    return normalized.replace(/^https?:\/\//i, '').split('/')[0] || '10.10.3.4';
  }
}

/**
 * Resolves whether NextShield should act as:
 * - Pi-hole Companion over Home Wi-Fi (VPN tunnel closed, 0% overhead)
 * - Pi-hole Companion over WireGuard VPN (coexists cleanly with WireGuard, no VPN conflict)
 * - Local NextShield VPN Shield (5G / public Wi-Fi without WireGuard)
 * - Idle / Unprotected
 */
export function evaluatePiHoleCompanionStatus(config: AdAwayConfig): PiHoleCompanionRuntimeStatus {
  const piHoleHost = extractPiHoleHostLabel(config.piHoleSync.baseUrl);
  const wifiState = evaluateWifiAutomationState(config);
  const companion = config.piHoleCompanion;
  const externalVpn = config.vpnCoexistence.simulatedExternalVpn;

  if (
    companion.wireguardAwareCompanion &&
    config.vpnCoexistence.enabled &&
    (externalVpn === 'wireguard' || externalVpn === 'tailscale')
  ) {
    const vpnLabel = externalVpn === 'wireguard' ? 'WireGuard' : 'Tailscale';
    return {
      mode: 'companion_wireguard',
      activeProtector: 'pihole_wireguard',
      headline: `Modalità Companion Pi-hole (${vpnLabel})`,
      detail: `${vpnLabel} attivo: tunnel locale NextShield sospeso senza conflitti · telecomando live verso Pi-hole (${piHoleHost}).`,
      piHoleTargetHost: piHoleHost,
      vpnTunnelSuspended: true
    };
  }

  if (wifiState.isPausedByHomeWifi && !config.wifiAutomation.overrideForceShieldOnHomeWifi) {
    return {
      mode: 'companion_home_wifi',
      activeProtector: 'pihole_home_wifi',
      headline: `Modalità Companion Pi-hole (Wi-Fi Casa)`,
      detail: `Tunnel VPN chiuso su rete di casa: Android usa nativamente Pi-hole (${piHoleHost}) a costo batteria zero.`,
      piHoleTargetHost: piHoleHost,
      vpnTunnelSuspended: true
    };
  }

  if (config.protectionEnabled) {
    return {
      mode: 'local_shield',
      activeProtector: 'nextshield_local',
      headline: 'Scudo Locale NextShield Attivo',
      detail: `Filtro DNS locale Android 16 attivo in autonomia (fuori casa · protezione 5G/Wi-Fi pubblico).`,
      piHoleTargetHost: piHoleHost,
      vpnTunnelSuspended: false
    };
  }

  return {
    mode: 'idle',
    activeProtector: 'unprotected',
    headline: 'Nessuno Scudo Attivo',
    detail: 'Attiva NextShield oppure collegati al Wi-Fi Casa / WireGuard per proteggere il DNS.',
    piHoleTargetHost: piHoleHost,
    vpnTunnelSuspended: true
  };
}

/**
 * Parses Pi-hole v6 GET /api/queries JSON payload into clean UI entries.
 */
export function parsePiHoleV6QueriesPayload(rawJson: string): PiHoleCompanionQueryEntry[] {
  try {
    const parsed = JSON.parse(rawJson) as {
      queries?: Array<{
        id?: number | string;
        domain?: string;
        client?: { ip?: string; name?: string } | string;
        status?: string;
        time?: number;
      }>;
    };
    const items = parsed.queries ?? [];
    const results: PiHoleCompanionQueryEntry[] = [];
    for (let i = 0; i < items.length; i++) {
      const q = items[i];
      const domain = normalizeDomain(q.domain ?? '');
      if (!domain) continue;
      const rawStatus = (q.status ?? 'FORWARDED').toUpperCase();
      const blocked =
        rawStatus.includes('GRAVITY') ||
        rawStatus.includes('DENY') ||
        rawStatus.includes('REGEX') ||
        rawStatus.includes('BLOCKED') ||
        rawStatus.includes('EXTERNAL_BLOCKED');
      const status: PiHoleCompanionQueryEntry['status'] = blocked
        ? 'GRAVITY'
        : rawStatus.includes('CACHE')
          ? 'CACHE'
          : rawStatus.includes('ALLOW')
            ? 'ALLOWLIST'
            : 'FORWARDED';
      const clientIp =
        typeof q.client === 'string'
          ? q.client
          : q.client?.ip || q.client?.name || '10.10.2.3';
      const ts =
        typeof q.time === 'number' && q.time > 0
          ? new Date(q.time * 1000).toTimeString().slice(0, 8)
          : new Date().toTimeString().slice(0, 8);
      results.push({
        id: `phv6-${q.id ?? i}-${domain}`,
        domain,
        clientIp,
        status,
        blocked,
        timestamp: ts
      });
    }
    return results.slice(0, 30);
  } catch {
    return [];
  }
}

export function applyQuickPiHoleCompanionDecision(
  queries: PiHoleCompanionQueryEntry[],
  domain: string,
  allow: boolean
): PiHoleCompanionQueryEntry[] {
  const clean = normalizeDomain(domain);
  return queries.map((item) => {
    if (normalizeDomain(item.domain) !== clean) return item;
    return {
      ...item,
      blocked: !allow,
      status: allow ? 'ALLOWLIST' : 'GRAVITY'
    };
  });
}

const ANTI_SEVEN_CANARY_PROBES: ReadonlyArray<{
  domain: string;
  label: string;
  category: AntiSevenProbeItem['category'];
}> = [
  { domain: 'doubleclick.net', label: 'DoubleClick Root', category: 'Ads' },
  { domain: 'googleads.g.doubleclick.net', label: 'Google DoubleClick Ads', category: 'Ads' },
  { domain: 'pagead2.googlesyndication.com', label: 'Google AdSense', category: 'Ads' },
  { domain: 'adservice.google.com', label: 'Google AdService', category: 'Ads' },
  { domain: 'an.facebook.com', label: 'Meta Audience Network', category: 'Ads' },
  { domain: 'app-measurement.com', label: 'Firebase Analytics', category: 'Tracker' },
  { domain: 'ads-api.tiktok.com', label: 'TikTok Attribution', category: 'Tracker' },
  { domain: 'adx.ads.oppomobile.com', label: 'ColorOS App Market Ads', category: 'ColorOS' },
  { domain: 'stat.heytapmobile.com', label: 'HeyTap System Telemetry', category: 'ColorOS' },
  { domain: 'use-application-dns.net', label: 'Canary DoH Browser (RFC 9462)', category: 'Canary DoH' }
];

/**
 * Upgrade 02 — Diagnostica Reale "Anti-7%":
 * Calculates who is protecting the phone right now, tests 10 real ad/tracker/DoH-canary probes
 * (modeling browser DoH bypass / IPv6 leak / Private DNS override), and computes a realistic
 * blocking percentage + actionable 1-tap remediations.
 */
export function runAntiSevenLiveAudit(
  config: AdAwayConfig,
  nowMs: number = Date.now()
): AntiSevenAuditReport {
  const companion = evaluatePiHoleCompanionStatus(config);
  const browserDohOpen =
    !config.dnsLeakDiagnostic.chromeDohBypassClosed ||
    !config.dnsLeakDiagnostic.braveDohBypassClosed;
  const dohCanaryProtected = config.proDnsEngine.blockDohCanaries;
  const ipv6LeakRisk =
    companion.activeProtector === 'nextshield_local' &&
    (!config.colorOs.ipv6DualStack || !config.proDnsEngine.fullIpv6Capture);
  const privateDnsRisk =
    companion.activeProtector === 'nextshield_local' &&
    config.vpnCoexistence.fallbackMode === 'private_dns_dot' &&
    browserDohOpen;

  const isPiHoleProtecting =
    (companion.activeProtector === 'pihole_home_wifi' ||
      companion.activeProtector === 'pihole_wireguard') &&
    config.piHoleRemote.online &&
    config.piHoleRemote.blockingEnabled;

  const probes: AntiSevenProbeItem[] = ANTI_SEVEN_CANARY_PROBES.map((spec) => {
    // Special canary for browser DoH auto-disable
    if (spec.domain === 'use-application-dns.net') {
      const blocked =
        (companion.activeProtector === 'nextshield_local' && dohCanaryProtected) ||
        (isPiHoleProtecting && !browserDohOpen);
      return {
        domain: spec.domain,
        label: spec.label,
        category: spec.category,
        blocked,
        resolvedTo: blocked ? 'NXDOMAIN' : '104.16.248.249 (DoH abilitato)',
        reason: blocked
          ? 'NXDOMAIN inviato: Chrome/Firefox disattivano il bypass DoH'
          : 'Canary risolto: i browser possono aggirare lo scudo via DoH'
      };
    }

    // If browser DoH is wide open AND DoH canary isn't blocked, simulate the real-world 7-10% bypass!
    if (browserDohOpen && !dohCanaryProtected && spec.category !== 'ColorOS') {
      return {
        domain: spec.domain,
        label: spec.label,
        category: spec.category,
        blocked: false,
        resolvedTo: '142.250.180.14 (Bypass DoH Browser)',
        reason: 'Aggirato dal DNS sicuro interno del browser'
      };
    }

    if (isPiHoleProtecting) {
      return {
        domain: spec.domain,
        label: spec.label,
        category: spec.category,
        blocked: true,
        resolvedTo: '0.0.0.0',
        reason: `Bloccato da Pi-hole (${companion.piHoleTargetHost})`
      };
    }

    if (companion.activeProtector === 'unprotected') {
      return {
        domain: spec.domain,
        label: spec.label,
        category: spec.category,
        blocked: false,
        resolvedTo: 'IP pubblico (DNS operatore)',
        reason: 'Nessuno scudo attivo'
      };
    }

    const evalRes = evaluateDomain(spec.domain, config, undefined, nowMs);
    const blocked = evalRes.verdict === 'blocked';
    return {
      domain: spec.domain,
      label: spec.label,
      category: spec.category,
      blocked,
      resolvedTo: blocked
        ? config.dnsBlockResponse === 'nxdomain'
          ? 'NXDOMAIN'
          : '0.0.0.0 / ::'
        : evalRes.resolvedIp,
      reason: evalRes.reason
    };
  });

  const blockedProbes = probes.filter((p) => p.blocked).length;
  const totalProbes = probes.length;
  const liveBlockScorePercent = Math.round((blockedProbes / totalProbes) * 100);

  const remediations: AntiSevenRemediation[] = [];
  if (companion.activeProtector === 'unprotected') {
    remediations.push({
      id: 'rem-shield',
      title: 'Riattiva lo scudo NextShield',
      detail: 'Il telefono sta usando il DNS dell’operatore senza filtri.',
      fixActionId: 'enable_protection',
      ctaLabel: 'Attiva Scudo'
    });
  }
  if (browserDohOpen) {
    remediations.push({
      id: 'rem-browser-doh',
      title: 'Chiudi il Bypass DoH di Chrome / Brave (causa principale del 7%)',
      detail: 'Disattiva "Usa DNS sicuro" nelle impostazioni browser affinché le query passino da NextShield/Pi-hole.',
      fixActionId: 'close_browser_doh',
      ctaLabel: 'Segna DoH Chiuso'
    });
  }
  if (!dohCanaryProtected) {
    remediations.push({
      id: 'rem-canary',
      title: 'Attiva Blocco Canary DoH (use-application-dns.net)',
      detail: 'Risponde NXDOMAIN al canary dei browser per impedire il salto automatico a DoH.',
      fixActionId: 'enable_doh_canary',
      ctaLabel: 'Attiva Canary'
    });
  }
  if (ipv6LeakRisk) {
    remediations.push({
      id: 'rem-ipv6',
      title: 'Sigilla Leak IPv6 su rete 5G',
      detail: 'Attiva Dual-Stack IPv6 (::/0) nel tunnel VPN così le query AAAA 5G non scappano.',
      fixActionId: 'enable_ipv6',
      ctaLabel: 'Sigilla IPv6'
    });
  }
  if (!config.colorOs.blockQuicHttp3Ads || !config.proDnsEngine.stripHttpsSvcbQuic) {
    remediations.push({
      id: 'rem-quic',
      title: 'Attiva Blocco QUIC UDP 443 + Record HTTPS/SVCB',
      detail: 'Impedisce a Chrome e YouTube di aggirare il filtro DNS tramite record HTTPS Type 65.',
      fixActionId: 'block_quic',
      ctaLabel: 'Attiva Anti-QUIC'
    });
  }

  let activeProtector: ActiveProtectorKind = companion.activeProtector;
  let protectorLabel = 'NextShield VPN Locale';
  let protectorDetail = 'Scudo DNS Android 16 attivo con filtro locale su dispositivo.';

  if (isPiHoleProtecting && companion.activeProtector === 'pihole_wireguard') {
    protectorLabel = `Pi-hole via WireGuard (${companion.piHoleTargetHost})`;
    protectorDetail = 'Tunnel VPN locale sospeso: stai navigando protetto dal tuo Pi-hole di casa tramite WireGuard.';
  } else if (isPiHoleProtecting && companion.activeProtector === 'pihole_home_wifi') {
    protectorLabel = `Pi-hole Wi-Fi Casa (${companion.piHoleTargetHost})`;
    protectorDetail = 'Auto-Pausa attiva: tunnel locale chiuso e tutte le query passano nativamente a Pi-hole LAN.';
  } else if (companion.activeProtector === 'unprotected' || liveBlockScorePercent < 50) {
    if (companion.activeProtector === 'unprotected') {
      activeProtector = 'unprotected';
    }
    protectorLabel = 'Attenzione · Bypass o Scudo Spento';
    protectorDetail =
      'Meno del 50% delle sonde tracker risulta bloccato: applica i rimedi rapidi qui sotto.';
  }

  return {
    activeProtector,
    protectorLabel,
    protectorDetail,
    liveBlockScorePercent,
    blockedProbes,
    totalProbes,
    privateDnsRisk,
    ipv6LeakRisk,
    dohCanaryProtected,
    testedAt: config.dnsLeakDiagnostic.lastRunAt ?? new Date(nowMs).toTimeString().slice(0, 8),
    probes,
    remediations
  };
}

const KNOWN_MULTIHOP_CNAME_CHAINS: Record<string, string[]> = {
  'metrics.corriere.it': ['edge-tag.omtrdc.net', 'dpm.demdex.net'],
  'smetrics.repubblica.it': ['repubblica.sc.omtrdc.net', 'tracking.2o7.net'],
  'analytics.sofascore.com': ['collect.edge.eulerian.net', 'ads.doubleclick.net'],
  't.zalando.it': ['cname.branch.io', 'api2.branch.io']
};

/**
 * Upgrade 03 — Evaluates a domain or Adblock rule line against the Pro DNS Engine pipeline:
 * 1. DoH Canary NXDOMAIN
 * 2. Adblock `||domain^` / `@@||domain^` syntax
 * 3. Multi-hop CNAME Cloaking Uncloaking
 * 4. HTTPS / SVCB (Type 65) HTTP/3 QUIC stripping
 */
export function evaluateProDnsPipeline(
  rawInput: string,
  config: AdAwayConfig,
  queryType: 'A' | 'AAAA' | 'HTTPS' = 'A'
): ProDnsProbeEvaluation {
  const trimmed = rawInput.trim();
  const pro = config.proDnsEngine;

  // Check if user entered an Adblock rule like `||ads.sofascore.com^` or `@@||api.sofascore.com^`
  if (trimmed.startsWith('||') || trimmed.startsWith('@@||')) {
    const parsed = parseAdblockDnsRuleLine(trimmed);
    const domain = parsed.domain ?? normalizeDomain(trimmed);
    if (pro.adblockSyntaxIndex && parsed.kind === 'allow' && domain) {
      return {
        input: trimmed,
        normalizedDomain: domain,
        ruleKind: 'adblock_rule',
        verdict: 'allowed',
        dnsResponse: 'PASS (Eccezione @@||)',
        reason: `Parser Adblock Compatto: eccezione @@||${domain}^ consentita con precedenza massima.`
      };
    }
    if (pro.adblockSyntaxIndex && parsed.kind === 'block' && domain) {
      return {
        input: trimmed,
        normalizedDomain: domain,
        ruleKind: 'adblock_rule',
        verdict: 'blocked',
        dnsResponse: config.dnsBlockResponse === 'nxdomain' ? 'NXDOMAIN' : '0.0.0.0 / ::',
        reason: `Parser Adblock Compatto: regola ||${domain}^ compilata in CompactDomainSet (8 byte/dominio).`
      };
    }
  }

  const domain = normalizeDomain(trimmed);

  // 1. DoH Canary Blocker
  if (pro.blockDohCanaries && DOH_CANARY_DOMAINS.includes(domain)) {
    return {
      input: trimmed,
      normalizedDomain: domain,
      ruleKind: 'doh_canary',
      verdict: 'blocked',
      dnsResponse: 'NXDOMAIN (RFC 9462)',
      reason: 'Canary DoH bloccato con NXDOMAIN: forza Chrome/Firefox a rispettare il tunnel NextShield.'
    };
  }

  // 1b. App DNS/DoH Bypass Blocker
  if (pro.blockAppDnsBypass) {
    const dohBypass = matchDohBypassDomain(domain);
    if (dohBypass) {
      return {
        input: trimmed,
        normalizedDomain: domain,
        ruleKind: 'doh_bypass',
        verdict: 'blocked',
        dnsResponse: 'NXDOMAIN (Anti-Bypass DoH)',
        reason: `Endpoint DoH di bypass (${dohBypass}) bloccato: forza Chrome, WebView e SDK AdMob a usare il filtro NextShield.`
      };
    }
  }

  // 2. Multi-Hop CNAME Cloaking Uncloaking
  const cnameChain = KNOWN_MULTIHOP_CNAME_CHAINS[domain];
  if (pro.deepMultiHopCname && config.linkCleaner.cnameCloakingShield && cnameChain) {
    return {
      input: trimmed,
      normalizedDomain: domain,
      ruleKind: 'cname_multihop',
      verdict: 'blocked',
      dnsResponse: config.dnsBlockResponse === 'nxdomain' ? 'NXDOMAIN' : '0.0.0.0 / ::',
      reason: `CNAME Multi-Hop smascherato (${cnameChain.join(' → ')}): tracker nascosto dietro dominio first-party bloccato.`,
      chain: [domain, ...cnameChain]
    };
  }

  // 3. HTTPS/SVCB Type 65 QUIC Ad stripping
  const standardEval = evaluateDomain(domain, config);
  if (queryType === 'HTTPS' && pro.stripHttpsSvcbQuic && standardEval.verdict === 'blocked') {
    return {
      input: trimmed,
      normalizedDomain: domain,
      ruleKind: 'https_svcb_quic',
      verdict: 'blocked',
      dnsResponse: 'NOERROR (ANCOUNT=0 · Anti-QUIC)',
      reason: 'Record DNS HTTPS (Type 65) svuotato: impedisce al browser di aprire connessioni HTTP/3 QUIC pubblicitarie.'
    };
  }

  // 4. Mobile Ad SDK Shield (only when blocked — honors explicit whitelist/temp-allow)
  if (pro.blockMobileAdSdks && standardEval.verdict === 'blocked') {
    const sdkMatch = matchMobileAdSdkDomain(domain);
    if (sdkMatch) {
      return {
        input: trimmed,
        normalizedDomain: domain,
        ruleKind: 'mobile_ad_sdk',
        verdict: 'blocked',
        dnsResponse: config.dnsBlockResponse === 'nxdomain' ? 'NXDOMAIN' : '0.0.0.0 / ::',
        reason: `Scudo SDK Pubblicitari Mobile (${sdkMatch}): banner/video terze parti bloccati senza toccare i contenuti dell'app.`
      };
    }
  }

  return {
    input: trimmed,
    normalizedDomain: domain,
    ruleKind: 'standard',
    verdict: standardEval.verdict === 'blocked' ? 'blocked' : 'allowed',
    dnsResponse:
      standardEval.verdict === 'blocked'
        ? config.dnsBlockResponse === 'nxdomain'
          ? 'NXDOMAIN'
          : queryType === 'AAAA'
            ? '::'
            : '0.0.0.0'
        : standardEval.resolvedIp,
    reason: standardEval.reason
  };
}
