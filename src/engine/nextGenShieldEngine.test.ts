import assert from 'node:assert/strict';
import test from 'node:test';
import { DEFAULT_CONFIG } from './defaults';
import {
  buildCustomProfileEndpoint,
  cleanTrackingUrl,
  computeWeeklyPrivacyReport,
  evaluateCnameCloakingList,
  runUpstreamLatencyBenchmark
} from './nextGenShieldEngine';
import type { TrafficLogEntry } from './types';

test('runUpstreamLatencyBenchmark ranks providers fastest-first and builds NextDNS/ControlD DoQ endpoints', () => {
  const nextDnsDoq = buildCustomProfileEndpoint('nextdns', 'abc123', 'doq');
  assert.equal(nextDnsDoq, 'quic://abc123.dns.nextdns.io:853');

  const controlDDoh = buildCustomProfileEndpoint('controld', 'myprofile', 'doh');
  assert.equal(controlDDoh, 'https://freedns.controld.com/myprofile');

  const ranked = runUpstreamLatencyBenchmark({
    ...DEFAULT_CONFIG,
    upstreamBenchmark: {
      ...DEFAULT_CONFIG.upstreamBenchmark,
      protocol: 'doq',
      failoverEnabled: true,
      failoverUpstream: 'quad9',
      customProfileProvider: 'nextdns',
      customProfileId: 'abc123'
    }
  });

  assert.equal(ranked.length, 6);
  assert.equal(ranked[0].recommended, true);
  assert.ok(ranked[0].latencyMs <= ranked[1].latencyMs);
  assert.ok(ranked.every((e) => e.endpoint.startsWith('quic://')));
  assert.equal(ranked.find((e) => e.id === 'quad9')?.isFailover, true);
});

test('cleanTrackingUrl removes utm, fbclid, igsh, gclid, and Amazon referral tags while preserving legitimate params', () => {
  const ig = cleanTrackingUrl(
    'https://www.instagram.com/reel/C8x9kLp2/?igsh=MWQ1ZGUx&utm_source=ig_web_copy_link&fbclid=IwAR3abc&keep=1'
  );
  assert.equal(ig.changed, true);
  assert.equal(ig.cleanedUrl, 'https://www.instagram.com/reel/C8x9kLp2/?keep=1');
  assert.deepEqual(ig.removedParams.sort(), ['fbclid', 'igsh', 'utm_source']);

  const amz = cleanTrackingUrl(
    'https://www.amazon.it/dp/B0DN123456/ref=sr_1_1?tag=aff-21&qid=12345&sr=8-1'
  );
  assert.equal(amz.changed, true);
  assert.equal(amz.cleanedUrl, 'https://www.amazon.it/dp/B0DN123456');
  assert.ok(amz.removedParams.includes('path:ref'));
  assert.ok(amz.removedParams.includes('tag'));

  const invalid = cleanTrackingUrl('javascript:alert(1)');
  assert.ok(invalid.error);
});

test('evaluateCnameCloakingList respects cnameCloakingShield toggle and custom whitelist', () => {
  const active = evaluateCnameCloakingList(DEFAULT_CONFIG);
  assert.equal(active.length, 5);
  assert.ok(active.every((c) => c.blocked));

  const disabled = evaluateCnameCloakingList({
    ...DEFAULT_CONFIG,
    linkCleaner: { ...DEFAULT_CONFIG.linkCleaner, cnameCloakingShield: false }
  });
  assert.ok(disabled.every((c) => !c.blocked));

  const withWhitelist = evaluateCnameCloakingList({
    ...DEFAULT_CONFIG,
    whitelist: [
      ...DEFAULT_CONFIG.whitelist,
      { id: 'wl-cname', host: 'metrics.negozio.it', addedAt: '2026-12-09' }
    ]
  });
  assert.equal(
    withWhitelist.find((c) => c.firstPartyHost === 'metrics.negozio.it')?.blocked,
    false
  );
});

test('computeWeeklyPrivacyReport aggregates 7-day company and geographic telemetry metrics accurately', () => {
  const logs: TrafficLogEntry[] = [
    {
      id: 'l1',
      timestamp: '10:00:00',
      domain: 'googleads.g.doubleclick.net',
      packageName: 'com.android.chrome',
      appName: 'Google Chrome',
      protocol: 'DoH',
      verdict: 'blocked',
      reason: 'Hosts',
      resolvedIp: '0.0.0.0',
      latencyMs: 2
    },
    {
      id: 'l2',
      timestamp: '10:00:05',
      domain: 'adx.ads.oppomobile.com',
      packageName: 'com.heytap.market',
      appName: 'App Market',
      protocol: 'DNS-UDP',
      verdict: 'blocked',
      reason: 'ColorOS',
      resolvedIp: '0.0.0.0',
      latencyMs: 2
    }
  ];

  const report = computeWeeklyPrivacyReport(DEFAULT_CONFIG, logs);
  assert.ok(report.totalBlockedWeek > 4500);
  assert.ok(report.saved5gMegabytes > 50);
  assert.ok(report.savedBatteryMinutes > 20);
  assert.equal(report.companies.length, 5);
  assert.equal(report.regions.length, 4);

  const regionSum = report.regions.reduce((acc, r) => acc + r.sharePercent, 0);
  assert.equal(regionSum, 100);

  const ultraReport = computeWeeklyPrivacyReport(
    {
      ...DEFAULT_CONFIG,
      batteryOptimization: { ...DEFAULT_CONFIG.batteryOptimization, ultraSaverEnabled: true }
    },
    logs
  );
  assert.ok(ultraReport.savedBatteryMinutes > report.savedBatteryMinutes);
});
