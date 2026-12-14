import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_CONFIG } from './defaults';
import {
  TtlLruCache,
  buildWeeklyDigestRequestPayload,
  extractRecentBlockedForApp,
  runParallelWithConcurrency,
  sanitizeAiRuleEntries,
  sanitizeDomainCandidate
} from './aiShieldEngine';
import type { TrafficLogEntry } from './types';

test('TtlLruCache enforces LRU eviction, recency refresh, TTL expiry, and hit rate stats', () => {
  const cache = new TtlLruCache<string>(2, 5_000);
  const t0 = 1_000_000;

  assert.equal(cache.get('a', t0), undefined); // miss 1
  cache.set('a', 'alpha', t0);
  cache.set('b', 'beta', t0 + 100);

  // Access 'a' so 'b' becomes least-recently-used
  assert.equal(cache.get('a', t0 + 200), 'alpha'); // hit 1

  // Inserting 'c' should evict 'b', keeping 'a'
  cache.set('c', 'gamma', t0 + 300);
  assert.equal(cache.get('b', t0 + 400), undefined); // miss 2
  assert.equal(cache.get('a', t0 + 400), 'alpha'); // hit 2

  // After TTL expires, 'a' returns undefined
  assert.equal(cache.get('a', t0 + 6_000), undefined); // miss 3

  const stats = cache.getStats();
  assert.equal(stats.hits, 2);
  assert.equal(stats.misses, 3);
  assert.equal(stats.evictions, 1);
  assert.equal(stats.hitRatePercent, 40);
});

test('runParallelWithConcurrency preserves output order and never exceeds concurrency limit', async () => {
  let inFlight = 0;
  let peakInFlight = 0;
  const inputs = [10, 20, 30, 40, 50, 60];

  const results = await runParallelWithConcurrency(inputs, 2, async (val) => {
    inFlight += 1;
    peakInFlight = Math.max(peakInFlight, inFlight);
    await new Promise((r) => setTimeout(r, 10));
    inFlight -= 1;
    return val * 2;
  });

  assert.deepEqual(results, [20, 40, 60, 80, 100, 120]);
  assert.ok(peakInFlight <= 2, `Expected peak concurrency <= 2, got ${peakInFlight}`);
  assert.equal(peakInFlight, 2);
});

test('sanitizeDomainCandidate and sanitizeAiRuleEntries filter invalid inputs and deduplicate cleanly', () => {
  assert.equal(sanitizeDomainCandidate('https://Metrics-EU.Edge-Trk.Net/v1?x=1'), 'metrics-eu.edge-trk.net');
  assert.equal(sanitizeDomainCandidate('<script>alert(1)</script>'), null);
  assert.equal(sanitizeDomainCandidate('not a domain'), null);

  const sanitized = sanitizeAiRuleEntries([
    { action: 'block', domain: 'https://shorts.youtube.com/feed', reason: 'Blocca Shorts' },
    { action: 'block', domain: 'SHORTS.YOUTUBE.COM', reason: 'Duplicato' },
    { action: 'allow', domain: 'youtube.com', reason: 'Mantieni video normali' },
    { action: 'block', domain: 'javascript:alert(1)', reason: 'Invalido' }
  ]);

  assert.equal(sanitized.length, 2);
  assert.equal(sanitized[0].adblockRule, '||shorts.youtube.com^');
  assert.equal(sanitized[1].adblockRule, '@@||youtube.com^');
});

test('extractRecentBlockedForApp and buildWeeklyDigestRequestPayload extract real telemetry', () => {
  const sampleLogs: TrafficLogEntry[] = [
    {
      id: '1',
      timestamp: '14:30:01',
      domain: 'checkout-3ds.gateway-cdn.eu',
      packageName: 'de.zalando.mobile',
      appName: 'Zalando',
      protocol: 'DoH',
      verdict: 'blocked',
      reason: 'Lista',
      resolvedIp: '0.0.0.0',
      latencyMs: 1
    },
    {
      id: '2',
      timestamp: '14:30:02',
      domain: 'ads.adjust.com',
      packageName: 'de.zalando.mobile',
      appName: 'Zalando',
      protocol: 'DoH',
      verdict: 'blocked',
      reason: 'Broker',
      resolvedIp: '0.0.0.0',
      latencyMs: 1
    }
  ];

  const extracted = extractRecentBlockedForApp(sampleLogs, 'Zalando');
  assert.equal(extracted.appName, 'Zalando');
  assert.deepEqual(extracted.blockedDomains, ['checkout-3ds.gateway-cdn.eu', 'ads.adjust.com']);

  const digestPayload = buildWeeklyDigestRequestPayload(DEFAULT_CONFIG, sampleLogs);
  assert.ok(digestPayload.enabledSources.length > 0);
  assert.ok(digestPayload.estimatedRamMb >= 8);
});
