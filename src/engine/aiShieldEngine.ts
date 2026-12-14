import { isValidDomainPattern, normalizeDomain } from './filterEngine';
import { computeProtectionStats } from './statsEngine';
import type { AdAwayConfig, TrafficLogEntry } from './types';

// ---------------------------------------------------------------------------
// Bounded TTL + LRU Cache (Shared by Server Gemini Proxy & Client UI)
// ---------------------------------------------------------------------------

export interface CacheStats {
  size: number;
  maxEntries: number;
  hits: number;
  misses: number;
  evictions: number;
  hitRatePercent: number;
}

interface CacheEntry<T> {
  value: T;
  expiresAtMs: number;
}

export class TtlLruCache<T> {
  private readonly store = new Map<string, CacheEntry<T>>();
  private readonly maxEntries: number;
  private readonly ttlMs: number;
  private hits = 0;
  private misses = 0;
  private evictions = 0;

  constructor(maxEntries: number = 128, ttlMs: number = 15 * 60 * 1000) {
    this.maxEntries = Math.max(1, maxEntries);
    this.ttlMs = Math.max(1000, ttlMs);
  }

  get(key: string, nowMs: number = Date.now()): T | undefined {
    const entry = this.store.get(key);
    if (!entry) {
      this.misses += 1;
      return undefined;
    }
    if (entry.expiresAtMs <= nowMs) {
      this.store.delete(key);
      this.misses += 1;
      return undefined;
    }
    // Refresh recency for LRU ordering
    this.store.delete(key);
    this.store.set(key, entry);
    this.hits += 1;
    return entry.value;
  }

  set(key: string, value: T, nowMs: number = Date.now()): void {
    if (this.store.has(key)) {
      this.store.delete(key);
    } else if (this.store.size >= this.maxEntries) {
      const oldestKey = this.store.keys().next().value;
      if (oldestKey !== undefined) {
        this.store.delete(oldestKey);
        this.evictions += 1;
      }
    }
    this.store.set(key, { value, expiresAtMs: nowMs + this.ttlMs });
  }

  clear(): void {
    this.store.clear();
  }

  getStats(): CacheStats {
    const total = this.hits + this.misses;
    return {
      size: this.store.size,
      maxEntries: this.maxEntries,
      hits: this.hits,
      misses: this.misses,
      evictions: this.evictions,
      hitRatePercent: total > 0 ? Math.round((this.hits / total) * 100) : 0
    };
  }
}

// ---------------------------------------------------------------------------
// Bounded Parallel Worker Pool (Concurrency-Limited Parallelism)
// ---------------------------------------------------------------------------

export async function runParallelWithConcurrency<T, R>(
  items: readonly T[],
  concurrency: number,
  worker: (item: T, index: number) => Promise<R>
): Promise<R[]> {
  if (items.length === 0) return [];
  const limit = Math.max(1, Math.min(concurrency, items.length));
  const results = new Array<R>(items.length);
  let nextIndex = 0;

  const runners = Array.from({ length: limit }, async () => {
    while (true) {
      const current = nextIndex;
      if (current >= items.length) break;
      nextIndex += 1;
      results[current] = await worker(items[current], current);
    }
  });

  await Promise.all(runners);
  return results;
}

// ---------------------------------------------------------------------------
// Wave 7 AI Contracts (01–05)
// ---------------------------------------------------------------------------

export interface AiDomainExplanation {
  domain: string;
  owner: string;
  category: string;
  breakRiskPercent: number;
  verdict: 'safe_to_block' | 'caution' | 'essential';
  summary: string;
  recommendedAction: 'block' | 'allow_5m' | 'whitelist';
  cached?: boolean;
  latencyMs?: number;
}

export interface AiRepairDiagnosis {
  appName: string;
  analyzedCount: number;
  culpritDomain: string;
  culpritReason: string;
  confidencePercent: number;
  discardedTrackers: string[];
  recommendedDuration: 'permanent' | '5m';
  cached?: boolean;
  latencyMs?: number;
}

export interface AiPhishingScanResult {
  verdict: 'phishing' | 'suspicious' | 'safe';
  confidencePercent: number;
  detectedUrl: string;
  brandImpersonated: string;
  findings: string[];
  recommendedAction: 'block_both' | 'caution' | 'safe';
  cached?: boolean;
  latencyMs?: number;
}

export interface AiGeneratedRuleEntry {
  action: 'block' | 'allow';
  domain: string;
  adblockRule: string;
  reason: string;
}

export interface AiGeneratedRulePack {
  summary: string;
  scheduleLabel: string;
  rules: AiGeneratedRuleEntry[];
  cached?: boolean;
  latencyMs?: number;
}

export interface AiDigestOptimizationItem {
  id: string;
  title: string;
  impact: string;
  actionType: 'dedup_lists' | 'block_trackers' | 'prune_redundant';
  domains?: string[];
}

export interface AiPrivacyDigestResult {
  weekLabel: string;
  grade: 'A+' | 'A' | 'B+' | 'B';
  executiveSummary: string;
  anomalies: string[];
  optimizations: AiDigestOptimizationItem[];
  cached?: boolean;
  latencyMs?: number;
}

export interface AiServerCacheTelemetry {
  hits: number;
  misses: number;
  size: number;
  maxEntries: number;
  hitRatePercent: number;
  parallelWorkers: number;
  model: string;
}

// ---------------------------------------------------------------------------
// Pure Helpers & Sanitizers
// ---------------------------------------------------------------------------

export function sanitizeDomainCandidate(raw: string): string | null {
  const clean = normalizeDomain(raw);
  if (!clean || !isValidDomainPattern(clean)) return null;
  return clean;
}

export function sanitizeAiRuleEntries(
  rawRules: Array<{ action?: string; domain?: string; adblockRule?: string; reason?: string }>
): AiGeneratedRuleEntry[] {
  const seen = new Set<string>();
  const valid: AiGeneratedRuleEntry[] = [];

  for (const r of rawRules) {
    const cleanDomain = sanitizeDomainCandidate(r.domain ?? '');
    if (!cleanDomain) continue;
    const action: 'block' | 'allow' = r.action === 'allow' ? 'allow' : 'block';
    const dedupKey = `${action}:${cleanDomain}`;
    if (seen.has(dedupKey)) continue;
    seen.add(dedupKey);

    const adblockRule =
      action === 'allow' ? `@@||${cleanDomain}^` : `||${cleanDomain}^`;
    valid.push({
      action,
      domain: cleanDomain,
      adblockRule,
      reason: (r.reason ?? '').trim().slice(0, 140) || 'Regola generata da AI NextShield'
    });
  }

  return valid.slice(0, 12);
}

export function extractRecentBlockedForApp(
  logs: TrafficLogEntry[],
  appName?: string
): { appName: string; blockedDomains: string[] } {
  const blockedLogs = logs.filter((l) => l.verdict === 'blocked');
  const targetApp =
    appName?.trim() ||
    blockedLogs[0]?.appName ||
    'Zalando';

  const matchingAppDomains = blockedLogs
    .filter((l) => l.appName.toLowerCase() === targetApp.toLowerCase())
    .map((l) => normalizeDomain(l.domain));

  const fallbackDomains = blockedLogs.map((l) => normalizeDomain(l.domain));
  const merged = Array.from(new Set([...matchingAppDomains, ...fallbackDomains])).filter(Boolean);

  if (merged.length === 0) {
    return {
      appName: targetApp,
      blockedDomains: [
        'checkout-3ds.gateway-cdn.eu',
        'ads.adjust.com',
        'metrics.criteo.com',
        'pixel.facebook.com'
      ]
    };
  }

  return {
    appName: targetApp,
    blockedDomains: merged.slice(0, 16)
  };
}

export function buildWeeklyDigestRequestPayload(
  config: AdAwayConfig,
  logs: TrafficLogEntry[]
): {
  totalBlocked: number;
  blockRatePercent: number;
  enabledSources: Array<{ label: string; entryCount: number }>;
  noisyApps: Array<{ appName: string; blockedCount: number }>;
  estimatedRamMb: number;
} {
  const stats = computeProtectionStats(logs, '7d', config);
  const enabledSources = config.sources
    .filter((s) => s.enabled && (s as { listType?: string }).listType !== 'allow')
    .map((s) => ({ label: s.label, entryCount: s.entryCount }));

  const totalEntries = enabledSources.reduce((sum, s) => sum + s.entryCount, 0);
  const estimatedRamMb = Math.max(8, Math.round(totalEntries / 14500));

  return {
    totalBlocked: stats.totalBlocked,
    blockRatePercent: stats.blockRatePercent,
    enabledSources,
    noisyApps: stats.noisyApps.slice(0, 5).map((a) => ({
      appName: a.appName,
      blockedCount: a.blockedCount
    })),
    estimatedRamMb
  };
}
