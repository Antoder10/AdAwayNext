import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_CONFIG } from './defaults';
import { evaluateDomain } from './filterEngine';
import { parseFullBackupJson } from './statsEngine';
import {
  evaluateAiOemShield,
  evaluateBankingVault,
  inspectAiOemDnsQuery,
  inspectBankingDnsQuery,
  isolateAllBankingApps,
  simulateAiOemTelemetryBlock,
  simulateBankingTrackerBlock,
  toggleAiOemCategory,
  toggleAiOemShieldMaster,
  toggleBankingVaultApp,
  toggleBankingVaultMaster,
  toggleBankingVaultNrdGuard,
  toggleExplicitAiChatsException
} from './wave6ShieldsEngine';

test('Cassaforte App Bancarie: evaluates default 4 isolated banking apps and allows OTP/3DS while blocking third-party SDKs', () => {
  const summary = evaluateBankingVault(DEFAULT_CONFIG);
  assert.equal(summary.active, true);
  assert.equal(summary.isolatedAppCount, 4);
  assert.equal(summary.totalAppCount, 4);
  assert.equal(summary.allAppsIsolated, true);
  assert.equal(summary.totalTrackersBlockedToday, 8);

  // Official banking & 3DS domains stay allowed
  const otpCheck = inspectBankingDnsQuery('3ds.nexi.it', DEFAULT_CONFIG, 'com.latuabancaperandroid');
  assert.equal(otpCheck?.verdict, 'allowed');

  const officialIntesa = inspectBankingDnsQuery(
    'api.intesasanpaolo.com',
    DEFAULT_CONFIG,
    'com.latuabancaperandroid'
  );
  assert.equal(officialIntesa?.verdict, 'allowed');

  // Known third-party analytics SDK is blocked
  const trackerCheck = inspectBankingDnsQuery(
    'analytics-sdk.thirdparty.io',
    DEFAULT_CONFIG,
    'com.paypal.android.p2pmobile'
  );
  assert.equal(trackerCheck?.verdict, 'blocked');

  // Unknown external host inside an isolated banking app is strictly isolated
  const unknownHostInsideBank = inspectBankingDnsQuery(
    'random-ad-collector.biz',
    DEFAULT_CONFIG,
    'com.revolut.revolut'
  );
  assert.equal(unknownHostInsideBank?.verdict, 'blocked');
});

test('Cassaforte App Bancarie: toggle single app, isolate all, NRD toggle, and live simulation update counters', () => {
  const toggled = toggleBankingVaultApp(DEFAULT_CONFIG, 'revolut');
  assert.equal(toggled.appName, 'Revolut');
  assert.equal(toggled.nowIsolated, false);
  assert.equal(evaluateBankingVault(toggled.config).isolatedAppCount, 3);
  assert.equal(evaluateBankingVault(toggled.config).allAppsIsolated, false);

  const reIsolated = isolateAllBankingApps(toggled.config);
  assert.equal(evaluateBankingVault(reIsolated).isolatedAppCount, 4);
  assert.equal(evaluateBankingVault(reIsolated).allAppsIsolated, true);

  const nrdToggled = toggleBankingVaultNrdGuard(reIsolated);
  assert.equal(nrdToggled.bankingVault.blockNrdUnder30Days, false);

  const masterOff = toggleBankingVaultMaster(reIsolated, false);
  assert.equal(evaluateBankingVault(masterOff).active, false);
  assert.equal(
    inspectBankingDnsQuery('analytics-sdk.thirdparty.io', masterOff, 'com.paypal.android.p2pmobile'),
    null
  );

  const sim = simulateBankingTrackerBlock(DEFAULT_CONFIG, 1);
  assert.equal(sim.config.bankingVault.lastBlockedEvent?.domain, sim.event.domain);
  assert.equal(
    evaluateBankingVault(sim.config).totalTrackersBlockedToday,
    evaluateBankingVault(DEFAULT_CONFIG).totalTrackersBlockedToday + 1
  );
});

test('Scudo Telemetria AI & OEM: evaluates 1482 blocked pings (7g), blocks ColorOS/AI telemetry, keeps explicit AI chats allowed', () => {
  const summary = evaluateAiOemShield(DEFAULT_CONFIG);
  assert.equal(summary.active, true);
  assert.equal(summary.totalBlocked7d, 1482);
  assert.equal(summary.activeCategoryCount, 3);
  assert.equal(summary.allowExplicitAiChats, true);

  // Silent OEM & AI telemetry blocked
  const heytap = inspectAiOemDnsQuery('breeno-telemetry.heytap.com', DEFAULT_CONFIG);
  assert.equal(heytap?.verdict, 'blocked');

  const metaAi = inspectAiOemDnsQuery('ai-telemetry.meta.com', DEFAULT_CONFIG);
  assert.equal(metaAi?.verdict, 'blocked');

  const keyboardCloud = inspectAiOemDnsQuery('voice-log.coloros.com', DEFAULT_CONFIG);
  assert.equal(keyboardCloud?.verdict, 'blocked');

  // Explicit AI chats allowed by exception
  const gemini = inspectAiOemDnsQuery('gemini.google.com', DEFAULT_CONFIG);
  assert.equal(gemini?.verdict, 'allowed');

  const chatgpt = inspectAiOemDnsQuery('chatgpt.com', DEFAULT_CONFIG);
  assert.equal(chatgpt?.verdict, 'allowed');
});

test('Scudo Telemetria AI & OEM: toggling category, master switch, explicit chat exception, and simulation work cleanly', () => {
  const catToggled = toggleAiOemCategory(DEFAULT_CONFIG, 'oem_coloros');
  assert.equal(catToggled.nowEnabled, false);
  assert.equal(evaluateAiOemShield(catToggled.config).totalBlocked7d, 840);
  assert.equal(inspectAiOemDnsQuery('breeno-telemetry.heytap.com', catToggled.config), null);

  const chatExceptionOff = toggleExplicitAiChatsException(DEFAULT_CONFIG);
  assert.equal(chatExceptionOff.aiOemShield.allowExplicitAiChats, false);
  assert.equal(inspectAiOemDnsQuery('gemini.google.com', chatExceptionOff), null);

  const masterOff = toggleAiOemShieldMaster(DEFAULT_CONFIG, false);
  assert.equal(evaluateAiOemShield(masterOff).active, false);
  assert.equal(evaluateAiOemShield(masterOff).totalBlocked7d, 0);

  const sim = simulateAiOemTelemetryBlock(DEFAULT_CONFIG, 0);
  assert.equal(evaluateAiOemShield(sim.config).totalBlocked7d, 1483);
});

test('evaluateDomain integrates Wave 6 Banking Vault and AI/OEM Shield end-to-end', () => {
  const bankTracker = evaluateDomain(
    'analytics-sdk.thirdparty.io',
    DEFAULT_CONFIG,
    'com.paypal.android.p2pmobile'
  );
  assert.equal(bankTracker.verdict, 'blocked');
  assert.equal(bankTracker.matchedSource, 'Cassaforte Bancaria');

  const oemTelemetry = evaluateDomain('breeno-telemetry.heytap.com', DEFAULT_CONFIG);
  assert.equal(oemTelemetry.verdict, 'blocked');
  assert.equal(oemTelemetry.matchedSource, 'Scudo AI & OEM');

  const explicitGemini = evaluateDomain('gemini.google.com', DEFAULT_CONFIG);
  assert.equal(explicitGemini.verdict, 'allowed');
});

test('Backup export & import preserves Wave 6 Banking Vault and AI/OEM Shield settings', () => {
  const modified = toggleExplicitAiChatsException(
    toggleBankingVaultApp(DEFAULT_CONFIG, 'fineco').config
  );
  const payload = JSON.stringify({ config: modified });
  const restored = parseFullBackupJson(payload);

  assert.equal(restored.ok, true);
  if (restored.ok) {
    assert.equal(restored.config.aiOemShield.allowExplicitAiChats, false);
    const fineco = restored.config.bankingVault.apps.find((a) => a.id === 'fineco');
    assert.equal(fineco?.isolated, false);
  }
});
