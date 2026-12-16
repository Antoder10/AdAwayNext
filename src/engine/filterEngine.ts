import { inspectPhishingInput } from './antiPhishingEngine';
import { UPSTREAM_DNS_PROVIDERS } from './defaults';
import {
  evaluateAppFirewallPolicy,
  isDomainTemporarilyHealed,
  matchEmailSpyPixel
} from './nextLevelShieldEngine';
import type { AdAwayConfig, FilterEvaluation, TemporaryAllowRule } from './types';
import { inspectAiOemDnsQuery, inspectBankingDnsQuery } from './wave6ShieldsEngine';

const DOMAIN_REGEX = /^(\*\.)?([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/i;
const IPV4_REGEX = /^(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)(\.(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)){3}$/;

export function normalizeDomain(input: string): string {
  let cleaned = input.trim().toLowerCase();
  cleaned = cleaned.replace(/^https?:\/\//, '');
  cleaned = cleaned.split('/')[0] ?? '';
  cleaned = cleaned.split('?')[0] ?? '';
  cleaned = cleaned.split('#')[0] ?? '';
  cleaned = cleaned.replace(/:\d+$/, '');
  cleaned = cleaned.replace(/\.+$/, '');
  return cleaned;
}

export function isValidDomainPattern(input: string): boolean {
  const normalized = normalizeDomain(input);
  if (!normalized || normalized.length > 253) return false;
  return DOMAIN_REGEX.test(normalized);
}

export function isValidIpv4(input: string): boolean {
  return IPV4_REGEX.test(input.trim());
}

export function isValidSourceUrl(input: string): boolean {
  try {
    const url = new URL(input.trim());
    return url.protocol === 'https:' || url.protocol === 'http:';
  } catch {
    return false;
  }
}

/**
 * Matches a queried domain against an AdAway host rule.
 * Supports exact match, wildcard prefix (*.example.com), and subdomain inheritance for standard hosts.
 */
export function matchesHostPattern(domain: string, pattern: string): boolean {
  const cleanDomain = normalizeDomain(domain);
  const cleanPattern = normalizeDomain(pattern);
  if (!cleanDomain || !cleanPattern) return false;

  if (cleanPattern.startsWith('*.')) {
    const base = cleanPattern.slice(2);
    return cleanDomain === base || cleanDomain.endsWith(`.${base}`);
  }

  return cleanDomain === cleanPattern || cleanDomain.endsWith(`.${cleanPattern}`);
}

export function getActiveTemporaryAllows(
  config: AdAwayConfig,
  nowMs: number = Date.now()
): TemporaryAllowRule[] {
  const list = Array.isArray(config.temporaryAllowlist) ? config.temporaryAllowlist : [];
  return list
    .filter((rule) => rule.expiresAtMs > nowMs && Boolean(normalizeDomain(rule.host)))
    .sort((a, b) => a.expiresAtMs - b.expiresAtMs);
}

export function formatRemainingDuration(
  expiresAtMs: number,
  nowMs: number = Date.now()
): string {
  const remainingSec = Math.max(0, Math.ceil((expiresAtMs - nowMs) / 1000));
  const hours = Math.floor(remainingSec / 3600);
  const minutes = Math.floor((remainingSec % 3600) / 60);
  const seconds = remainingSec % 60;
  if (hours > 0) {
    return `${hours}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
  }
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

function deterministicLatency(domain: string, base: number): number {
  let hash = 0;
  for (let i = 0; i < domain.length; i += 1) {
    hash = (hash * 31 + domain.charCodeAt(i)) % 1000;
  }
  return base + (hash % 14);
}

export const DOH_BYPASS_DOMAINS: readonly string[] = [
  'dns.google',
  'dns.google.com',
  'cloudflare-dns.com',
  'mozilla.cloudflare-dns.com',
  'one.one.one.one',
  'dns.quad9.net',
  'doh.opendns.com',
  'dns.adguard-dns.com',
  'dns.nextdns.io',
  'doh.cleanbrowsing.org',
  'doh.pub',
  'dns.alidns.com'
];

export const MOBILE_AD_SDK_DOMAINS: readonly string[] = [
  'applovin.com',
  'applvn.com',
  'unityads.unity3d.com',
  'vungle.com',
  'liftoff.io',
  'ironsrc.com',
  'supersonicads.com',
  'ogury.co',
  'ogury.io',
  'presage.io',
  'inmobi.com',
  'inmobicdn.net',
  'bidmachine.io',
  'mintegral.com',
  'rayjump.com',
  'pangle.io',
  'pangleglobal.com',
  'fyber.com',
  'inner-active.mobi',
  'amazon-adsystem.com',
  'criteo.com',
  'criteo.net',
  'pubmatic.com',
  'rubiconproject.com',
  'openx.net',
  'casalemedia.com',
  'taboola.com',
  'outbrain.com',
  'moloco.com',
  'doubleclick.net',
  'googlesyndication.com',
  'googleadservices.com',
  'adservice.google.com',
  'app-measurement.com'
];

function matchesDomainSuffixList(normalizedDomain: string, list: readonly string[]): string | null {
  for (const suffix of list) {
    if (normalizedDomain === suffix || normalizedDomain.endsWith(`.${suffix}`)) {
      return suffix;
    }
  }
  return null;
}

export function matchDohBypassDomain(domain: string): string | null {
  return matchesDomainSuffixList(normalizeDomain(domain), DOH_BYPASS_DOMAINS);
}

export function matchMobileAdSdkDomain(domain: string): string | null {
  return matchesDomainSuffixList(normalizeDomain(domain), MOBILE_AD_SDK_DOMAINS);
}

export function getActiveRuleCount(config: AdAwayConfig): number {
  const sourceRules = config.sources
    .filter((s) => s.enabled)
    .reduce((acc, s) => acc + s.entryCount, 0);
  return sourceRules + config.blacklist.length + config.redirections.length;
}

/**
 * Evaluates a domain using AdAway's exact precedence hierarchy:
 * 1. Engine disabled -> Allowed (direct)
 * 2. Package in split-tunnel bypass -> Bypassed
 * 3. Active Temporary Whitelist (not expired) -> Allowed until countdown ends
 * 4. Custom Whitelist -> Allowed (overrides blacklist & hosts sources)
 * 5. External Allowlist Sources -> Allowed
 * 6. Custom Redirections -> Redirected to target IP
 * 7. Custom Blacklist -> Blocked (0.0.0.0 or NXDOMAIN)
 * 8. Enabled Hosts Sources -> Blocked (0.0.0.0 or NXDOMAIN)
 * 9. Default -> Allowed via configured upstream DoH resolver
 */
export function evaluateDomain(
  rawDomain: string,
  config: AdAwayConfig,
  packageName?: string,
  nowMs: number = Date.now()
): FilterEvaluation {
  const normalizedDomain = normalizeDomain(rawDomain);
  const provider =
    UPSTREAM_DNS_PROVIDERS.find((p) => p.id === config.upstreamDns) ?? UPSTREAM_DNS_PROVIDERS[0];
  const blockTarget = config.dnsBlockResponse === 'nxdomain' ? 'NXDOMAIN' : '0.0.0.0';

  if (!config.protectionEnabled) {
    return {
      domain: rawDomain,
      normalizedDomain,
      verdict: 'allowed',
      reason: 'Protezione in pausa · risoluzione DNS di sistema',
      resolvedIp: provider.ipv4,
      latencyMs: deterministicLatency(normalizedDomain, 16)
    };
  }

  if (packageName) {
    const fwCheck = evaluateAppFirewallPolicy(packageName, config);
    if (fwCheck.blocked) {
      return {
        domain: rawDomain,
        normalizedDomain,
        verdict: 'blocked',
        reason: fwCheck.reason,
        matchedSource: 'Firewall Per-App',
        resolvedIp: blockTarget,
        latencyMs: 1
      };
    }

    const bypassedApp = config.apps.find((a) => a.packageName === packageName && a.bypassed);
    if (bypassedApp) {
      return {
        domain: rawDomain,
        normalizedDomain,
        verdict: 'bypassed',
        reason: `Split Tunnel attivo per ${bypassedApp.appName}`,
        resolvedIp: 'Bypass diretto',
        latencyMs: deterministicLatency(normalizedDomain, 12)
      };
    }
  }

  if (
    config.selfHealing?.enabled &&
    isDomainTemporarilyHealed(normalizedDomain, config.selfHealing.activeSession, nowMs)
  ) {
    return {
      domain: rawDomain,
      normalizedDomain,
      verdict: 'allowed',
      reason: `Auto-Guarisci App (${config.selfHealing.activeSession?.appName}) · bypass chirurgico attivo`,
      matchedSource: 'Auto-Guarisci App',
      resolvedIp: provider.ipv4,
      latencyMs: deterministicLatency(normalizedDomain, 10)
    };
  }

  const tempAllowMatch = getActiveTemporaryAllows(config, nowMs).find((rule) =>
    matchesHostPattern(normalizedDomain, rule.host)
  );
  if (tempAllowMatch) {
    return {
      domain: rawDomain,
      normalizedDomain,
      verdict: 'allowed',
      reason: `Sblocco a tempo (${formatRemainingDuration(tempAllowMatch.expiresAtMs, nowMs)} rimanenti)`,
      matchedSource: 'Whitelist a Tempo',
      resolvedIp: provider.ipv4,
      latencyMs: deterministicLatency(normalizedDomain, 11)
    };
  }

  const allowedMatch = config.whitelist.find((rule) =>
    matchesHostPattern(normalizedDomain, rule.host)
  );
  if (allowedMatch) {
    return {
      domain: rawDomain,
      normalizedDomain,
      verdict: 'allowed',
      reason: `Lista Consentiti (${allowedMatch.host})`,
      matchedSource: 'Lista Consentiti',
      resolvedIp: provider.ipv4,
      latencyMs: deterministicLatency(normalizedDomain, 11)
    };
  }

  for (const source of config.sources) {
    if (!source.enabled || source.listType !== 'allow') continue;
    const matchedAllowed = source.sampleDomains.find((d) =>
      matchesHostPattern(normalizedDomain, d)
    );
    if (matchedAllowed) {
      return {
        domain: rawDomain,
        normalizedDomain,
        verdict: 'allowed',
        reason: `Allowlist esterna: ${source.label}`,
        matchedSource: source.label,
        resolvedIp: provider.ipv4,
        latencyMs: deterministicLatency(normalizedDomain, 11)
      };
    }
  }

  const redirectMatch = config.redirections.find((rule) =>
    matchesHostPattern(normalizedDomain, rule.host)
  );
  if (redirectMatch) {
    return {
      domain: rawDomain,
      normalizedDomain,
      verdict: 'redirected',
      reason: `Reindirizzamento locale (${redirectMatch.host})`,
      matchedSource: 'Reindirizzamenti',
      resolvedIp: redirectMatch.ip,
      latencyMs: 1
    };
  }

  const blacklistMatch = config.blacklist.find((rule) =>
    matchesHostPattern(normalizedDomain, rule.host)
  );
  if (blacklistMatch) {
    return {
      domain: rawDomain,
      normalizedDomain,
      verdict: 'blocked',
      reason: `Lista Bloccati (${blacklistMatch.host})`,
      matchedSource: 'Lista Bloccati',
      resolvedIp: blockTarget,
      latencyMs: 1
    };
  }

  for (const source of config.sources) {
    if (!source.enabled || source.listType === 'allow') continue;
    const matchedDomain = source.sampleDomains.find((d) =>
      matchesHostPattern(normalizedDomain, d)
    );
    if (matchedDomain) {
      return {
        domain: rawDomain,
        normalizedDomain,
        verdict: 'blocked',
        reason: `Sorgente: ${source.label}`,
        matchedSource: source.label,
        resolvedIp: blockTarget,
        latencyMs: 2
      };
    }
  }

  if (config.proDnsEngine?.blockAppDnsBypass) {
    const dohBypassMatch = matchDohBypassDomain(normalizedDomain);
    if (dohBypassMatch) {
      return {
        domain: rawDomain,
        normalizedDomain,
        verdict: 'blocked',
        reason: `Anti-Bypass DoH app (${dohBypassMatch}): forza il fallback al filtro NextShield`,
        matchedSource: 'Anti-Bypass DNS/DoH',
        resolvedIp: 'NXDOMAIN',
        latencyMs: 1
      };
    }
  }

  if (config.proDnsEngine?.blockMobileAdSdks) {
    const sdkMatch = matchMobileAdSdkDomain(normalizedDomain);
    if (sdkMatch) {
      return {
        domain: rawDomain,
        normalizedDomain,
        verdict: 'blocked',
        reason: `Scudo SDK Pubblicitari Mobile (${sdkMatch})`,
        matchedSource: 'Scudo SDK Mobile',
        resolvedIp: blockTarget,
        latencyMs: 1
      };
    }
  }

  if (config.emailClipboardGuardian?.blockEmailPixels) {
    const pixelProvider = matchEmailSpyPixel(normalizedDomain);
    if (pixelProvider) {
      return {
        domain: rawDomain,
        normalizedDomain,
        verdict: 'blocked',
        reason: `Pixel Spia 1×1 bloccato (${pixelProvider.provider})`,
        matchedSource: 'Scudo Pixel Email',
        resolvedIp: blockTarget,
        latencyMs: 1
      };
    }
  }

  if (config.antiPhishing?.enabled) {
    const phishCheck = inspectPhishingInput(normalizedDomain, config.antiPhishing);
    if (phishCheck.verdict === 'blocked') {
      return {
        domain: rawDomain,
        normalizedDomain,
        verdict: 'blocked',
        reason: `Anti-Phishing & NRD: ${phishCheck.reason}`,
        matchedSource: 'Scudo Anti-Phishing & NRD',
        resolvedIp: blockTarget,
        latencyMs: 1
      };
    }
  }

  if (config.bankingVault?.enabled) {
    const bankDecision = inspectBankingDnsQuery(normalizedDomain, config, packageName);
    if (bankDecision?.verdict === 'blocked') {
      return {
        domain: rawDomain,
        normalizedDomain,
        verdict: 'blocked',
        reason: bankDecision.reason,
        matchedSource: 'Cassaforte Bancaria',
        resolvedIp: blockTarget,
        latencyMs: 1
      };
    }
  }

  if (config.aiOemShield?.enabled) {
    const aiOemDecision = inspectAiOemDnsQuery(normalizedDomain, config);
    if (aiOemDecision?.verdict === 'blocked') {
      return {
        domain: rawDomain,
        normalizedDomain,
        verdict: 'blocked',
        reason: aiOemDecision.reason,
        matchedSource: 'Scudo AI & OEM',
        resolvedIp: blockTarget,
        latencyMs: 1
      };
    }
  }

  return {
    domain: rawDomain,
    normalizedDomain,
    verdict: 'allowed',
    reason: `Upstream ${provider.name}`,
    resolvedIp: provider.ipv4,
    latencyMs: deterministicLatency(normalizedDomain, 14)
  };
}

/**
 * Parses standard AdAway / StevenBlack hosts text into unique valid domain names.
 */
export function parseHostsText(rawText: string): string[] {
  const domains = new Set<string>();
  const lines = rawText.split(/\r?\n/);

  for (const rawLine of lines) {
    const noComment = rawLine.split('#')[0]?.trim() ?? '';
    if (!noComment) continue;

    const parts = noComment.split(/\s+/);
    const candidate = parts.length >= 2 ? parts[1] : parts[0];
    if (!candidate) continue;

    const clean = normalizeDomain(candidate);
    if (
      clean &&
      clean !== 'localhost' &&
      clean !== 'localhost.localdomain' &&
      clean !== 'broadcasthost' &&
      clean !== 'local' &&
      isValidDomainPattern(clean)
    ) {
      domains.add(clean);
    }
  }

  return Array.from(domains);
}

/**
 * Generates an Auto-Configuration PAC script for ColorOS 16 Wi-Fi Proxy mode
 * so users can run NextShield alongside another commercial VPN (e.g. WireGuard/Proton).
 */
export function generatePacScript(config: AdAwayConfig): string {
  const port = config.colorOs.proxyPort;
  const whitelistDomains = config.whitelist.map((w) => normalizeDomain(w.host));

  return `// NextShield (Android 16 / ColorOS 16) — Proxy Auto-Config (PAC)
// Configurazione Wi-Fi ColorOS: Impostazioni > Wi-Fi > (i) > Proxy > Configurazione automatica
function FindProxyForURL(url, host) {
  var h = host.toLowerCase();

  // Escludi indirizzi locali e LAN privata
  if (
    isPlainHostName(h) ||
    shExpMatch(h, "*.local") ||
    isInNet(dnsResolve(h), "10.0.0.0", "255.0.0.0") ||
    isInNet(dnsResolve(h), "172.16.0.0", "255.240.0.0") ||
    isInNet(dnsResolve(h), "192.168.0.0", "255.255.0.0") ||
    isInNet(dnsResolve(h), "127.0.0.0", "255.0.0.0")
  ) {
    return "DIRECT";
  }

  // Lista Consentiti sincronizzata da NextShield
  var allowed = ${JSON.stringify(whitelistDomains, null, 2)};
  for (var i = 0; i < allowed.length; i++) {
    var rule = allowed[i].replace(/^\\*\\./, "");
    if (h === rule || dnsDomainIs(h, "." + rule)) {
      return "DIRECT";
    }
  }

  // Inoltra il resto al Proxy Locale NextShield con fallback DIRECT
  return "PROXY 127.0.0.1:${port}; DIRECT";
}
`;
}
