import { DEFAULT_CONFIG, UPSTREAM_DNS_PROVIDERS } from './defaults';
import { isValidDomainPattern, isValidIpv4, normalizeDomain } from './filterEngine';
import type {
  AdAwayConfig,
  DnsSecurityAuditResult,
  DnsSecurityCheckItem,
  HourlyStatBucket,
  ProtectionStatsSummary,
  StatsRange,
  TopTrackerItem,
  TrafficLogEntry
} from './types';

export interface WifiAutomationEvaluation {
  isOnHomeWifi: boolean;
  isPausedByHomeWifi: boolean;
  networkLabel: string;
  activeTrustedSsid: string | null;
  statusDetail: string;
}

const BASE_HOURLY_PATTERN: { label: string; allowed: number; blocked: number }[] = [
  { label: '00', allowed: 22, blocked: 8 },
  { label: '02', allowed: 18, blocked: 6 },
  { label: '04', allowed: 15, blocked: 5 },
  { label: '06', allowed: 38, blocked: 14 },
  { label: '08', allowed: 94, blocked: 38 },
  { label: '10', allowed: 124, blocked: 52 },
  { label: '12', allowed: 142, blocked: 61 },
  { label: '14', allowed: 168, blocked: 74 },
  { label: '16', allowed: 136, blocked: 56 },
  { label: '18', allowed: 154, blocked: 65 },
  { label: '20', allowed: 172, blocked: 72 },
  { label: '22', allowed: 108, blocked: 41 }
];

const RANGE_MULTIPLIER: Record<StatsRange, number> = {
  today: 1,
  '7d': 7,
  '30d': 28
};

const KB_SAVED_PER_BLOCKED_REQUEST = 24.5;

/**
 * Computes analytics summary for Idea 01 (Statistiche & Top Tracker) across Oggi / 7g / 30g.
 * Combines live session traffic logs with deterministic historical baseline scaling.
 */
export function computeProtectionStats(
  logs: TrafficLogEntry[],
  range: StatsRange
): ProtectionStatsSummary {
  const multiplier = RANGE_MULTIPLIER[range];
  const liveBlockedLogs = logs.filter((l) => l.verdict === 'blocked');
  const liveAllowedLogs = logs.filter((l) => l.verdict !== 'blocked');

  const buckets: HourlyStatBucket[] = BASE_HOURLY_PATTERN.map((slot, idx) => {
    const extraBlocked = idx === 7 ? liveBlockedLogs.length * 4 : idx === 10 ? liveBlockedLogs.length * 2 : 0;
    const extraAllowed = idx === 7 ? liveAllowedLogs.length * 4 : idx === 10 ? liveAllowedLogs.length * 2 : 0;
    return {
      label: slot.label,
      allowed: slot.allowed * multiplier + extraAllowed,
      blocked: slot.blocked * multiplier + extraBlocked
    };
  });

  const totalBlocked = buckets.reduce((acc, b) => acc + b.blocked, 0);
  const totalAllowed = buckets.reduce((acc, b) => acc + b.allowed, 0);
  const totalQueries = totalBlocked + totalAllowed;
  const blockRatePercent =
    totalQueries > 0 ? Math.round((totalBlocked / totalQueries) * 1000) / 10 : 0;
  const savedMegabytes =
    Math.round(((totalBlocked * KB_SAVED_PER_BLOCKED_REQUEST) / 1024) * 10) / 10;

  const avgDohLatencyMs =
    logs.length > 0
      ? Math.max(
          4,
          Math.round(logs.reduce((acc, l) => acc + l.latencyMs, 0) / logs.length)
        )
      : 11;

  const peakBucket = buckets.reduce(
    (best, cur) => (cur.blocked > best.blocked ? cur : best),
    buckets[0]
  );

  const trackerCounts = new Map<string, number>();
  const baselineTrackers: [string, number][] = [
    ['googleads.g.doubleclick.net', 98],
    ['adx.ads.oppomobile.com', 74],
    ['app-measurement.com', 62],
    ['ads-api.tiktok.com', 49],
    ['stat.heytapmobile.com', 38]
  ];
  for (const [domain, baseCount] of baselineTrackers) {
    trackerCounts.set(domain, baseCount * multiplier);
  }
  for (const entry of liveBlockedLogs) {
    const clean = normalizeDomain(entry.domain);
    if (!clean) continue;
    trackerCounts.set(clean, (trackerCounts.get(clean) ?? 0) + 12 * multiplier);
  }

  const sortedTrackers = Array.from(trackerCounts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6);

  const topCount = sortedTrackers[0]?.[1] ?? 1;
  const topTrackers: TopTrackerItem[] = sortedTrackers.map(([domain, count]) => ({
    domain,
    count,
    sharePercent: Math.max(12, Math.round((count / topCount) * 100))
  }));

  return {
    range,
    totalBlocked,
    totalAllowed,
    blockRatePercent,
    savedMegabytes,
    avgDohLatencyMs,
    peakLabel: `${peakBucket.label}:00`,
    buckets,
    topTrackers
  };
}

/**
 * Evaluates Idea 03 (Automazione Wi-Fi di Casa / Pi-hole) network state.
 */
export function evaluateWifiAutomationState(config: AdAwayConfig): WifiAutomationEvaluation {
  const auto = config.wifiAutomation;
  const primarySsid = auto.trustedSsids[0] ?? 'Wi-Fi Casa';

  if (auto.simulatedNetwork === 'home_wifi') {
    const autoPaused =
      config.protectionEnabled &&
      auto.autoPauseOnHomeWifi &&
      !auto.overrideForceShieldOnHomeWifi;

    return {
      isOnHomeWifi: true,
      isPausedByHomeWifi: autoPaused,
      networkLabel: `Wi-Fi ${primarySsid}`,
      activeTrustedSsid: primarySsid,
      statusDetail: autoPaused
        ? `Scudo locale in pausa su ${primarySsid} · Pi-hole LAN gestisce il blocco DNS`
        : auto.overrideForceShieldOnHomeWifi
          ? `Scudo locale forzato attivo anche su ${primarySsid}`
          : `Connesso a ${primarySsid} · pausa automatica disattivata`
    };
  }

  if (auto.simulatedNetwork === 'public_wifi') {
    return {
      isOnHomeWifi: false,
      isPausedByHomeWifi: false,
      networkLabel: 'Wi-Fi Esterno',
      activeTrustedSsid: null,
      statusDetail: 'Wi-Fi non fidato · Scudo DNS locale attivo con protezione DoH'
    };
  }

  return {
    isOnHomeWifi: false,
    isPausedByHomeWifi: false,
    networkLabel: 'Rete 5G',
    activeTrustedSsid: null,
    statusDetail: 'Rete mobile 5G · Scudo DNS locale attivo'
  };
}

/**
 * Parses and validates a complete NextShield / AdAway Next JSON backup file (Idea 05).
 */
export function parseFullBackupJson(
  rawJson: string
): { ok: true; config: AdAwayConfig; summary: string } | { ok: false; error: string } {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    return { ok: false, error: 'File JSON non valido o corrotto.' };
  }

  if (!parsed || typeof parsed !== 'object') {
    return { ok: false, error: 'Struttura backup non riconosciuta.' };
  }

  const root = parsed as Record<string, unknown>;
  const candidate =
    root.config && typeof root.config === 'object'
      ? (root.config as Partial<AdAwayConfig>)
      : (root as Partial<AdAwayConfig>);

  if (
    !Array.isArray(candidate.sources) &&
    !Array.isArray(candidate.blacklist) &&
    !Array.isArray(candidate.whitelist) &&
    !Array.isArray(candidate.redirections)
  ) {
    return {
      ok: false,
      error: 'Il JSON non contiene un profilo completo NextShield (mancano sorgenti e regole).'
    };
  }

  const validRedirections = Array.isArray(candidate.redirections)
    ? candidate.redirections.filter(
        (r) =>
          r &&
          typeof r.host === 'string' &&
          typeof r.ip === 'string' &&
          isValidDomainPattern(r.host) &&
          isValidIpv4(r.ip)
      )
    : DEFAULT_CONFIG.redirections;

  const restored: AdAwayConfig = {
    ...DEFAULT_CONFIG,
    ...candidate,
    sources: Array.isArray(candidate.sources) ? candidate.sources : DEFAULT_CONFIG.sources,
    blacklist: Array.isArray(candidate.blacklist) ? candidate.blacklist : DEFAULT_CONFIG.blacklist,
    whitelist: Array.isArray(candidate.whitelist) ? candidate.whitelist : DEFAULT_CONFIG.whitelist,
    redirections: validRedirections,
    apps: Array.isArray(candidate.apps) ? candidate.apps : DEFAULT_CONFIG.apps,
    colorOs: {
      ...DEFAULT_CONFIG.colorOs,
      ...(candidate.colorOs ?? {})
    },
    piHoleSync: {
      ...DEFAULT_CONFIG.piHoleSync,
      ...(candidate.piHoleSync ?? {})
    },
    wifiAutomation: {
      ...DEFAULT_CONFIG.wifiAutomation,
      ...(candidate.wifiAutomation ?? {})
    }
  };

  return {
    ok: true,
    config: restored,
    summary: `${restored.sources.length} sorgenti · ${restored.blacklist.length} bloccati · ${restored.whitelist.length} consentiti · ${restored.redirections.length} redirect LAN`
  };
}

/**
 * Runs deterministic DNS / DoH / IPv6 security audit (Idea 05).
 */
export function runDnsSecurityAudit(config: AdAwayConfig): DnsSecurityAuditResult {
  const provider =
    UPSTREAM_DNS_PROVIDERS.find((p) => p.id === config.upstreamDns) ?? UPSTREAM_DNS_PROVIDERS[0];
  const wifiState = evaluateWifiAutomationState(config);
  const wildcardCount = config.blacklist.filter((r) => r.host.startsWith('*.')).length;

  const checks: DnsSecurityCheckItem[] = [
    {
      id: 'doh',
      label: 'DNS-over-HTTPS (DoH) crittografato',
      status: config.protectionEnabled ? 'ok' : 'warn',
      detail: config.protectionEnabled
        ? `${provider.name} attivo (${provider.dohUrl})`
        : 'Protezione spenta: le query DNS usano il resolver di sistema'
    },
    {
      id: 'ipv6',
      label: 'Protezione Leak IPv6 Dual-Stack',
      status: config.colorOs.ipv6DualStack ? 'ok' : 'warn',
      detail: config.colorOs.ipv6DualStack
        ? 'Route IPv6 (fd00:ad00::2/128) gestita nel tunnel locale: nessun leak AAAA su 5G'
        : 'IPv6 Dual-Stack disattivato: possibile bypass di tracker AAAA su rete 5G'
    },
    {
      id: 'block-mode',
      label: 'Risposta blocco tracker & Wildcard',
      status: config.sources.some((s) => s.enabled) ? 'ok' : 'warn',
      detail: `${config.dnsBlockResponse === 'nxdomain' ? 'NXDOMAIN' : '0.0.0.0 / ::'} · ${wildcardCount} regole wildcard + ${config.redirections.length} redirect LAN`
    },
    {
      id: 'home-wifi',
      label: 'Automazione Wi-Fi Casa (Pi-hole)',
      status: 'ok',
      detail: wifiState.statusDetail
    }
  ];

  const passed = checks.filter((c) => c.status === 'ok').length;
  const score = Math.round((passed / checks.length) * 100);
  const latencyByProvider: Record<string, number> = {
    cloudflare: 11,
    quad9: 15,
    mullvad: 18,
    adguard: 14,
    google: 12
  };

  return {
    score,
    dohEndpoint: provider.dohUrl,
    estimatedLatencyMs: latencyByProvider[provider.id] ?? 13,
    ipv6Protected: config.colorOs.ipv6DualStack,
    checks
  };
}
