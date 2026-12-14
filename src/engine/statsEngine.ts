import { DEFAULT_CONFIG, UPSTREAM_DNS_PROVIDERS } from './defaults';
import { isValidDomainPattern, isValidIpv4, normalizeDomain } from './filterEngine';
import type {
  AdAwayConfig,
  AppCategory,
  DnsSecurityAuditResult,
  DnsSecurityCheckItem,
  HourlyStatBucket,
  NoisyAppStat,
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

interface NoisyAppBaseline {
  packageName: string;
  appName: string;
  category: AppCategory;
  blocked: number;
  allowed: number;
  domains: [string, number][];
  hourlyWeights: number[];
}

const NOISY_APP_BASELINES: NoisyAppBaseline[] = [
  {
    packageName: 'com.instagram.android',
    appName: 'Instagram',
    category: 'Social e Messaggi',
    blocked: 168,
    allowed: 290,
    domains: [
      ['graph.instagram.com', 74],
      ['ads-api.tiktok.com', 52],
      ['an.facebook.com', 42]
    ],
    hourlyWeights: [2, 1, 1, 3, 9, 14, 18, 22, 16, 24, 30, 18]
  },
  {
    packageName: 'com.heytap.market',
    appName: 'App Market (HeyTap)',
    category: 'Sistema ColorOS',
    blocked: 132,
    allowed: 164,
    domains: [
      ['adx.ads.oppomobile.com', 64],
      ['analytics.oneplus.cn', 41],
      ['adsfs.oppomobile.com', 27]
    ],
    hourlyWeights: [5, 4, 4, 8, 12, 14, 15, 16, 15, 14, 13, 12]
  },
  {
    packageName: 'com.android.chrome',
    appName: 'Google Chrome',
    category: 'Media e Browser',
    blocked: 104,
    allowed: 342,
    domains: [
      ['googleads.g.doubleclick.net', 54],
      ['pagead2.googlesyndication.com', 32],
      ['adservice.google.com', 18]
    ],
    hourlyWeights: [1, 1, 1, 4, 10, 15, 18, 21, 16, 13, 10, 6]
  },
  {
    packageName: 'com.google.android.youtube',
    appName: 'YouTube',
    category: 'Media e Browser',
    blocked: 64,
    allowed: 228,
    domains: [
      ['app-measurement.com', 34],
      ['googleads.g.doubleclick.net', 19],
      ['firebaselogging-pa.googleapis.com', 11]
    ],
    hourlyWeights: [2, 1, 1, 2, 4, 6, 9, 12, 10, 14, 18, 11]
  },
  {
    packageName: 'com.oplus.camera',
    appName: 'Fotocamera OnePlus',
    category: 'Sistema ColorOS',
    blocked: 34,
    allowed: 52,
    domains: [
      ['stat.heytapmobile.com', 21],
      ['dc.heytapmobile.com', 13]
    ],
    hourlyWeights: [1, 0, 0, 2, 4, 6, 7, 8, 6, 5, 4, 2]
  },
  {
    packageName: 'com.whatsapp',
    appName: 'WhatsApp',
    category: 'Social e Messaggi',
    blocked: 18,
    allowed: 196,
    domains: [
      ['an.facebook.com', 11],
      ['app-measurement.com', 7]
    ],
    hourlyWeights: [1, 1, 0, 2, 4, 5, 5, 6, 5, 6, 5, 3]
  }
];

/**
 * Computes per-app "App più rumorose" ranking (Idea 04) across Oggi / 7g / 30g.
 * Combines live session DNS logs with baseline per-app telemetry and live Split Tunnel state.
 */
export function computeNoisyApps(
  logs: TrafficLogEntry[],
  config: AdAwayConfig,
  range: StatsRange
): NoisyAppStat[] {
  const multiplier = RANGE_MULTIPLIER[range];
  const appRegistry = new Map(config.apps.map((app) => [app.packageName, app]));

  const accumulator = new Map<
    string,
    {
      packageName: string;
      appName: string;
      category: AppCategory;
      blocked: number;
      allowed: number;
      domains: Map<string, number>;
      hourlyWeights: number[];
    }
  >();

  for (const base of NOISY_APP_BASELINES) {
    const managed = appRegistry.get(base.packageName);
    const domainMap = new Map<string, number>();
    for (const [d, c] of base.domains) {
      domainMap.set(d, c * multiplier);
    }
    accumulator.set(base.packageName, {
      packageName: base.packageName,
      appName: managed?.appName ?? base.appName,
      category: managed?.category ?? base.category,
      blocked: base.blocked * multiplier,
      allowed: base.allowed * multiplier,
      domains: domainMap,
      hourlyWeights: [...base.hourlyWeights]
    });
  }

  for (const entry of logs) {
    const pkg = entry.packageName || 'unknown.app';
    const managed = appRegistry.get(pkg);
    let bucket = accumulator.get(pkg);
    if (!bucket) {
      bucket = {
        packageName: pkg,
        appName: managed?.appName ?? entry.appName,
        category: managed?.category ?? 'Media e Browser',
        blocked: 0,
        allowed: 0,
        domains: new Map<string, number>(),
        hourlyWeights: [1, 1, 1, 2, 4, 6, 7, 9, 7, 8, 7, 4]
      };
      accumulator.set(pkg, bucket);
    }

    if (entry.verdict === 'blocked') {
      const increment = 8 * multiplier;
      bucket.blocked += increment;
      const cleanDomain = normalizeDomain(entry.domain);
      if (cleanDomain) {
        bucket.domains.set(cleanDomain, (bucket.domains.get(cleanDomain) ?? 0) + increment);
      }
      bucket.hourlyWeights[7] = (bucket.hourlyWeights[7] ?? 0) + 4;
    } else {
      bucket.allowed += 4 * multiplier;
    }
  }

  const ranked = Array.from(accumulator.values())
    .filter((item) => item.blocked > 0)
    .sort((a, b) => b.blocked - a.blocked);

  const totalBlockedAll = Math.max(
    1,
    ranked.reduce((sum, item) => sum + item.blocked, 0)
  );
  const topBlocked = Math.max(1, ranked[0]?.blocked ?? 1);

  return ranked.map((item) => {
    const managed = appRegistry.get(item.packageName);
    const weightSum = Math.max(
      1,
      item.hourlyWeights.reduce((acc, w) => acc + w, 0)
    );
    const hourlyBuckets: HourlyStatBucket[] = BASE_HOURLY_PATTERN.map((slot, idx) => {
      const w = item.hourlyWeights[idx] ?? 1;
      return {
        label: slot.label,
        blocked: Math.max(0, Math.round((item.blocked * w) / weightSum)),
        allowed: Math.max(1, Math.round((item.allowed * w) / weightSum))
      };
    });

    const topBlockedDomains = Array.from(item.domains.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([domain, count]) => ({ domain, count }));

    return {
      packageName: item.packageName,
      appName: item.appName,
      category: item.category,
      bypassed: Boolean(managed?.bypassed),
      blockedCount: item.blocked,
      allowedCount: item.allowed,
      sharePercent: Math.max(1, Math.round((item.blocked / totalBlockedAll) * 100)),
      barPercent: Math.max(10, Math.round((item.blocked / topBlocked) * 100)),
      hourlyBuckets,
      topBlockedDomains
    };
  });
}

/**
 * Computes analytics summary for Statistiche, Top Tracker & App più rumorose across Oggi / 7g / 30g.
 * Combines live session traffic logs with deterministic historical baseline scaling.
 */
export function computeProtectionStats(
  logs: TrafficLogEntry[],
  range: StatsRange,
  config: AdAwayConfig = DEFAULT_CONFIG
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

  const noisyApps = computeNoisyApps(logs, config, range);

  return {
    range,
    totalBlocked,
    totalAllowed,
    blockRatePercent,
    savedMegabytes,
    avgDohLatencyMs,
    peakLabel: `${peakBucket.label}:00`,
    buckets,
    topTrackers,
    noisyApps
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
    temporaryAllowlist: Array.isArray(candidate.temporaryAllowlist)
      ? candidate.temporaryAllowlist.filter(
          (item) =>
            item &&
            typeof item.host === 'string' &&
            typeof item.expiresAtMs === 'number' &&
            item.expiresAtMs > Date.now()
        )
      : [],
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
    },
    piHoleRemote: {
      ...DEFAULT_CONFIG.piHoleRemote,
      ...(candidate.piHoleRemote ?? {})
    },
    batteryOptimization: {
      ...DEFAULT_CONFIG.batteryOptimization,
      ...(candidate.batteryOptimization ?? {})
    },
    upstreamBenchmark: {
      ...DEFAULT_CONFIG.upstreamBenchmark,
      ...(candidate.upstreamBenchmark ?? {})
    },
    linkCleaner: {
      ...DEFAULT_CONFIG.linkCleaner,
      ...(candidate.linkCleaner ?? {})
    },
    privacyReport: {
      ...DEFAULT_CONFIG.privacyReport,
      ...(candidate.privacyReport ?? {})
    },
    vpnCoexistence: {
      ...DEFAULT_CONFIG.vpnCoexistence,
      ...(candidate.vpnCoexistence ?? {})
    },
    listOptimization: {
      ...DEFAULT_CONFIG.listOptimization,
      ...(candidate.listOptimization ?? {})
    },
    cosmeticFilter: {
      ...DEFAULT_CONFIG.cosmeticFilter,
      ...(candidate.cosmeticFilter ?? {})
    },
    colorOsTelemetry: {
      ...DEFAULT_CONFIG.colorOsTelemetry,
      ...(candidate.colorOsTelemetry ?? {})
    },
    piHoleCompanion: {
      ...DEFAULT_CONFIG.piHoleCompanion,
      ...(candidate.piHoleCompanion ?? {}),
      recentQueries: Array.isArray(candidate.piHoleCompanion?.recentQueries)
        ? candidate.piHoleCompanion.recentQueries
        : DEFAULT_CONFIG.piHoleCompanion.recentQueries
    },
    proDnsEngine: {
      ...DEFAULT_CONFIG.proDnsEngine,
      ...(candidate.proDnsEngine ?? {})
    },
    quickUnblock: {
      ...DEFAULT_CONFIG.quickUnblock,
      ...(candidate.quickUnblock ?? {}),
      recentBlockedDomains: Array.isArray(candidate.quickUnblock?.recentBlockedDomains)
        ? candidate.quickUnblock.recentBlockedDomains
        : DEFAULT_CONFIG.quickUnblock.recentBlockedDomains
    },
    sleepGuard: {
      ...DEFAULT_CONFIG.sleepGuard,
      ...(candidate.sleepGuard ?? {}),
      vampireDomains: Array.isArray(candidate.sleepGuard?.vampireDomains)
        ? candidate.sleepGuard.vampireDomains
        : DEFAULT_CONFIG.sleepGuard.vampireDomains
    },
    piHoleGroups: {
      ...DEFAULT_CONFIG.piHoleGroups,
      ...(candidate.piHoleGroups ?? {}),
      groups: Array.isArray(candidate.piHoleGroups?.groups)
        ? candidate.piHoleGroups.groups
        : DEFAULT_CONFIG.piHoleGroups.groups,
      groupRules: Array.isArray(candidate.piHoleGroups?.groupRules)
        ? candidate.piHoleGroups.groupRules
        : DEFAULT_CONFIG.piHoleGroups.groupRules
    },
    cnameRadar: {
      ...DEFAULT_CONFIG.cnameRadar,
      ...(candidate.cnameRadar ?? {}),
      detections: Array.isArray(candidate.cnameRadar?.detections)
        ? candidate.cnameRadar.detections
        : DEFAULT_CONFIG.cnameRadar.detections
    },
    cookieAnnoyanceShield: {
      ...DEFAULT_CONFIG.cookieAnnoyanceShield,
      ...(candidate.cookieAnnoyanceShield ?? {}),
      protectedBankingHosts: Array.isArray(candidate.cookieAnnoyanceShield?.protectedBankingHosts)
        ? candidate.cookieAnnoyanceShield.protectedBankingHosts
        : DEFAULT_CONFIG.cookieAnnoyanceShield.protectedBankingHosts,
      modules: Array.isArray(candidate.cookieAnnoyanceShield?.modules)
        ? candidate.cookieAnnoyanceShield.modules
        : DEFAULT_CONFIG.cookieAnnoyanceShield.modules
    },
    crossAppBrokerShield: {
      ...DEFAULT_CONFIG.crossAppBrokerShield,
      ...(candidate.crossAppBrokerShield ?? {}),
      brokers: Array.isArray(candidate.crossAppBrokerShield?.brokers)
        ? candidate.crossAppBrokerShield.brokers
        : DEFAULT_CONFIG.crossAppBrokerShield.brokers
    },
    captivePortalPass: {
      ...DEFAULT_CONFIG.captivePortalPass,
      ...(candidate.captivePortalPass ?? {}),
      activePass:
        candidate.captivePortalPass?.activePass &&
        candidate.captivePortalPass.activePass.expiresAtMs > Date.now()
          ? candidate.captivePortalPass.activePass
          : null
    },
    videoPrerollShield: {
      ...DEFAULT_CONFIG.videoPrerollShield,
      ...(candidate.videoPrerollShield ?? {}),
      protectedStreamCdns: Array.isArray(candidate.videoPrerollShield?.protectedStreamCdns)
        ? candidate.videoPrerollShield.protectedStreamCdns
        : DEFAULT_CONFIG.videoPrerollShield.protectedStreamCdns,
      modules: Array.isArray(candidate.videoPrerollShield?.modules)
        ? candidate.videoPrerollShield.modules
        : DEFAULT_CONFIG.videoPrerollShield.modules
    },
    bankingVault: {
      ...DEFAULT_CONFIG.bankingVault,
      ...(candidate.bankingVault ?? {}),
      otpAnd3dsSafeDomains: Array.isArray(candidate.bankingVault?.otpAnd3dsSafeDomains)
        ? candidate.bankingVault.otpAnd3dsSafeDomains
        : DEFAULT_CONFIG.bankingVault.otpAnd3dsSafeDomains,
      thirdPartyTrackerBlocklist: Array.isArray(candidate.bankingVault?.thirdPartyTrackerBlocklist)
        ? candidate.bankingVault.thirdPartyTrackerBlocklist
        : DEFAULT_CONFIG.bankingVault.thirdPartyTrackerBlocklist,
      apps: Array.isArray(candidate.bankingVault?.apps)
        ? candidate.bankingVault.apps
        : DEFAULT_CONFIG.bankingVault.apps
    },
    aiOemShield: {
      ...DEFAULT_CONFIG.aiOemShield,
      ...(candidate.aiOemShield ?? {}),
      explicitAiChatDomains: Array.isArray(candidate.aiOemShield?.explicitAiChatDomains)
        ? candidate.aiOemShield.explicitAiChatDomains
        : DEFAULT_CONFIG.aiOemShield.explicitAiChatDomains,
      categories: Array.isArray(candidate.aiOemShield?.categories)
        ? candidate.aiOemShield.categories
        : DEFAULT_CONFIG.aiOemShield.categories
    }
  };

  return {
    ok: true,
    config: restored,
    summary: `${restored.sources.length} sorgenti · ${restored.blacklist.length} bloccati · ${restored.whitelist.length} consentiti`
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
      detail: `${config.dnsBlockResponse === 'nxdomain' ? 'NXDOMAIN' : '0.0.0.0 / ::'} · ${wildcardCount} regole wildcard attive`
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
