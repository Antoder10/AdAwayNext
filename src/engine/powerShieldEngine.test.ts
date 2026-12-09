import assert from 'node:assert/strict';
import test from 'node:test';
import { DEFAULT_CONFIG } from './defaults';
import {
  analyzeBrokenSiteCandidates,
  analyzeListOptimization,
  buildCosmeticCssPayload,
  countBlockedColorOsModules,
  evaluateVpnCoexistence,
  getColorOsTelemetryModules
} from './powerShieldEngine';

test('evaluateVpnCoexistence switches seamlessly to Proxy :8118 or Private DNS DoT when WireGuard/Tailscale is active', () => {
  const idle = evaluateVpnCoexistence(DEFAULT_CONFIG);
  assert.equal(idle.externalVpnActive, false);
  assert.match(idle.effectiveModeLabel, /VPN Locale NextShield/);

  const withWireGuardProxy = evaluateVpnCoexistence({
    ...DEFAULT_CONFIG,
    vpnCoexistence: {
      ...DEFAULT_CONFIG.vpnCoexistence,
      enabled: true,
      fallbackMode: 'proxy_pac',
      simulatedExternalVpn: 'wireguard'
    }
  });
  assert.equal(withWireGuardProxy.externalVpnActive, true);
  assert.equal(withWireGuardProxy.activeVpnLabel, 'WireGuard');
  assert.match(withWireGuardProxy.effectiveModeLabel, /Proxy Loopback :8118/);

  const withTailscaleDot = evaluateVpnCoexistence({
    ...DEFAULT_CONFIG,
    vpnCoexistence: {
      ...DEFAULT_CONFIG.vpnCoexistence,
      enabled: true,
      fallbackMode: 'private_dns_dot',
      privateDnsHostname: 'dns.adguard-dns.com',
      simulatedExternalVpn: 'tailscale'
    }
  });
  assert.equal(withTailscaleDot.activeVpnLabel, 'Tailscale');
  assert.match(withTailscaleDot.effectiveModeLabel, /DNS Privato Android 16/);
});

test('analyzeBrokenSiteCandidates ranks Login/SSO and Payment domains above pure trackers and reflects temporary allow', () => {
  const now = 1_700_000_000_000;
  const candidates = analyzeBrokenSiteCandidates(DEFAULT_CONFIG, [], 'Fineco / Chrome', now);
  assert.ok(candidates.length >= 3);
  assert.equal(candidates[0].category, 'Login / SSO');
  assert.ok(candidates[0].probabilityPercent >= 90);
  const tracker = candidates.find((c) => c.domain.includes('doubleclick'));
  assert.ok(tracker, 'Tracker candidate should be included');
  assert.equal(tracker.recommendedAction, 'keep_blocked');
  assert.ok(tracker.probabilityPercent < 20);

  const afterTempAllow = analyzeBrokenSiteCandidates(
    {
      ...DEFAULT_CONFIG,
      temporaryAllowlist: [
        {
          id: 't1',
          host: candidates[0].domain,
          durationMinutes: 15,
          createdAtMs: now - 1000,
          expiresAtMs: now + 60_000
        }
      ]
    },
    [],
    'Fineco / Chrome',
    now
  );
  assert.equal(afterTempAllow[0].currentlyAllowed, true);
});

test('analyzeListOptimization calculates duplicates, RAM reduction on compaction, and blacklist/whitelist conflicts', () => {
  const before = analyzeListOptimization({
    ...DEFAULT_CONFIG,
    blacklist: [
      ...DEFAULT_CONFIG.blacklist,
      { id: 'conflict-1', host: 'ota.oneplus.com', note: 'Test conflitto', addedAt: '2026-01-01' }
    ]
  });
  assert.ok(before.duplicatesRemoved > 0);
  assert.ok(before.ramAfterMb <= before.ramBeforeMb);
  assert.equal(before.activeRamMb, before.ramBeforeMb);
  assert.ok(before.conflicts.some((c) => c.host === 'ota.oneplus.com'));

  const compacted = analyzeListOptimization({
    ...DEFAULT_CONFIG,
    listOptimization: {
      ...DEFAULT_CONFIG.listOptimization,
      compactedIndex: true,
      lastCompactedAt: '14:30'
    }
  });
  assert.equal(compacted.activeRamMb, compacted.ramAfterMb);
});

test('buildCosmeticCssPayload and ColorOS telemetry catalog enforce safety locks on OTA and Wallet/VoLTE', () => {
  const cssOn = buildCosmeticCssPayload(DEFAULT_CONFIG.cosmeticFilter);
  assert.ok(cssOn.includes('#onetrust-consent-sdk'));
  assert.ok(cssOn.includes('.adsbygoogle'));
  assert.ok(cssOn.includes('.smartbanner'));
  assert.ok(!cssOn.includes('#intercom-container'));

  const cssOff = buildCosmeticCssPayload({
    ...DEFAULT_CONFIG.cosmeticFilter,
    enabled: false
  });
  assert.match(cssOff, /disattivato/);

  const modules = getColorOsTelemetryModules(DEFAULT_CONFIG);
  assert.equal(modules.length, 6);
  const ota = modules.find((m) => m.id === 'ota_security');
  const wallet = modules.find((m) => m.id === 'wallet_volte_5g');
  assert.equal(ota?.locked, true);
  assert.equal(ota?.blocked, false);
  assert.equal(wallet?.locked, true);
  assert.equal(wallet?.blocked, false);

  const counts = countBlockedColorOsModules(DEFAULT_CONFIG);
  assert.equal(counts.blocked, 4);
  assert.equal(counts.total, 6);
  assert.equal(counts.protectedCount, 2);
});
