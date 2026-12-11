import assert from 'node:assert/strict';
import test from 'node:test';
import { DEFAULT_CONFIG } from './defaults';
import { evaluateDomain } from './filterEngine';
import {
  analyzeClipboardLink,
  applyFamilyPresetPatch,
  buildPortableFamilyProfile,
  calculatePrivacyGrade,
  computeAppPrivacyXray,
  createSelfHealingSession,
  decryptFamilyProfileAesGcm,
  encryptFamilyProfileAesGcm,
  evaluateAppFirewallPolicy,
  generateQrMatrix,
  isDomainTemporarilyHealed,
  matchEmailSpyPixel
} from './nextLevelShieldEngine';
import type { AdAwayConfig } from './types';

test('01 Self-Healing DNS: unlocks only essential auth/3DS domains for 10m while trackers stay blocked', () => {
  const now = 1_700_000_000_000;
  const session = createSelfHealingSession('heal-fineco', 10, now);
  assert.equal(session.essentialDomain, 'auth-3ds.banca.it');

  const configWithHealing: AdAwayConfig = {
    ...DEFAULT_CONFIG,
    blacklist: [
      { id: 'bl-test-3ds', host: 'auth-3ds.banca.it', addedAt: '2026-01-01' },
      ...DEFAULT_CONFIG.blacklist
    ],
    selfHealing: {
      ...DEFAULT_CONFIG.selfHealing,
      enabled: true,
      activeSession: session
    }
  };

  assert.equal(isDomainTemporarilyHealed('auth-3ds.banca.it', session, now + 60_000), true);
  assert.equal(isDomainTemporarilyHealed('ads.doubleclick.net', session, now + 60_000), false);
  assert.equal(isDomainTemporarilyHealed('auth-3ds.banca.it', session, now + 650_000), false);

  const essentialVerdict = evaluateDomain('auth-3ds.banca.it', configWithHealing, 'com.android.chrome', now + 60_000);
  assert.equal(essentialVerdict.verdict, 'allowed');
  assert.match(essentialVerdict.reason, /Auto-Guarisci/);

  const trackerVerdict = evaluateDomain('ads.doubleclick.net', configWithHealing, 'com.android.chrome', now + 60_000);
  assert.equal(trackerVerdict.verdict, 'blocked');
});

test('03 Email Spy-Pixel Guardian & Clipboard Analyzer block 1x1 pixels and clean+inspect URLs', () => {
  const match = matchEmailSpyPixel('t.mailtrack.io');
  assert.ok(match);
  assert.equal(match.provider, 'Mailtrack');

  const dnsVerdict = evaluateDomain('t.hubspotemail.net', DEFAULT_CONFIG);
  assert.equal(dnsVerdict.verdict, 'blocked');
  assert.match(dnsVerdict.reason, /Pixel Spia 1×1/);

  const cleanResult = analyzeClipboardLink(
    'https://www.amazon.it/dp/B09G3HRMVB?utm_source=newsletter&fbclid=IwAR2999&igsh=abc',
    DEFAULT_CONFIG
  );
  assert.equal(cleanResult.phishingVerdict, 'safe');
  assert.equal(cleanResult.removedParams.length >= 3, true);
  assert.equal(cleanResult.cleanedUrl.includes('utm_source'), false);
  assert.equal(cleanResult.cleanedUrl.includes('fbclid'), false);

  const scamResult = analyzeClipboardLink(
    'https://poste-consegna-pacco.xyz/paga?utm_source=sms',
    DEFAULT_CONFIG
  );
  assert.equal(scamResult.phishingVerdict, 'blocked');
});

test('04 Family QR Crypto: real PBKDF2-SHA256 + AES-256-GCM round-trip, wrong PIN fails, zero secret leakage', async () => {
  const parentsConfig: AdAwayConfig = {
    ...DEFAULT_CONFIG,
    ...applyFamilyPresetPatch(DEFAULT_CONFIG, 'parents_zero_scam')
  };
  assert.equal(parentsConfig.familyQr.simpleModeEnabled, true);
  assert.equal(parentsConfig.antiPhishing.enabled, true);

  const profile = buildPortableFamilyProfile(parentsConfig);
  const encryptedToken = await encryptFamilyProfileAesGcm(profile, '4829');
  assert.equal(encryptedToken.startsWith('NSQR1:'), true);
  assert.equal(encryptedToken.includes('parents_zero_scam'), false);
  assert.equal(encryptedToken.includes('poste.it'), false);

  const decrypted = await decryptFamilyProfileAesGcm(encryptedToken, '4829');
  assert.equal(decrypted.preset, 'parents_zero_scam');
  assert.equal(decrypted.simpleMode, true);
  assert.equal(decrypted.blockEmailPixels, true);

  await assert.rejects(() => decryptFamilyProfileAesGcm(encryptedToken, '0000'));

  const matrix = generateQrMatrix(encryptedToken);
  assert.equal(matrix.length, 29);
  assert.equal(matrix[0].length, 29);
});

test('05 App Privacy X-Ray: assigns A+..F grades and enforces Offline / Solo Wi-Fi firewall in DNS engine', () => {
  assert.equal(calculatePrivacyGrade(0, 0), 'A+');
  assert.equal(calculatePrivacyGrade(94, 68), 'F');

  const report = computeAppPrivacyXray(DEFAULT_CONFIG);
  assert.equal(report.totalNightPingsBlocked, 312);
  assert.equal(report.apps.length >= 4, true);

  const offlineCheck = evaluateAppFirewallPolicy('com.casual.puzzle.ads', DEFAULT_CONFIG);
  assert.equal(offlineCheck.blocked, true);

  const dnsOffline = evaluateDomain('example.com', DEFAULT_CONFIG, 'com.casual.puzzle.ads');
  assert.equal(dnsOffline.verdict, 'blocked');
  assert.match(dnsOffline.reason, /Offline Totale/);

  const wifiOnlyConfig: AdAwayConfig = {
    ...DEFAULT_CONFIG,
    wifiAutomation: {
      ...DEFAULT_CONFIG.wifiAutomation,
      simulatedNetwork: 'cellular_5g'
    },
    appPrivacyXray: {
      ...DEFAULT_CONFIG.appPrivacyXray,
      perAppFirewall: {
        ...DEFAULT_CONFIG.appPrivacyXray.perAppFirewall,
        'com.instagram.android': 'wifi_only'
      }
    }
  };
  const dnsWifiOnlyOn5g = evaluateDomain('example.com', wifiOnlyConfig, 'com.instagram.android');
  assert.equal(dnsWifiOnlyOn5g.verdict, 'blocked');
  assert.match(dnsWifiOnlyOn5g.reason, /Solo Wi-Fi/);

  const publicWifiConfig: AdAwayConfig = {
    ...wifiOnlyConfig,
    wifiAutomation: {
      ...wifiOnlyConfig.wifiAutomation,
      simulatedNetwork: 'public_wifi'
    }
  };
  const dnsWifiOnlyOnWifi = evaluateDomain('example.com', publicWifiConfig, 'com.instagram.android');
  assert.equal(dnsWifiOnlyOnWifi.verdict, 'allowed');
});
