import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_CONFIG } from './defaults';
import {
  buildPiHoleV6GroupScopedPayload,
  buildQuickUnblockCandidates,
  computeSleepGuardReport,
  countRemainingProtectedTrackers,
  parsePiHoleV6GroupsPayload,
  toggleSleepGuardDomain,
  upsertPiHoleGroupRule
} from './wave2FeaturesEngine';
import type { AdAwayConfig } from './types';

test('Proposta 02: Quick Unblock 5m surfaces recent blocked domains and tracks active temporary allow countdown', () => {
  const now = 1_750_000_000_000;
  const withActiveUnblock: AdAwayConfig = {
    ...DEFAULT_CONFIG,
    temporaryAllowlist: [
      {
        id: 'tmp-1',
        host: 'auth-3ds.nexi.it',
        durationMinutes: 5,
        createdAtMs: now,
        expiresAtMs: now + 5 * 60_000
      }
    ]
  };

  const candidates = buildQuickUnblockCandidates(withActiveUnblock, [], now);
  assert.ok(candidates.length >= 3);
  const nexi = candidates.find((c) => c.domain === 'auth-3ds.nexi.it');
  assert.ok(nexi);
  assert.equal(nexi.activeUnblockExpiresAtMs, now + 5 * 60_000);

  const spid = candidates.find((c) => c.domain === 'cdn.spid.gov.it');
  assert.ok(spid);
  assert.equal(spid.activeUnblockExpiresAtMs, null);

  const protectedCount = countRemainingProtectedTrackers(withActiveUnblock, [], now);
  assert.ok(protectedCount >= 12);
});

test('Proposta 04: Sleep-Guard computes overnight screen-off blocked pings and updates savings when toggling vampire domain', () => {
  const initialReport = computeSleepGuardReport(DEFAULT_CONFIG);
  assert.equal(initialReport.hourlyBuckets.length, 8);
  assert.equal(initialReport.activeVampireBlocks, 4);
  assert.equal(initialReport.totalBlockedPings, 94 + 68 + 51 + 38);
  assert.ok(initialReport.estimatedStandbyMinutesSaved >= 30);

  // Enable the 5th vampire domain (sdk.iad-01.braze.com: 61 pings)
  const toggled = toggleSleepGuardDomain(DEFAULT_CONFIG, 'sdk.iad-01.braze.com');
  const updatedReport = computeSleepGuardReport(toggled);
  assert.equal(updatedReport.activeVampireBlocks, 5);
  assert.equal(updatedReport.totalBlockedPings, 312);
  assert.equal(updatedReport.estimatedStandbyMinutesSaved, 42);
});

test('Proposta 05: Pi-hole v6 Groups parser and group-scoped payload isolate Smartphone rules from Smart TV LAN', () => {
  const sampleGroupsJson = JSON.stringify({
    groups: [
      { id: 0, name: 'Default', description: 'Global LAN', enabled: true },
      { id: 1, name: 'Smart TV LAN', description: 'Living room TVs', enabled: true },
      { id: 2, name: 'Smartphone OnePlus 15', description: 'Mobile rules', enabled: true }
    ]
  });

  const groups = parsePiHoleV6GroupsPayload(sampleGroupsJson);
  assert.equal(groups.length, 3);
  assert.equal(groups.find((g) => g.id === 1)?.protectedLan, true);
  assert.equal(groups.find((g) => g.id === 2)?.protectedLan, false);

  const payload = buildPiHoleV6GroupScopedPayload(
    'api.sofascore.com',
    'allow',
    2,
    'Smartphone OnePlus 15'
  );
  assert.ok(payload);
  assert.equal(payload.endpointPath, '/api/domains/allow/exact');
  assert.deepEqual(payload.body.groups, [2]);

  const updatedRules = upsertPiHoleGroupRule(
    DEFAULT_CONFIG.piHoleGroups.groupRules,
    'cdn.spid.gov.it',
    'allow',
    2,
    '15:10'
  );
  assert.equal(updatedRules[0].domain, 'cdn.spid.gov.it');
  assert.equal(updatedRules[0].groupId, 2);
});
