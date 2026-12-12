import assert from 'node:assert/strict';
import test from 'node:test';
import { DEFAULT_CONFIG } from './defaults';
import {
  endCaptivePortalPass,
  evaluateCaptivePortalPass,
  evaluateCookieAnnoyanceShield,
  evaluateCrossAppBrokers,
  evaluateVideoPrerollShield,
  isHostProtectedByBankingSafeMode,
  isProtectedVideoStreamCdn,
  severAllCrossAppBrokers,
  simulateCookieBannerBlock,
  simulateVideoAdBlock,
  startCaptivePortalPass,
  toggleCookieShieldModule,
  toggleCrossAppBroker,
  toggleVideoShieldModule
} from './wave4ShieldsEngine';

test('Wave 4 Proposta 01: Cookie & Popup Shield totals active CMP modules and protects banking domains', () => {
  const initial = evaluateCookieAnnoyanceShield(DEFAULT_CONFIG);
  assert.equal(initial.active, true);
  assert.equal(initial.activeModuleCount, 3);
  assert.equal(initial.totalBannersBlockedToday, 58); // 28 + 19 + 11 (chat widgets disabled by default)
  assert.equal(isHostProtectedByBankingSafeMode(DEFAULT_CONFIG, 'home.intesasanpaolo.com'), true);
  assert.equal(isHostProtectedByBankingSafeMode(DEFAULT_CONFIG, 'ads.example.com'), false);

  const withChatEnabled = toggleCookieShieldModule(DEFAULT_CONFIG, 'support_chat_widgets');
  const afterToggle = evaluateCookieAnnoyanceShield(withChatEnabled);
  assert.equal(afterToggle.activeModuleCount, 4);
  assert.equal(afterToggle.totalBannersBlockedToday, 63);

  const simulated = simulateCookieBannerBlock(withChatEnabled, 0);
  assert.equal(evaluateCookieAnnoyanceShield(simulated.config).totalBannersBlockedToday, 64);
});

test('Wave 4 Proposta 02: Cross-App Broker Shield tracks isolated brokers and severs all in 1 tap', () => {
  const initial = evaluateCrossAppBrokers(DEFAULT_CONFIG);
  assert.equal(initial.active, true);
  assert.equal(initial.isolatedBrokerCount, 4);
  assert.equal(initial.allBrokersSevered, true);
  assert.equal(initial.totalConnectedAppLinksSevered, 18); // 6 + 5 + 4 + 3

  const toggled = toggleCrossAppBroker(DEFAULT_CONFIG, 'appsflyer');
  assert.equal(toggled.nowBlocked, false);
  const afterUnblock = evaluateCrossAppBrokers(toggled.config);
  assert.equal(afterUnblock.isolatedBrokerCount, 3);
  assert.equal(afterUnblock.allBrokersSevered, false);

  const severed = severAllCrossAppBrokers(toggled.config);
  const afterSever = evaluateCrossAppBrokers(severed);
  assert.equal(afterSever.isolatedBrokerCount, 4);
  assert.equal(afterSever.allBrokersSevered, true);
});

test('Wave 4 Proposta 03: Captive Portal 90s Pass starts countdown, expires automatically, and re-arms shield', () => {
  const baseNow = 1_700_000_000_000;
  const idle = evaluateCaptivePortalPass(DEFAULT_CONFIG, baseNow);
  assert.equal(idle.isPassActive, false);
  assert.equal(idle.formattedCountdown, '00:00');

  const started = startCaptivePortalPass(DEFAULT_CONFIG, 'frecciarossa', baseNow);
  assert.equal(started.preset.portalHost, 'portal.frecciarossa.it');

  const midPass = evaluateCaptivePortalPass(started.config, baseNow + 30_000);
  assert.equal(midPass.isPassActive, true);
  assert.equal(midPass.remainingSeconds, 60);
  assert.equal(midPass.formattedCountdown, '01:00');
  assert.equal(midPass.activeNetworkName, 'Frecciarossa Wi-Fi');

  const expiredPass = evaluateCaptivePortalPass(started.config, baseNow + 95_000);
  assert.equal(expiredPass.isPassActive, false);
  assert.equal(expiredPass.remainingSeconds, 0);

  const endedConfig = endCaptivePortalPass(started.config);
  assert.equal(endedConfig.captivePortalPass.activePass, null);
  assert.equal(
    endedConfig.captivePortalPass.lastCompletedPortal,
    'Frecciarossa Wi-Fi · portal.frecciarossa.it'
  );
});

test('Wave 4 Proposta 04: Video & Pre-Roll Shield blocks outstream/VAST and preserves media CDNs for zero black screen', () => {
  const initial = evaluateVideoPrerollShield(DEFAULT_CONFIG);
  assert.equal(initial.active, true);
  assert.equal(initial.zeroBlackScreenCdnGuard, true);
  assert.equal(initial.totalSpotsBlockedToday, 37); // 14 + 9 + 8 + 6
  assert.equal(isProtectedVideoStreamCdn(DEFAULT_CONFIG, 'live-hls.akamaized.net'), true);
  assert.equal(isProtectedVideoStreamCdn(DEFAULT_CONFIG, 'a.teads.tv'), false);

  const toggled = toggleVideoShieldModule(DEFAULT_CONFIG, 'teads_outstream');
  assert.equal(evaluateVideoPrerollShield(toggled).totalSpotsBlockedToday, 23);

  const simulated = simulateVideoAdBlock(DEFAULT_CONFIG, 0);
  assert.equal(evaluateVideoPrerollShield(simulated.config).totalSpotsBlockedToday, 38);
});
