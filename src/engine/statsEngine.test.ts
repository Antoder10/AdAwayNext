import assert from 'node:assert/strict';
import test from 'node:test';
import { DEFAULT_CONFIG } from './defaults';
import {
  computeProtectionStats,
  evaluateWifiAutomationState,
  parseFullBackupJson,
  runDnsSecurityAudit
} from './statsEngine';
import type { TrafficLogEntry } from './types';

const SAMPLE_LOGS: TrafficLogEntry[] = [
  {
    id: 'l1',
    timestamp: '10:01:02',
    domain: 'googleads.g.doubleclick.net',
    packageName: 'com.android.chrome',
    appName: 'Google Chrome',
    protocol: 'DoH',
    verdict: 'blocked',
    reason: 'Lista Bloccati',
    resolvedIp: '0.0.0.0',
    latencyMs: 2
  },
  {
    id: 'l2',
    timestamp: '10:01:08',
    domain: 'tracker.custom.example',
    packageName: 'com.instagram.android',
    appName: 'Instagram',
    protocol: 'DoH',
    verdict: 'blocked',
    reason: 'Lista Bloccati',
    resolvedIp: '0.0.0.0',
    latencyMs: 2
  },
  {
    id: 'l3',
    timestamp: '10:01:15',
    domain: 'api.github.com',
    packageName: 'com.android.chrome',
    appName: 'Google Chrome',
    protocol: 'DoH',
    verdict: 'allowed',
    reason: 'Upstream Cloudflare',
    resolvedIp: '1.1.1.2',
    latencyMs: 14
  }
];

test('computeProtectionStats scales across today/7d/30d and ranks top trackers descending', () => {
  const today = computeProtectionStats(SAMPLE_LOGS, 'today');
  const week = computeProtectionStats(SAMPLE_LOGS, '7d');
  const month = computeProtectionStats(SAMPLE_LOGS, '30d');

  assert.equal(today.buckets.length, 12);
  assert.ok(today.blockRatePercent > 0 && today.blockRatePercent < 100);
  assert.ok(today.savedMegabytes > 0);
  assert.ok(week.totalBlocked > today.totalBlocked * 5);
  assert.ok(month.totalBlocked > week.totalBlocked * 3);

  assert.ok(today.topTrackers.length >= 5);
  assert.equal(today.topTrackers[0].sharePercent, 100);
  for (let i = 1; i < today.topTrackers.length; i += 1) {
    assert.ok(today.topTrackers[i - 1].count >= today.topTrackers[i].count);
  }
});

test('evaluateWifiAutomationState auto-pauses on Home Wi-Fi and respects manual override', () => {
  const on5g = evaluateWifiAutomationState({
    ...DEFAULT_CONFIG,
    wifiAutomation: { ...DEFAULT_CONFIG.wifiAutomation, simulatedNetwork: 'cellular_5g' }
  });
  assert.equal(on5g.isOnHomeWifi, false);
  assert.equal(on5g.isPausedByHomeWifi, false);

  const onHome = evaluateWifiAutomationState({
    ...DEFAULT_CONFIG,
    wifiAutomation: {
      ...DEFAULT_CONFIG.wifiAutomation,
      simulatedNetwork: 'home_wifi',
      autoPauseOnHomeWifi: true,
      overrideForceShieldOnHomeWifi: false
    }
  });
  assert.equal(onHome.isOnHomeWifi, true);
  assert.equal(onHome.isPausedByHomeWifi, true);

  const forcedOnHome = evaluateWifiAutomationState({
    ...DEFAULT_CONFIG,
    wifiAutomation: {
      ...DEFAULT_CONFIG.wifiAutomation,
      simulatedNetwork: 'home_wifi',
      autoPauseOnHomeWifi: true,
      overrideForceShieldOnHomeWifi: true
    }
  });
  assert.equal(forcedOnHome.isOnHomeWifi, true);
  assert.equal(forcedOnHome.isPausedByHomeWifi, false);
});

test('parseFullBackupJson restores valid backup JSON and rejects invalid payloads', () => {
  const payload = JSON.stringify({
    schema: 'nextshield-backup-v1',
    config: {
      ...DEFAULT_CONFIG,
      upstreamDns: 'quad9',
      redirections: [
        { id: 'r1', host: 'homeassistant.local', ip: '192.168.1.25', addedAt: '2026-12-08' }
      ]
    }
  });

  const restored = parseFullBackupJson(payload);
  assert.equal(restored.ok, true);
  if (restored.ok) {
    assert.equal(restored.config.upstreamDns, 'quad9');
    assert.equal(restored.config.redirections.length, 1);
    assert.equal(restored.config.redirections[0].host, 'homeassistant.local');
  }

  const bad = parseFullBackupJson('{not-json');
  assert.equal(bad.ok, false);

  const unrelated = parseFullBackupJson(JSON.stringify({ hello: 'world' }));
  assert.equal(unrelated.ok, false);
});

test('runDnsSecurityAudit scores 100 when DoH and IPv6 protection are enabled and warns when disabled', () => {
  const secure = runDnsSecurityAudit(DEFAULT_CONFIG);
  assert.equal(secure.score, 100);
  assert.equal(secure.ipv6Protected, true);

  const degraded = runDnsSecurityAudit({
    ...DEFAULT_CONFIG,
    protectionEnabled: false,
    colorOs: { ...DEFAULT_CONFIG.colorOs, ipv6DualStack: false }
  });
  assert.ok(degraded.score < 100);
  assert.equal(degraded.ipv6Protected, false);
});
