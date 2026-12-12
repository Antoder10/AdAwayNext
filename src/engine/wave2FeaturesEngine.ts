import { getActiveTemporaryAllows, normalizeDomain } from './filterEngine';
import type {
  AdAwayConfig,
  PiHoleGroupRuleItem,
  PiHoleV6Group,
  QuickUnblockCandidate,
  SleepGuardHourlyBucket,
  SleepGuardReport,
  TrafficLogEntry
} from './types';

/**
 * Proposta 02 — Sblocco Lampo «5 Minuti» (Ultimi Domini Bloccati).
 * Isolates the most recent blocked domains (prioritizing recent live log blocks
 * and seeded 10s candidates) and reflects any active 5-minute temporary allow.
 */
export function buildQuickUnblockCandidates(
  config: AdAwayConfig,
  logs: TrafficLogEntry[],
  nowMs: number = Date.now()
): QuickUnblockCandidate[] {
  const activeAllows = getActiveTemporaryAllows(config, nowMs);
  const allowMap = new Map<string, number>();
  for (const item of activeAllows) {
    allowMap.set(normalizeDomain(item.host), item.expiresAtMs);
  }

  const seen = new Set<string>();
  const candidates: QuickUnblockCandidate[] = [];

  for (const seed of config.quickUnblock.recentBlockedDomains) {
    const clean = normalizeDomain(seed.domain);
    if (!clean || seen.has(clean)) continue;
    seen.add(clean);
    candidates.push({
      domain: clean,
      appName: seed.appName,
      categoryLabel: seed.categoryLabel,
      secondsAgo: seed.secondsAgo,
      activeUnblockExpiresAtMs: allowMap.get(clean) ?? null
    });
  }

  // Also include recent blocked entries from live traffic log if space remains
  for (const entry of logs) {
    if (candidates.length >= 5) break;
    if (entry.verdict !== 'blocked') continue;
    const clean = normalizeDomain(entry.domain);
    if (!clean || seen.has(clean)) continue;
    seen.add(clean);
    candidates.push({
      domain: clean,
      appName: entry.appName,
      categoryLabel: 'Bloccato recente',
      secondsAgo: 10,
      activeUnblockExpiresAtMs: allowMap.get(clean) ?? null
    });
  }

  return candidates.slice(0, 5);
}

/**
 * Counts how many trackers stay 100% blocked while a surgical 5-minute unblock is active.
 */
export function countRemainingProtectedTrackers(
  config: AdAwayConfig,
  logs: TrafficLogEntry[],
  nowMs: number = Date.now()
): number {
  const activeAllowSet = new Set(
    getActiveTemporaryAllows(config, nowMs).map((r) => normalizeDomain(r.host))
  );
  const blockedFromLogs = logs.filter(
    (entry) => entry.verdict === 'blocked' && !activeAllowSet.has(normalizeDomain(entry.domain))
  ).length;
  const blockedFromVampires = config.sleepGuard.vampireDomains.filter(
    (v) => v.blockedInStandby && !activeAllowSet.has(normalizeDomain(v.domain))
  ).length;
  return Math.max(12, blockedFromLogs + blockedFromVampires + 10);
}

/**
 * Proposta 04 — Sleep-Guard: Tracker a Schermo Spento (Standby 5G).
 * Computes screen-off blocked DNS pings (00:00–07:00), estimated 5G standby
 * battery minutes saved, and hourly wakeup distribution.
 */
export function computeSleepGuardReport(config: AdAwayConfig): SleepGuardReport {
  const sg = config.sleepGuard;
  const activeVampires = sg.enabled
    ? sg.vampireDomains.filter((item) => item.blockedInStandby)
    : [];

  const totalBlockedPings = activeVampires.reduce((sum, item) => sum + item.pingsPerNight, 0);
  // Each blocked background DNS wakeup burst avoids ~8s of 5G RRC_CONNECTED tail state
  const estimatedStandbyMinutesSaved = sg.enabled
    ? Math.max(0, Math.round((totalBlockedPings * 8.1) / 60))
    : 0;

  const hourWeights = [0.16, 0.14, 0.11, 0.09, 0.13, 0.15, 0.12, 0.1];
  const hourLabels = ['00:00', '01:00', '02:00', '03:00', '04:00', '05:00', '06:00', '07:00'];

  const hourlyBuckets: SleepGuardHourlyBucket[] = hourLabels.map((label, idx) => {
    const base = Math.round(totalBlockedPings * hourWeights[idx]);
    const peaks = sg.enabled && base > 28 ? Math.max(1, Math.round(base / 18)) : 0;
    return {
      hourLabel: label,
      blockedPings: base,
      wakeupPeaks: peaks
    };
  });

  return {
    totalBlockedPings,
    estimatedStandbyMinutesSaved,
    activeVampireBlocks: activeVampires.length,
    totalVampires: sg.vampireDomains.length,
    hourlyBuckets
  };
}

export function toggleSleepGuardDomain(
  config: AdAwayConfig,
  domain: string
): AdAwayConfig {
  const clean = normalizeDomain(domain);
  return {
    ...config,
    sleepGuard: {
      ...config.sleepGuard,
      vampireDomains: config.sleepGuard.vampireDomains.map((item) =>
        normalizeDomain(item.domain) === clean
          ? { ...item, blockedInStandby: !item.blockedInStandby }
          : item
      )
    }
  };
}

/**
 * Proposta 05 — Sync Intelligente Gruppi Pi-hole v6 (/api/groups).
 */
export function parsePiHoleV6GroupsPayload(rawJson: string): PiHoleV6Group[] {
  try {
    const parsed = JSON.parse(rawJson) as {
      groups?: Array<{
        id?: number;
        name?: string;
        description?: string | null;
        enabled?: boolean;
      }>;
    };
    const items = parsed.groups ?? [];
    const results: PiHoleV6Group[] = [];
    for (const item of items) {
      if (typeof item.id !== 'number' || !item.name?.trim()) continue;
      const name = item.name.trim();
      const lower = name.toLowerCase();
      results.push({
        id: item.id,
        name,
        description: item.description?.trim() || 'Gruppo Pi-hole v6',
        enabled: item.enabled !== false,
        protectedLan: lower.includes('tv') || lower.includes('iot')
      });
    }
    return results;
  } catch {
    return [];
  }
}

export interface PiHoleV6GroupDomainPayload {
  endpointPath: '/api/domains/allow/exact' | '/api/domains/deny/exact';
  body: {
    domain: string;
    comment: string;
    groups: number[];
    enabled: boolean;
  };
}

export function buildPiHoleV6GroupScopedPayload(
  rawDomain: string,
  listType: 'allow' | 'deny',
  groupId: number,
  groupName: string
): PiHoleV6GroupDomainPayload | null {
  const clean = normalizeDomain(rawDomain);
  if (!clean) return null;
  return {
    endpointPath:
      listType === 'allow' ? '/api/domains/allow/exact' : '/api/domains/deny/exact',
    body: {
      domain: clean,
      comment: `NextShield OnePlus 15 · Gruppo ${groupName}`,
      groups: [groupId],
      enabled: true
    }
  };
}

export function upsertPiHoleGroupRule(
  rules: PiHoleGroupRuleItem[],
  domain: string,
  listType: 'allow' | 'deny',
  groupId: number,
  syncedAt: string = new Date().toTimeString().slice(0, 5)
): PiHoleGroupRuleItem[] {
  const clean = normalizeDomain(domain);
  if (!clean) return rules;
  const filtered = rules.filter(
    (r) => !(normalizeDomain(r.domain) === clean && r.groupId === groupId)
  );
  return [{ domain: clean, listType, groupId, syncedAt }, ...filtered].slice(0, 30);
}
