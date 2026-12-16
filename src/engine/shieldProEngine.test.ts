import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_CONFIG } from './defaults';
import {
  applyQuickPiHoleCompanionDecision,
  evaluatePiHoleCompanionStatus,
  evaluateProDnsPipeline,
  parseAdblockDnsRuleLine,
  parsePiHoleV6QueriesPayload,
  runAntiSevenLiveAudit
} from './shieldProEngine';
import type { AdAwayConfig } from './types';

function cloneConfig(overrides: Partial<AdAwayConfig> = {}): AdAwayConfig {
  return {
    ...DEFAULT_CONFIG,
    ...overrides,
    colorOs: { ...DEFAULT_CONFIG.colorOs, ...(overrides.colorOs ?? {}) },
    wifiAutomation: { ...DEFAULT_CONFIG.wifiAutomation, ...(overrides.wifiAutomation ?? {}) },
    vpnCoexistence: { ...DEFAULT_CONFIG.vpnCoexistence, ...(overrides.vpnCoexistence ?? {}) },
    dnsLeakDiagnostic: { ...DEFAULT_CONFIG.dnsLeakDiagnostic, ...(overrides.dnsLeakDiagnostic ?? {}) },
    piHoleCompanion: { ...DEFAULT_CONFIG.piHoleCompanion, ...(overrides.piHoleCompanion ?? {}) },
    proDnsEngine: { ...DEFAULT_CONFIG.proDnsEngine, ...(overrides.proDnsEngine ?? {}) },
    piHoleRemote: { ...DEFAULT_CONFIG.piHoleRemote, ...(overrides.piHoleRemote ?? {}) },
    piHoleSync: { ...DEFAULT_CONFIG.piHoleSync, ...(overrides.piHoleSync ?? {}) }
  };
}

test('parseAdblockDnsRuleLine parses ||domain^ block rules, @@|| exceptions, hosts, and ignores cosmetic rules', () => {
  assert.deepEqual(parseAdblockDnsRuleLine('||ads.sofascore.com^'), {
    kind: 'block',
    domain: 'ads.sofascore.com'
  });
  assert.deepEqual(parseAdblockDnsRuleLine('@@||api.sofascore.com^'), {
    kind: 'allow',
    domain: 'api.sofascore.com'
  });
  assert.deepEqual(parseAdblockDnsRuleLine('0.0.0.0 doubleclick.net'), {
    kind: 'block',
    domain: 'doubleclick.net'
  });
  assert.deepEqual(parseAdblockDnsRuleLine('example.com##.ad-banner'), {
    kind: 'ignore',
    domain: null
  });
  assert.deepEqual(parseAdblockDnsRuleLine('! Title: Hagezi Multi PRO'), {
    kind: 'ignore',
    domain: null
  });
});

test('evaluatePiHoleCompanionStatus switches cleanly between WireGuard Companion, Home Wi-Fi Companion, and Local 5G Shield', () => {
  const wgConfig = cloneConfig({
    piHoleSync: { ...DEFAULT_CONFIG.piHoleSync, baseUrl: 'http://10.10.3.4' },
    vpnCoexistence: {
      ...DEFAULT_CONFIG.vpnCoexistence,
      enabled: true,
      simulatedExternalVpn: 'wireguard'
    }
  });
  const wgStatus = evaluatePiHoleCompanionStatus(wgConfig);
  assert.equal(wgStatus.mode, 'companion_wireguard');
  assert.equal(wgStatus.activeProtector, 'pihole_wireguard');
  assert.equal(wgStatus.vpnTunnelSuspended, true);
  assert.equal(wgStatus.piHoleTargetHost, '10.10.3.4');

  const homeWifiConfig = cloneConfig({
    piHoleSync: { ...DEFAULT_CONFIG.piHoleSync, baseUrl: 'http://10.10.3.4' },
    wifiAutomation: {
      ...DEFAULT_CONFIG.wifiAutomation,
      autoPauseOnHomeWifi: true,
      simulatedNetwork: 'home_wifi',
      overrideForceShieldOnHomeWifi: false
    },
    vpnCoexistence: { ...DEFAULT_CONFIG.vpnCoexistence, simulatedExternalVpn: 'none' }
  });
  const homeStatus = evaluatePiHoleCompanionStatus(homeWifiConfig);
  assert.equal(homeStatus.mode, 'companion_home_wifi');
  assert.equal(homeStatus.activeProtector, 'pihole_home_wifi');
  assert.equal(homeStatus.vpnTunnelSuspended, true);

  const cellularConfig = cloneConfig({
    protectionEnabled: true,
    wifiAutomation: { ...DEFAULT_CONFIG.wifiAutomation, simulatedNetwork: 'cellular_5g' },
    vpnCoexistence: { ...DEFAULT_CONFIG.vpnCoexistence, simulatedExternalVpn: 'none' }
  });
  const cellStatus = evaluatePiHoleCompanionStatus(cellularConfig);
  assert.equal(cellStatus.mode, 'local_shield');
  assert.equal(cellStatus.activeProtector, 'nextshield_local');
  assert.equal(cellStatus.vpnTunnelSuspended, false);
});

test('parsePiHoleV6QueriesPayload and quick allow/deny decision update companion feed', () => {
  const sampleV6Json = JSON.stringify({
    queries: [
      { id: 1, domain: 'ads.sofascore.com', client: { ip: '10.10.2.3' }, status: 'GRAVITY', time: 1733900000 },
      { id: 2, domain: 'api.sofascore.com', client: { ip: '10.10.2.3' }, status: 'FORWARDED', time: 1733900010 }
    ]
  });
  const parsed = parsePiHoleV6QueriesPayload(sampleV6Json);
  assert.equal(parsed.length, 2);
  assert.equal(parsed[0].blocked, true);
  assert.equal(parsed[0].status, 'GRAVITY');
  assert.equal(parsed[1].blocked, false);

  const updated = applyQuickPiHoleCompanionDecision(parsed, 'ads.sofascore.com', true);
  assert.equal(updated[0].blocked, false);
  assert.equal(updated[0].status, 'ALLOWLIST');
});

test('runAntiSevenLiveAudit detects browser DoH bypass drop and recovers to 100% when sealed', () => {
  const leakyConfig = cloneConfig({
    protectionEnabled: true,
    wifiAutomation: { ...DEFAULT_CONFIG.wifiAutomation, simulatedNetwork: 'cellular_5g' },
    dnsLeakDiagnostic: {
      ...DEFAULT_CONFIG.dnsLeakDiagnostic,
      chromeDohBypassClosed: false,
      braveDohBypassClosed: false
    },
    proDnsEngine: {
      ...DEFAULT_CONFIG.proDnsEngine,
      blockDohCanaries: false,
      fullIpv6Capture: false
    },
    colorOs: {
      ...DEFAULT_CONFIG.colorOs,
      ipv6DualStack: false
    }
  });
  const leakyAudit = runAntiSevenLiveAudit(leakyConfig);
  assert.ok(leakyAudit.liveBlockScorePercent <= 30, `Expected low score when DoH bypass open, got ${leakyAudit.liveBlockScorePercent}`);
  assert.equal(leakyAudit.ipv6LeakRisk, true);
  assert.ok(leakyAudit.remediations.some((r) => r.fixActionId === 'close_browser_doh'));
  assert.ok(leakyAudit.remediations.some((r) => r.fixActionId === 'enable_doh_canary'));

  const sealedConfig = cloneConfig({
    protectionEnabled: true,
    wifiAutomation: { ...DEFAULT_CONFIG.wifiAutomation, simulatedNetwork: 'cellular_5g' },
    dnsLeakDiagnostic: {
      ...DEFAULT_CONFIG.dnsLeakDiagnostic,
      chromeDohBypassClosed: true,
      braveDohBypassClosed: true
    },
    proDnsEngine: {
      ...DEFAULT_CONFIG.proDnsEngine,
      blockDohCanaries: true,
      fullIpv6Capture: true,
      stripHttpsSvcbQuic: true
    },
    colorOs: {
      ...DEFAULT_CONFIG.colorOs,
      ipv6DualStack: true,
      blockQuicHttp3Ads: true
    }
  });
  const sealedAudit = runAntiSevenLiveAudit(sealedConfig);
  assert.equal(sealedAudit.liveBlockScorePercent, 100);
  assert.equal(sealedAudit.activeProtector, 'nextshield_local');
  assert.equal(sealedAudit.remediations.length, 0);
});

test('evaluateProDnsPipeline handles DoH canary NXDOMAIN, multi-hop CNAME cloaking, HTTPS/SVCB QUIC, and Adblock rules', () => {
  const cfg = cloneConfig();

  const canary = evaluateProDnsPipeline('use-application-dns.net', cfg, 'A');
  assert.equal(canary.ruleKind, 'doh_canary');
  assert.equal(canary.verdict, 'blocked');
  assert.match(canary.dnsResponse, /NXDOMAIN/);

  const cname = evaluateProDnsPipeline('metrics.corriere.it', cfg, 'A');
  assert.equal(cname.ruleKind, 'cname_multihop');
  assert.equal(cname.verdict, 'blocked');
  assert.ok((cname.chain?.length ?? 0) >= 3);

  const httpsQuic = evaluateProDnsPipeline('googleads.g.doubleclick.net', cfg, 'HTTPS');
  assert.equal(httpsQuic.ruleKind, 'https_svcb_quic');
  assert.equal(httpsQuic.verdict, 'blocked');
  assert.match(httpsQuic.dnsResponse, /ANCOUNT=0/);

  const adblockBlock = evaluateProDnsPipeline('||ads.sofascore.com^', cfg, 'A');
  assert.equal(adblockBlock.ruleKind, 'adblock_rule');
  assert.equal(adblockBlock.verdict, 'blocked');

  const adblockAllow = evaluateProDnsPipeline('@@||api.sofascore.com^', cfg, 'A');
  assert.equal(adblockAllow.ruleKind, 'adblock_rule');
  assert.equal(adblockAllow.verdict, 'allowed');
});

test('Anti-Bypass DNS/DoH and Mobile Ad SDK Shield respect 1-tap toggles, whitelist, and never break app APIs', async () => {
  const { evaluateDomain } = await import('./filterEngine');

  const enabledCfg = cloneConfig({
    proDnsEngine: {
      ...DEFAULT_CONFIG.proDnsEngine,
      blockAppDnsBypass: true,
      blockMobileAdSdks: true
    }
  });

  // DoH bypass endpoints blocked when ON
  const dohPipe = evaluateProDnsPipeline('dns.google', enabledCfg, 'A');
  assert.equal(dohPipe.ruleKind, 'doh_bypass');
  assert.equal(dohPipe.verdict, 'blocked');
  assert.match(dohPipe.dnsResponse, /NXDOMAIN/);

  const dohEval = evaluateDomain('cloudflare-dns.com', enabledCfg);
  assert.equal(dohEval.verdict, 'blocked');

  // Mobile Ad SDK domains (Sofascore / Tinder ad mediation) blocked when ON
  const sdkPipe = evaluateProDnsPipeline('d.applovin.com', enabledCfg, 'A');
  assert.equal(sdkPipe.ruleKind, 'mobile_ad_sdk');
  assert.equal(sdkPipe.verdict, 'blocked');

  const inmobiEval = evaluateDomain('ads.inmobi.com', enabledCfg);
  assert.equal(inmobiEval.verdict, 'blocked');

  // Core app APIs (Sofascore scores, Tinder auth/chat) remain ALLOWED
  assert.equal(evaluateDomain('api.sofascore.com', enabledCfg).verdict, 'allowed');
  assert.equal(evaluateDomain('api.gotinder.com', enabledCfg).verdict, 'allowed');

  // Turning toggles OFF immediately allows them (zero-risk fallback)
  const disabledCfg = cloneConfig({
    proDnsEngine: {
      ...DEFAULT_CONFIG.proDnsEngine,
      blockAppDnsBypass: false,
      blockMobileAdSdks: false
    }
  });
  assert.equal(evaluateProDnsPipeline('dns.google', disabledCfg, 'A').verdict, 'allowed');
  assert.equal(evaluateDomain('dns.google', disabledCfg).verdict, 'allowed');
  assert.equal(evaluateProDnsPipeline('d.applovin.com', disabledCfg, 'A').verdict, 'allowed');
  assert.equal(evaluateDomain('ads.inmobi.com', disabledCfg).verdict, 'allowed');

  // Explicit whitelist overrides Mobile Ad SDK shield even when ON
  const whitelistedCfg = cloneConfig({
    proDnsEngine: {
      ...DEFAULT_CONFIG.proDnsEngine,
      blockMobileAdSdks: true
    },
    whitelist: [
      {
        id: 'wl-sdk-test',
        host: 'd.applovin.com',
        addedAt: '2026-01-01T00:00:00Z',
        note: 'Test override'
      }
    ]
  });
  assert.equal(evaluateDomain('d.applovin.com', whitelistedCfg).verdict, 'allowed');
});

