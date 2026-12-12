import { normalizeDomain } from './filterEngine';
import type { AdAwayConfig, CnameRadarDetection } from './types';

export interface EvaluatedCnameRadarEntry extends CnameRadarDetection {
  verdict: 'blocked' | 'allowed';
  hops: number;
  reason: string;
}

export interface CnameRadarSummary {
  active: boolean;
  totalBlockedToday: number;
  activeBlockedChains: number;
  allowedExceptions: number;
  entries: EvaluatedCnameRadarEntry[];
}

const SIMULATED_CNAME_PROBES: Array<Omit<CnameRadarDetection, 'id' | 'lastSeenAt'>> = [
  {
    firstPartyHost: 'stat.repubblica.it',
    cnameChain: ['repubblica.wt-eu02.net', 'webtrekk.net'],
    hiddenTracker: 'webtrekk.net',
    trackerVendor: 'Mapp / Webtrekk',
    appName: 'Google Chrome',
    hitsToday: 3
  },
  {
    firstPartyHost: 'analytics.esselunga.it',
    cnameChain: ['esselunga.xiti.com', 'at-o.net'],
    hiddenTracker: 'at-o.net',
    trackerVendor: 'Piano / AT Internet',
    appName: 'Esselunga App',
    hitsToday: 2
  },
  {
    firstPartyHost: 'edge.mediamarkt.it',
    cnameChain: ['mm.adobedc.net', 'demdex.net'],
    hiddenTracker: 'demdex.net',
    trackerVendor: 'Adobe Audience Manager',
    appName: 'Google Chrome',
    hitsToday: 4
  }
];

/**
 * Evaluates CNAME Cloaking Radar detections against current protection,
 * Pro DNS deep multi-hop CNAME setting, and explicit user whitelist exceptions.
 */
export function evaluateCnameRadarEntries(config: AdAwayConfig): CnameRadarSummary {
  const active =
    config.protectionEnabled &&
    config.cnameRadar.enabled &&
    config.proDnsEngine.deepMultiHopCname;

  const whitelistSet = new Set(config.whitelist.map((r) => normalizeDomain(r.host)));

  const entries: EvaluatedCnameRadarEntry[] = config.cnameRadar.detections.map((item) => {
    const cleanHost = normalizeDomain(item.firstPartyHost);
    const explicitlyAllowed = whitelistSet.has(cleanHost);
    const blocked = active && !explicitlyAllowed;

    return {
      ...item,
      hops: Math.max(1, item.cnameChain.length),
      verdict: blocked ? 'blocked' : 'allowed',
      reason: explicitlyAllowed
        ? 'Consentito da eccezione manuale Radar CNAME'
        : active
          ? `Catena CNAME multi-hop bloccata (${item.trackerVendor})`
          : 'Ispezione CNAME Cloaking disattivata'
    };
  });

  const activeBlockedChains = entries.filter((e) => e.verdict === 'blocked').length;
  const allowedExceptions = entries.filter((e) => e.verdict === 'allowed').length;
  const totalBlockedToday = entries
    .filter((e) => e.verdict === 'blocked')
    .reduce((sum, e) => sum + e.hitsToday, 0);

  return {
    active,
    totalBlockedToday,
    activeBlockedChains,
    allowedExceptions,
    entries
  };
}

/**
 * Toggles a 1-tap whitelist exception for a first-party CNAME cloaked host.
 */
export function toggleCnameRadarException(
  config: AdAwayConfig,
  firstPartyHost: string,
  todayLabel: string = new Date().toISOString().slice(0, 10)
): { config: AdAwayConfig; nowAllowed: boolean } {
  const clean = normalizeDomain(firstPartyHost);
  if (!clean) return { config, nowAllowed: false };

  const existsInWhitelist = config.whitelist.some((r) => normalizeDomain(r.host) === clean);
  if (existsInWhitelist) {
    return {
      nowAllowed: false,
      config: {
        ...config,
        whitelist: config.whitelist.filter((r) => normalizeDomain(r.host) !== clean)
      }
    };
  }

  return {
    nowAllowed: true,
    config: {
      ...config,
      whitelist: [
        {
          id: `wl-cname-${Date.now()}-${clean}`,
          host: clean,
          note: 'Eccezione Radar CNAME Cloaking',
          addedAt: todayLabel
        },
        ...config.whitelist
      ]
    }
  };
}

/**
 * Simulates intercepting a fresh multi-hop CNAME cloaking chain in the Web Studio.
 */
export function simulateCnameCloakingProbe(
  config: AdAwayConfig,
  cursor: number,
  nowLabel: string = new Date().toTimeString().slice(0, 5)
): { config: AdAwayConfig; detected: CnameRadarDetection } {
  const probe = SIMULATED_CNAME_PROBES[Math.abs(cursor) % SIMULATED_CNAME_PROBES.length];
  const existing = config.cnameRadar.detections.find(
    (d) => normalizeDomain(d.firstPartyHost) === normalizeDomain(probe.firstPartyHost)
  );

  if (existing) {
    const updated: CnameRadarDetection = {
      ...existing,
      hitsToday: existing.hitsToday + 1,
      lastSeenAt: nowLabel
    };
    return {
      detected: updated,
      config: {
        ...config,
        cnameRadar: {
          ...config.cnameRadar,
          detections: [
            updated,
            ...config.cnameRadar.detections.filter((d) => d.id !== existing.id)
          ]
        }
      }
    };
  }

  const created: CnameRadarDetection = {
    ...probe,
    id: `cname-sim-${cursor}-${probe.firstPartyHost}`,
    lastSeenAt: nowLabel
  };
  return {
    detected: created,
    config: {
      ...config,
      cnameRadar: {
        ...config.cnameRadar,
        detections: [created, ...config.cnameRadar.detections].slice(0, 12)
      }
    }
  };
}
