import assert from 'node:assert/strict';
import test from 'node:test';
import { DEFAULT_CONFIG } from './defaults';
import {
  addSimulatedSentinelApp,
  blockAllSentinelSdks,
  evaluateObservedApps,
  evaluateTrackerBursts,
  markSentinelAppTrusted,
  runDnsLeakDiagnostic
} from './sentinelLeakBurstEngine';

test('NewAppSentinel blocks all SDK tracker domains and updates app state to shielded', () => {
  const initialApps = evaluateObservedApps(DEFAULT_CONFIG);
  const temu = initialApps.find((a) => a.id === 'sent-temu');
  assert.ok(temu);
  assert.equal(temu.status, 'observing');
  assert.ok(temu.trackerDomains.length >= 4);

  const next = blockAllSentinelSdks(DEFAULT_CONFIG, 'sent-temu');
  const nextApps = evaluateObservedApps(next);
  const updatedTemu = nextApps.find((a) => a.id === 'sent-temu');
  assert.equal(updatedTemu?.status, 'shielded');
  assert.ok(next.blacklist.some((r) => r.host === 'graph.facebook.com'));
  assert.ok(next.blacklist.some((r) => r.host === 'adjust.com'));
});

test('NewAppSentinel supports trusting an app and simulating a newly installed app', () => {
  const trusted = markSentinelAppTrusted(DEFAULT_CONFIG, 'sent-capcut');
  const capcut = evaluateObservedApps(trusted).find((a) => a.id === 'sent-capcut');
  assert.equal(capcut?.status, 'trusted');

  const withSim = addSimulatedSentinelApp(trusted, 0);
  assert.equal(withSim.newAppSentinel.observedApps.length, DEFAULT_CONFIG.newAppSentinel.observedApps.length + 1);
  assert.equal(withSim.newAppSentinel.observedApps[0].appName, 'SHEIN Moda');
});

test('DnsLeakDiagnostic detects Chrome DoH bypass by default and reaches 0 leaks once closed', () => {
  const reportBefore = runDnsLeakDiagnostic(DEFAULT_CONFIG);
  assert.equal(reportBefore.leakCount, 0);
  assert.equal(reportBefore.warningCount, 1);
  assert.equal(reportBefore.integrityPercent, 75);

  const sealed = {
    ...DEFAULT_CONFIG,
    dnsLeakDiagnostic: {
      ...DEFAULT_CONFIG.dnsLeakDiagnostic,
      chromeDohBypassClosed: true,
      braveDohBypassClosed: true,
      blockWebRtcCarrierDns: true
    }
  };
  const reportAfter = runDnsLeakDiagnostic(sealed);
  assert.equal(reportAfter.leakCount, 0);
  assert.equal(reportAfter.warningCount, 0);
  assert.equal(reportAfter.integrityPercent, 100);
  assert.equal(reportAfter.headline, '0 Leak Rilevati');

  const ipv6Off = runDnsLeakDiagnostic({
    ...sealed,
    colorOs: { ...sealed.colorOs, ipv6DualStack: false }
  });
  assert.equal(ipv6Off.leakCount, 1);
  assert.ok(ipv6Off.checks.some((c) => c.id === 'ipv6' && c.status === 'leak'));
});

test('TrackerBurstDetector flags retry loops above threshold and calms them when mitigated or paused', () => {
  const active = evaluateTrackerBursts(DEFAULT_CONFIG);
  assert.equal(active.activeBurstCount, 3);
  assert.equal(active.peakRetriesPerMin, 184);

  const highThreshold = evaluateTrackerBursts({
    ...DEFAULT_CONFIG,
    trackerBurstAlert: {
      ...DEFAULT_CONFIG.trackerBurstAlert,
      retryThresholdPerMin: 90
    }
  });
  assert.equal(highThreshold.activeBurstCount, 2);

  const mitigated = evaluateTrackerBursts({
    ...DEFAULT_CONFIG,
    trackerBurstAlert: {
      ...DEFAULT_CONFIG.trackerBurstAlert,
      mitigatedAppPackages: ['com.instagram.android', 'com.heytap.market', 'com.einnovation.temu']
    }
  });
  assert.equal(mitigated.activeBurstCount, 0);
  assert.ok(mitigated.peakRetriesPerMin < 20);
  assert.ok(mitigated.estimatedBatterySavedMinutesDay > active.estimatedBatterySavedMinutesDay);
});
