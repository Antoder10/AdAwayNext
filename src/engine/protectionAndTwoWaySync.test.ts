import assert from 'node:assert/strict';
import test from 'node:test';
import { DEFAULT_CONFIG } from './defaults';
import {
  applyPiHolePushSuccess,
  buildPiHoleV5PushQueries,
  buildPiHoleV6PushPayloads,
  queuePiHoleOutboundChange,
  removePiHoleOutboundChange
} from './piholeSync';
import { runDnsProtectionSuite } from './protectionTestEngine';

test('runDnsProtectionSuite reports actionable score and reaches 100% when OISD Small is enabled', () => {
  const baseline = runDnsProtectionSuite(DEFAULT_CONFIG);
  assert.equal(baseline.totalCount, 24);
  assert.equal(baseline.categories.length, 4);
  assert.ok(baseline.score >= 85 && baseline.score < 100, `Expected <100% baseline, got ${baseline.score}%`);
  assert.ok(
    baseline.recommendations.some((r) => r.actionType === 'enable_source' && r.sourceId === 'oisd-small'),
    'Expected OISD Small recommendation for uncovered probes'
  );

  const upgradedConfig = {
    ...DEFAULT_CONFIG,
    sources: DEFAULT_CONFIG.sources.map((s) => (s.id === 'oisd-small' ? { ...s, enabled: true } : s))
  };
  const perfect = runDnsProtectionSuite(upgradedConfig);
  assert.equal(perfect.score, 100);
  assert.equal(perfect.blockedCount, perfect.totalCount);
  assert.equal(perfect.recommendations.length, 0);
});

test('runDnsProtectionSuite drops to 0% and suggests re-enabling shield when protection is off', () => {
  const paused = runDnsProtectionSuite({
    ...DEFAULT_CONFIG,
    protectionEnabled: false
  });
  assert.equal(paused.score, 0);
  assert.equal(paused.blockedCount, 0);
  assert.equal(paused.recommendations[0]?.actionType, 'enable_protection');
});

test('two-way Pi-hole outbound queue deduplicates, builds v6/v5 payloads, and logs push history', () => {
  let queue = queuePiHoleOutboundChange([], 'https://Promo.Negozio.it/path', 'allow', 'phone_log', '14:20');
  assert.equal(queue.length, 1);
  assert.equal(queue[0].host, 'promo.negozio.it');
  assert.equal(queue[0].action, 'allow');

  // Re-adding same host with deny overrides the prior allow instead of duplicating
  queue = queuePiHoleOutboundChange(queue, 'promo.negozio.it', 'deny', 'custom_rule', '14:21');
  assert.equal(queue.length, 1);
  assert.equal(queue[0].action, 'deny');

  queue = queuePiHoleOutboundChange(queue, 'safe.partner.org', 'allow', 'phone_log', '14:22');
  assert.equal(queue.length, 2);

  const v6Payloads = buildPiHoleV6PushPayloads(queue);
  assert.equal(v6Payloads[0].endpointPath, '/api/domains/allow/exact');
  assert.equal(v6Payloads[0].body.domain, 'safe.partner.org');
  assert.equal(v6Payloads[1].endpointPath, '/api/domains/deny/exact');

  const v5Queries = buildPiHoleV5PushQueries(queue);
  assert.equal(v5Queries[0].list, 'white');
  assert.ok(v5Queries[1].queryString.includes('list=black&add=promo.negozio.it'));

  const trimmed = removePiHoleOutboundChange(queue, 'safe.partner.org');
  assert.equal(trimmed.length, 1);

  const updatedSettings = applyPiHolePushSuccess(
    {
      ...DEFAULT_CONFIG.piHoleSync,
      pendingOutboundChanges: queue,
      syncHistory: []
    },
    '14:25'
  );
  assert.equal(updatedSettings.pendingOutboundChanges.length, 0);
  assert.equal(updatedSettings.syncHistory.length, 1);
  assert.equal(updatedSettings.syncHistory[0].direction, 'push');
  assert.equal(updatedSettings.syncHistory[0].count, 2);
});
