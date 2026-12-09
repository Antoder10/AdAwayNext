import assert from 'node:assert/strict';
import test from 'node:test';
import { DEFAULT_CONFIG } from './defaults';
import {
  applyPiHoleRemoteMaintenance,
  buildPiHoleV5RemoteEndpoint,
  buildPiHoleV6RemoteEndpoint,
  computeBatteryEfficiencyMetrics,
  getPiHoleRemotePauseRemainingSec,
  pausePiHoleRemote,
  resumePiHoleRemote,
  toggleUltraBatterySaver
} from './remoteAndBatteryEngine';

test('Pi-hole remote endpoint builders generate exact v6 REST and v5 query URLs', () => {
  const v6Pause = buildPiHoleV6RemoteEndpoint('192.168.1.10/admin/', 'pause', 900);
  assert.equal(v6Pause.method, 'POST');
  assert.equal(v6Pause.url, 'http://192.168.1.10/api/dns/blocking');
  assert.deepEqual(v6Pause.body, { blocking: false, timer: 900 });

  const v6Gravity = buildPiHoleV6RemoteEndpoint('http://192.168.1.10', 'gravity');
  assert.equal(v6Gravity.url, 'http://192.168.1.10/api/action/gravity');

  const v6Restart = buildPiHoleV6RemoteEndpoint('http://192.168.1.10', 'restartdns');
  assert.equal(v6Restart.url, 'http://192.168.1.10/api/action/restartdns');

  const v5Pause = buildPiHoleV5RemoteEndpoint('192.168.1.10', 'pause', 300, 'tok123');
  assert.equal(v5Pause.url, 'http://192.168.1.10/admin/api.php?disable=300&auth=tok123');
});

test('Pi-hole remote pause, resume, countdown, and maintenance actions update state deterministically', () => {
  const now = 1_750_000_000_000;
  const paused = pausePiHoleRemote(DEFAULT_CONFIG.piHoleRemote, 15, now);
  assert.equal(paused.blockingEnabled, false);
  assert.equal(paused.pausedDurationMinutes, 15);
  assert.equal(getPiHoleRemotePauseRemainingSec(paused, now + 60_000), 840);

  const resumed = resumePiHoleRemote(paused);
  assert.equal(resumed.blockingEnabled, true);
  assert.equal(getPiHoleRemotePauseRemainingSec(resumed, now), 0);

  const gravity = applyPiHoleRemoteMaintenance(resumed, 'gravity', '15:20');
  assert.equal(gravity.lastGravityUpdate, 'Oggi · 15:20');
  assert.ok(gravity.lastActionMessage?.includes('Gravity'));
});

test('Battery efficiency metrics reflect Ultra-Risparmio mode and Home Wi-Fi auto-pause savings', () => {
  const standard = computeBatteryEfficiencyMetrics(DEFAULT_CONFIG, []);
  assert.equal(standard.cpuIdlePercent, 0.0);
  assert.equal(standard.activeCacheTtlSeconds, 120);
  assert.ok(standard.estimatedDailyDrainPercent > 1.0);

  const ultraSettings = toggleUltraBatterySaver(DEFAULT_CONFIG.batteryOptimization, true);
  assert.equal(ultraSettings.ultraSaverEnabled, true);
  assert.equal(ultraSettings.cacheTtlSeconds, 300);

  const ultra = computeBatteryEfficiencyMetrics(
    { ...DEFAULT_CONFIG, batteryOptimization: ultraSettings },
    []
  );
  assert.ok(
    ultra.estimatedDailyDrainPercent < standard.estimatedDailyDrainPercent,
    'Ultra-Saver should reduce estimated daily battery drain'
  );
  assert.ok(
    ultra.cacheHitRatePercent > standard.cacheHitRatePercent,
    'Ultra-Saver should improve DNS cache hit rate'
  );
  assert.ok(
    ultra.radioWakeupsAvoided > standard.radioWakeupsAvoided,
    'Ultra-Saver should avoid more 5G radio wakeups'
  );

  const homeWifi = computeBatteryEfficiencyMetrics(
    {
      ...DEFAULT_CONFIG,
      wifiAutomation: { ...DEFAULT_CONFIG.wifiAutomation, simulatedNetwork: 'home_wifi' }
    },
    []
  );
  assert.equal(homeWifi.homeWifiSavingsActive, true);
  assert.ok(homeWifi.estimatedDailyDrainPercent < standard.estimatedDailyDrainPercent);
});
