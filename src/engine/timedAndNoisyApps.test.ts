import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_CONFIG } from './defaults';
import {
  evaluateDomain,
  formatRemainingDuration,
  getActiveTemporaryAllows
} from './filterEngine';
import { computeNoisyApps, computeProtectionStats } from './statsEngine';
import type { AdAwayConfig, TrafficLogEntry } from './types';

test('evaluateDomain allows blocked domain while temporary whitelist is active and re-blocks on expiry', () => {
  const now = 1_700_000_000_000;
  const fifteenMinMs = 15 * 60 * 1000;

  const configWithTempAllow: AdAwayConfig = {
    ...DEFAULT_CONFIG,
    temporaryAllowlist: [
      {
        id: 'tmp-1',
        host: 'googleads.g.doubleclick.net',
        durationMinutes: 15,
        createdAtMs: now,
        expiresAtMs: now + fifteenMinMs
      }
    ]
  };

  const whileActive = evaluateDomain(
    'googleads.g.doubleclick.net',
    configWithTempAllow,
    'com.android.chrome',
    now + 60_000
  );
  assert.equal(whileActive.verdict, 'allowed');
  assert.equal(whileActive.matchedSource, 'Whitelist a Tempo');
  assert.match(whileActive.reason, /14:00 rimanenti/);

  const afterExpiry = evaluateDomain(
    'googleads.g.doubleclick.net',
    configWithTempAllow,
    'com.android.chrome',
    now + fifteenMinMs + 1000
  );
  assert.equal(afterExpiry.verdict, 'blocked');
});

test('getActiveTemporaryAllows filters expired entries and sorts by soonest expiry', () => {
  const now = 1_700_000_000_000;
  const config: AdAwayConfig = {
    ...DEFAULT_CONFIG,
    temporaryAllowlist: [
      {
        id: 'late',
        host: 'ads-api.tiktok.com',
        durationMinutes: 60,
        createdAtMs: now,
        expiresAtMs: now + 3_600_000
      },
      {
        id: 'expired',
        host: 'expired.tracker.net',
        durationMinutes: 15,
        createdAtMs: now - 1_000_000,
        expiresAtMs: now - 10_000
      },
      {
        id: 'soon',
        host: 'track.shop.it',
        durationMinutes: 15,
        createdAtMs: now,
        expiresAtMs: now + 900_000
      }
    ]
  };

  const active = getActiveTemporaryAllows(config, now);
  assert.deepEqual(
    active.map((r) => r.host),
    ['track.shop.it', 'ads-api.tiktok.com']
  );
  assert.equal(formatRemainingDuration(now + 872_000, now), '14:32');
  assert.equal(formatRemainingDuration(now + 3_725_000, now), '1:02:05');
});

test('computeNoisyApps ranks apps by blocked trackers, scales by range, and reflects split tunnel bypass', () => {
  const sampleLogs: TrafficLogEntry[] = [
    {
      id: 'l-1',
      timestamp: '10:00:00',
      domain: 'graph.instagram.com',
      packageName: 'com.instagram.android',
      appName: 'Instagram',
      protocol: 'DoH',
      verdict: 'blocked',
      reason: 'Sorgente: StevenBlack',
      resolvedIp: '0.0.0.0',
      latencyMs: 2
    },
    {
      id: 'l-2',
      timestamp: '10:01:00',
      domain: 'adx.ads.oppomobile.com',
      packageName: 'com.heytap.market',
      appName: 'App Market (HeyTap)',
      protocol: 'DNS-UDP',
      verdict: 'blocked',
      reason: 'Sorgente: ColorOS Shield',
      resolvedIp: '0.0.0.0',
      latencyMs: 2
    }
  ];

  const todayApps = computeNoisyApps(sampleLogs, DEFAULT_CONFIG, 'today');
  const weekApps = computeNoisyApps(sampleLogs, DEFAULT_CONFIG, '7d');

  assert.ok(todayApps.length >= 4);
  assert.equal(todayApps[0].packageName, 'com.instagram.android');
  assert.equal(todayApps[0].barPercent, 100);
  assert.ok(todayApps[0].topBlockedDomains.length > 0);
  assert.equal(todayApps[0].hourlyBuckets.length, 12);
  assert.ok(weekApps[0].blockedCount > todayApps[0].blockedCount);

  const withInstagramBypassed: AdAwayConfig = {
    ...DEFAULT_CONFIG,
    apps: DEFAULT_CONFIG.apps.map((a) =>
      a.packageName === 'com.instagram.android' ? { ...a, bypassed: true } : a
    )
  };
  const stats = computeProtectionStats(sampleLogs, 'today', withInstagramBypassed);
  const ig = stats.noisyApps.find((a) => a.packageName === 'com.instagram.android');
  assert.equal(ig?.bypassed, true);
});
