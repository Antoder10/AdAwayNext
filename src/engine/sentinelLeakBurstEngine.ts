import { UPSTREAM_DNS_PROVIDERS } from './defaults';
import { getActiveTemporaryAllows, normalizeDomain } from './filterEngine';
import type {
  AdAwayConfig,
  BurstAntiLoopPolicy,
  DnsLeakCheckRow,
  DnsLeakDiagnosticReport,
  SentinelObservedApp,
  TrackerBurstEvent,
  TrackerBurstSummary
} from './types';

export const SIMULATED_NEW_APP_POOL: Omit<SentinelObservedApp, 'id'>[] = [
  {
    packageName: 'com.shein.app',
    appName: 'SHEIN Moda',
    installedLabel: 'Appena installata',
    hoursRemaining: 24,
    trackerDomains: [
      'analytics.sgsnssdk.com',
      'app.appsflyer.com',
      'pixel.facebook.com',
      'googleads.g.doubleclick.net'
    ],
    sdkCategories: ['Ads', 'Analytics', 'Profilazione'],
    status: 'observing'
  },
  {
    packageName: 'com.duolingo',
    appName: 'Duolingo Lingue',
    installedLabel: 'Appena installata',
    hoursRemaining: 24,
    trackerDomains: ['sdk.iad-01.braze.com', 'app-measurement.com'],
    sdkCategories: ['Analytics'],
    status: 'observing'
  },
  {
    packageName: 'org.videolan.vlc',
    appName: 'VLC Media Player',
    installedLabel: 'Appena installata',
    hoursRemaining: 24,
    trackerDomains: [],
    sdkCategories: [],
    status: 'trusted'
  }
];

export function evaluateObservedApps(config: AdAwayConfig): SentinelObservedApp[] {
  const blacklistSet = new Set(config.blacklist.map((r) => normalizeDomain(r.host)));
  const bypassedPkgs = new Set(
    config.apps.filter((app) => app.bypassed).map((app) => app.packageName)
  );

  return config.newAppSentinel.observedApps.map((app) => {
    if (bypassedPkgs.has(app.packageName)) {
      return { ...app, status: 'bypassed' };
    }
    if (app.trackerDomains.length === 0) {
      return { ...app, status: 'trusted' };
    }
    const allBlockedInCustom = app.trackerDomains.every((domain) =>
      blacklistSet.has(normalizeDomain(domain))
    );
    if (allBlockedInCustom || app.status === 'shielded') {
      return { ...app, status: 'shielded' };
    }
    return app;
  });
}

export function blockAllSentinelSdks(config: AdAwayConfig, appId: string): AdAwayConfig {
  const target = config.newAppSentinel.observedApps.find((a) => a.id === appId);
  if (!target) return config;

  const existingHosts = new Set(config.blacklist.map((r) => normalizeDomain(r.host)));
  const today = new Date().toISOString().slice(0, 10);
  const additions = target.trackerDomains
    .map((d) => normalizeDomain(d))
    .filter((d) => d.length > 0 && !existingHosts.has(d))
    .map((host, idx) => ({
      id: `sent-bl-${Date.now()}-${idx}`,
      host,
      note: `Sentinel 24h · SDK bloccato (${target.appName})`,
      addedAt: today
    }));

  return {
    ...config,
    blacklist: [...additions, ...config.blacklist],
    newAppSentinel: {
      ...config.newAppSentinel,
      observedApps: config.newAppSentinel.observedApps.map((app) =>
        app.id === appId ? { ...app, status: 'shielded' } : app
      )
    }
  };
}

export function markSentinelAppTrusted(config: AdAwayConfig, appId: string): AdAwayConfig {
  return {
    ...config,
    newAppSentinel: {
      ...config.newAppSentinel,
      observedApps: config.newAppSentinel.observedApps.map((app) =>
        app.id === appId ? { ...app, status: 'trusted' } : app
      )
    }
  };
}

export function addSimulatedSentinelApp(config: AdAwayConfig, cursor: number): AdAwayConfig {
  const existingPkgs = new Set(config.newAppSentinel.observedApps.map((a) => a.packageName));
  const candidate =
    SIMULATED_NEW_APP_POOL.find((item) => !existingPkgs.has(item.packageName)) ??
    SIMULATED_NEW_APP_POOL[cursor % SIMULATED_NEW_APP_POOL.length];

  const newEntry: SentinelObservedApp = {
    ...candidate,
    id: `sent-sim-${Date.now()}-${cursor}`
  };

  return {
    ...config,
    newAppSentinel: {
      ...config.newAppSentinel,
      observedApps: [newEntry, ...config.newAppSentinel.observedApps.filter((a) => a.packageName !== candidate.packageName)]
    }
  };
}

export function runDnsLeakDiagnostic(config: AdAwayConfig): DnsLeakDiagnosticReport {
  const provider =
    UPSTREAM_DNS_PROVIDERS.find((p) => p.id === config.upstreamDns) ?? UPSTREAM_DNS_PROVIDERS[0];
  const diag = config.dnsLeakDiagnostic;
  const protoLabel = config.upstreamBenchmark.protocol.toUpperCase();

  const ipv4Protected = config.protectionEnabled;
  const ipv6Protected = config.protectionEnabled && config.colorOs.ipv6DualStack;
  const browserDohSafe = diag.chromeDohBypassClosed && diag.braveDohBypassClosed;
  const quicAndCarrierProtected =
    config.protectionEnabled && config.colorOs.blockQuicHttp3Ads && diag.blockWebRtcCarrierDns;

  const checks: DnsLeakCheckRow[] = [
    {
      id: 'ipv4',
      label: 'DNS Leak IPv4',
      badgeText: ipv4Protected ? `Sicuro (${provider.ipv4})` : 'Esposto',
      status: ipv4Protected ? 'protected' : 'leak',
      detail: ipv4Protected
        ? `Tunnel ${config.engineMode === 'vpn' ? 'VpnService API 36' : 'Proxy :8118'} + ${protoLabel} verificato verso ${provider.name}.`
        : 'Protezione locale spenta: le query IPv4 passano dal DNS dell’operatore 5G/Wi-Fi.',
      fixActionId: ipv4Protected ? undefined : 'enable_protection',
      fixLabel: ipv4Protected ? undefined : 'Attiva Scudo'
    },
    {
      id: 'ipv6',
      label: 'DNS Leak IPv6 5G',
      badgeText: ipv6Protected ? 'Protetto (::/0)' : 'Leak IPv6',
      status: ipv6Protected ? 'protected' : 'leak',
      detail: ipv6Protected
        ? `Intercettazione Dual-Stack fd00:: attiva su OnePlus 15 (${provider.ipv6}).`
        : 'Su rete 5G italiana le query AAAA IPv6 bypassano il filtro se Dual-Stack è spento.',
      fixActionId: ipv6Protected ? undefined : 'enable_ipv6',
      fixLabel: ipv6Protected ? undefined : 'Attiva IPv6 Dual-Stack'
    },
    {
      id: 'browser_doh',
      label: 'Bypass DoH Browser (Chrome / Brave)',
      badgeText: browserDohSafe ? 'Chiuso' : 'Bypass attivo in Chrome',
      status: browserDohSafe ? 'protected' : 'warning',
      detail: browserDohSafe
        ? 'Chrome e Brave usano il DNS di sistema intercettato da NextShield (nessun DoH parallelo).'
        : 'Chrome "Usa DNS sicuro" invia query DoH interne scavalcando la VPN locale NextShield.',
      fixActionId: browserDohSafe ? undefined : 'close_browser_doh',
      fixLabel: browserDohSafe ? undefined : 'Chiudi Bypass'
    },
    {
      id: 'quic_carrier',
      label: 'QUIC UDP 443 & DNS Operatore',
      badgeText: quicAndCarrierProtected ? 'Bloccato' : 'Parziale',
      status: quicAndCarrierProtected ? 'protected' : 'leak',
      detail: quicAndCarrierProtected
        ? 'Blocco HTTP/3 QUIC (UDP 443) e sinkhole DNS operatore attivi senza fughe.'
        : 'Il traffico QUIC UDP 443 può aggirare il blocco annunci su Chrome e app social.',
      fixActionId: quicAndCarrierProtected ? undefined : 'block_quic',
      fixLabel: quicAndCarrierProtected ? undefined : 'Blocca QUIC 443'
    }
  ];

  const leakCount = checks.filter((c) => c.status === 'leak').length;
  const warningCount = checks.filter((c) => c.status === 'warning').length;
  const protectedCount = checks.filter((c) => c.status === 'protected').length;
  const integrityPercent = Math.round((protectedCount / checks.length) * 100);
  const totalIssues = leakCount + warningCount;

  const headline =
    totalIssues === 0
      ? '0 Leak Rilevati'
      : totalIssues === 1
        ? '1 Bypass / Leak Rilevato'
        : `${totalIssues} Leak Rilevati`;

  const subtitle =
    totalIssues === 0
      ? `Tunnel ${config.engineMode === 'vpn' ? 'VPN' : 'Proxy'} + ${protoLabel} ${provider.name.split(' ')[0]} verificato senza perdite`
      : 'Rilevato bypass DNS o IPv6: usa il rimedio rapido qui sotto per sigillare il traffico';

  return {
    leakCount,
    warningCount,
    integrityPercent,
    headline,
    subtitle,
    testedAt: diag.lastRunAt ?? new Date().toTimeString().slice(0, 8),
    checks
  };
}

const ANTI_LOOP_POLICY_LABELS: Record<BurstAntiLoopPolicy, string> = {
  nxdomain_fast: 'NXDOMAIN immediato (anti-retry)',
  null_zero_ip: '0.0.0.0 + TTL lungo 180s',
  throttle_5s: 'Throttle 5s in background'
};

interface BurstSeed {
  id: string;
  packageName: string;
  appName: string;
  domain: string;
  baselineRetriesPerMin: number;
  estimatedBatteryDrainPercentHr: number;
  sparkline: number[];
}

const BURST_SEEDS: BurstSeed[] = [
  {
    id: 'burst-instagram',
    packageName: 'com.instagram.android',
    appName: 'Instagram',
    domain: 'graph.instagram.com',
    baselineRetriesPerMin: 184,
    estimatedBatteryDrainPercentHr: 1.9,
    sparkline: [22, 34, 48, 92, 160, 184, 170, 152, 178, 184, 166, 174]
  },
  {
    id: 'burst-heytap',
    packageName: 'com.heytap.market',
    appName: 'App Market (HeyTap)',
    domain: 'adx.ads.oppomobile.com',
    baselineRetriesPerMin: 96,
    estimatedBatteryDrainPercentHr: 1.1,
    sparkline: [14, 18, 26, 44, 78, 96, 88, 72, 90, 94, 82, 86]
  },
  {
    id: 'burst-temu',
    packageName: 'com.einnovation.temu',
    appName: 'Temu Shopping',
    domain: 'analytics.tiktok.com',
    baselineRetriesPerMin: 68,
    estimatedBatteryDrainPercentHr: 0.8,
    sparkline: [10, 12, 24, 38, 52, 68, 64, 58, 62, 66, 60, 56]
  }
];

export function evaluateTrackerBursts(config: AdAwayConfig, nowMs: number = Date.now()): TrackerBurstSummary {
  const burstCfg = config.trackerBurstAlert;
  const activeTempDomains = new Set(
    getActiveTemporaryAllows(config, nowMs).map((rule) => normalizeDomain(rule.host))
  );
  const bypassedPkgs = new Set(
    config.apps.filter((app) => app.bypassed).map((app) => app.packageName)
  );
  const mitigatedSet = new Set(burstCfg.mitigatedAppPackages);

  const events: TrackerBurstEvent[] = BURST_SEEDS.map((seed) => {
    const isTempAllowed = activeTempDomains.has(normalizeDomain(seed.domain));
    const isBypassed = bypassedPkgs.has(seed.packageName);
    const isExplicitlyMitigated =
      mitigatedSet.has(seed.packageName) || burstCfg.autoThrottleBackgroundLoops;
    const isMitigated =
      !config.protectionEnabled || isTempAllowed || isBypassed || isExplicitlyMitigated;

    const effectiveRetries = isMitigated
      ? Math.max(4, Math.round(seed.baselineRetriesPerMin * 0.08))
      : seed.baselineRetriesPerMin;

    let mitigationLabel: string | null = null;
    if (!config.protectionEnabled) {
      mitigationLabel = 'Protezione in pausa';
    } else if (isTempAllowed) {
      mitigationLabel = 'Pausa selettiva 15m attiva';
    } else if (isBypassed) {
      mitigationLabel = 'Esclusa in Split Tunnel';
    } else if (isExplicitlyMitigated) {
      mitigationLabel = ANTI_LOOP_POLICY_LABELS[burstCfg.antiLoopPolicy];
    }

    return {
      id: seed.id,
      packageName: seed.packageName,
      appName: seed.appName,
      domain: seed.domain,
      retriesPerMin: effectiveRetries,
      baselineRetriesPerMin: seed.baselineRetriesPerMin,
      estimatedBatteryDrainPercentHr: isMitigated ? 0.1 : seed.estimatedBatteryDrainPercentHr,
      mitigated: isMitigated,
      mitigationLabel,
      sparkline: isMitigated
        ? seed.sparkline.map((v, idx) => (idx >= 8 ? Math.max(6, Math.round(v * 0.1)) : v))
        : seed.sparkline
    };
  });

  const activeBursts = burstCfg.enabled
    ? events.filter((ev) => !ev.mitigated && ev.retriesPerMin >= burstCfg.retryThresholdPerMin)
    : [];

  const mitigatedCount = events.filter((ev) => ev.mitigated).length;
  const peakRetriesPerMin = Math.max(...events.map((e) => e.retriesPerMin), 0);
  const estimatedBatterySavedMinutesDay =
    14 + mitigatedCount * 18 + (burstCfg.autoThrottleBackgroundLoops ? 12 : 0);

  return {
    activeBurstCount: activeBursts.length,
    peakRetriesPerMin,
    estimatedBatterySavedMinutesDay,
    events
  };
}
