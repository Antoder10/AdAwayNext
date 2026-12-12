import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_CONFIG } from './defaults';
import {
  evaluateCnameRadarEntries,
  simulateCnameCloakingProbe,
  toggleCnameRadarException
} from './cnameRadarEngine';

test('Radar CNAME Cloaking evaluates multi-hop hidden tracker chains and sums blocked hits today', () => {
  const summary = evaluateCnameRadarEntries(DEFAULT_CONFIG);
  assert.equal(summary.active, true);
  assert.equal(summary.totalBlockedToday, 18);
  assert.equal(summary.activeBlockedChains, 4);
  assert.equal(summary.allowedExceptions, 0);
  const corriere = summary.entries.find((e) => e.firstPartyHost === 'metrics.corriere.it');
  assert.ok(corriere);
  assert.equal(corriere.hiddenTracker, 'adobe.omtrdc.net');
  assert.equal(corriere.hops, 2);
  assert.equal(corriere.verdict, 'blocked');
});

test('Radar CNAME Cloaking 1-tap Consenti/Riblocca toggles whitelist exception cleanly', () => {
  const { config: allowedCfg, nowAllowed } = toggleCnameRadarException(
    DEFAULT_CONFIG,
    'metrics.corriere.it',
    '2026-12-12'
  );
  assert.equal(nowAllowed, true);
  const afterAllow = evaluateCnameRadarEntries(allowedCfg);
  assert.equal(afterAllow.activeBlockedChains, 3);
  assert.equal(afterAllow.allowedExceptions, 1);
  assert.equal(afterAllow.totalBlockedToday, 11);

  const { config: reblockedCfg, nowAllowed: stillAllowed } = toggleCnameRadarException(
    allowedCfg,
    'metrics.corriere.it',
    '2026-12-12'
  );
  assert.equal(stillAllowed, false);
  const afterReblock = evaluateCnameRadarEntries(reblockedCfg);
  assert.equal(afterReblock.activeBlockedChains, 4);
  assert.equal(afterReblock.totalBlockedToday, 18);
});

test('Radar CNAME Cloaking simulates new multi-hop detections and respects disabled radar state', () => {
  const { config: withProbe, detected } = simulateCnameCloakingProbe(DEFAULT_CONFIG, 0, '14:40');
  assert.equal(detected.firstPartyHost, 'stat.repubblica.it');
  assert.equal(detected.hiddenTracker, 'webtrekk.net');
  const summaryWithProbe = evaluateCnameRadarEntries(withProbe);
  assert.equal(summaryWithProbe.totalBlockedToday, 21);

  const disabledSummary = evaluateCnameRadarEntries({
    ...withProbe,
    cnameRadar: { ...withProbe.cnameRadar, enabled: false }
  });
  assert.equal(disabledSummary.active, false);
  assert.equal(disabledSummary.totalBlockedToday, 0);
});
