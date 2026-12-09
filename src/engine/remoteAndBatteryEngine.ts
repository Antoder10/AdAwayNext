import { normalizePiHoleBaseUrl } from './piholeSync';
import type {
  AdAwayConfig,
  BatteryEfficiencyMetrics,
  BatteryOptimizationSettings,
  HourlyDohReuseBucket,
  PiHoleRemoteMaintenanceAction,
  PiHoleRemotePauseMinutes,
  PiHoleRemoteState,
  TrafficLogEntry
} from './types';

export interface PiHoleRemoteEndpointSpec {
  method: 'GET' | 'POST';
  url: string;
  body?: Record<string, unknown>;
}

function normalizeRemoteRootUrl(rawBaseUrl: string): string {
  const normalized = normalizePiHoleBaseUrl(rawBaseUrl);
  if (!normalized) return 'http://192.168.1.10';
  return normalized.replace(/\/(admin|api)$/i, '').replace(/\/+$/, '');
}

/**
 * Builds native Pi-hole v6 REST API endpoints for remote pause/resume, stats, Gravity, and FTL restart.
 */
export function buildPiHoleV6RemoteEndpoint(
  rawBaseUrl: string,
  action: 'summary' | 'pause' | 'resume' | PiHoleRemoteMaintenanceAction,
  timerSeconds?: number
): PiHoleRemoteEndpointSpec {
  const base = normalizeRemoteRootUrl(rawBaseUrl);
  switch (action) {
    case 'summary':
      return { method: 'GET', url: `${base}/api/stats/summary` };
    case 'pause':
      return {
        method: 'POST',
        url: `${base}/api/dns/blocking`,
        body: { blocking: false, timer: Math.max(60, timerSeconds ?? 900) }
      };
    case 'resume':
      return {
        method: 'POST',
        url: `${base}/api/dns/blocking`,
        body: { blocking: true, timer: null }
      };
    case 'gravity':
      return { method: 'POST', url: `${base}/api/action/gravity` };
    case 'restartdns':
      return { method: 'POST', url: `${base}/api/action/restartdns` };
  }
}

/**
 * Builds legacy Pi-hole v5 API endpoints for remote pause/resume and summary queries.
 */
export function buildPiHoleV5RemoteEndpoint(
  rawBaseUrl: string,
  action: 'summary' | 'pause' | 'resume',
  timerSeconds?: number,
  apiToken?: string
): PiHoleRemoteEndpointSpec {
  const base = normalizeRemoteRootUrl(rawBaseUrl);
  const auth = apiToken?.trim() ? `&auth=${encodeURIComponent(apiToken.trim())}` : '';
  if (action === 'summary') {
    return { method: 'GET', url: `${base}/admin/api.php?summaryRaw${auth}` };
  }
  if (action === 'pause') {
    const sec = Math.max(60, timerSeconds ?? 900);
    return { method: 'GET', url: `${base}/admin/api.php?disable=${sec}${auth}` };
  }
  return { method: 'GET', url: `${base}/admin/api.php?enable${auth}` };
}

export function pausePiHoleRemote(
  state: PiHoleRemoteState,
  minutes: PiHoleRemotePauseMinutes,
  nowMs: number = Date.now()
): PiHoleRemoteState {
  const label = minutes === 60 ? '1h' : `${minutes}m`;
  return {
    ...state,
    online: true,
    blockingEnabled: false,
    pausedDurationMinutes: minutes,
    pausedUntilMs: nowMs + minutes * 60_000,
    lastActionMessage: `Pi-hole domestico in pausa per ${label} su tutta la rete LAN.`
  };
}

export function resumePiHoleRemote(state: PiHoleRemoteState): PiHoleRemoteState {
  return {
    ...state,
    online: true,
    blockingEnabled: true,
    pausedDurationMinutes: null,
    pausedUntilMs: null,
    lastActionMessage: 'Protezione DNS Pi-hole riattivata per tutti i client LAN.'
  };
}

export function applyPiHoleRemoteMaintenance(
  state: PiHoleRemoteState,
  action: PiHoleRemoteMaintenanceAction,
  nowLabel: string = new Date().toTimeString().slice(0, 5)
): PiHoleRemoteState {
  if (action === 'gravity') {
    return {
      ...state,
      online: true,
      lastGravityUpdate: `Oggi · ${nowLabel}`,
      lastActionMessage: `Gravity aggiornato alle ${nowLabel} · liste Pi-hole ricompilate.`
    };
  }
  return {
    ...state,
    online: true,
    lastActionMessage: `Servizio FTL DNS riavviato alle ${nowLabel} · cache server ripulita.`
  };
}

export function getPiHoleRemotePauseRemainingSec(
  state: PiHoleRemoteState,
  nowMs: number = Date.now()
): number {
  if (state.blockingEnabled || !state.pausedUntilMs) return 0;
  return Math.max(0, Math.ceil((state.pausedUntilMs - nowMs) / 1000));
}

export function toggleUltraBatterySaver(
  current: BatteryOptimizationSettings,
  enable: boolean
): BatteryOptimizationSettings {
  return {
    ...current,
    ultraSaverEnabled: enable,
    cacheTtlSeconds: enable ? 300 : 120,
    pauseLogsOnScreenOff: enable ? true : current.pauseLogsOnScreenOff
  };
}

const BASE_DOH_REUSE_BUCKETS: HourlyDohReuseBucket[] = [
  { label: '00', reused: 18, fresh: 4 },
  { label: '02', reused: 14, fresh: 3 },
  { label: '04', reused: 12, fresh: 2 },
  { label: '06', reused: 32, fresh: 6 },
  { label: '08', reused: 78, fresh: 11 },
  { label: '10', reused: 108, fresh: 14 },
  { label: '12', reused: 126, fresh: 16 },
  { label: '14', reused: 154, fresh: 18 },
  { label: '16', reused: 114, fresh: 15 },
  { label: '18', reused: 132, fresh: 16 },
  { label: '20', reused: 148, fresh: 17 },
  { label: '22', reused: 88, fresh: 11 }
];

/**
 * Computes realistic battery and radio efficiency metrics for NextShield on OnePlus 15 / Android 16.
 */
export function computeBatteryEfficiencyMetrics(
  config: AdAwayConfig,
  logs: TrafficLogEntry[]
): BatteryEfficiencyMetrics {
  const ultra = config.batteryOptimization.ultraSaverEnabled;
  const http2 = config.batteryOptimization.http2ConnectionPool;
  const homeWifiSavingsActive =
    config.wifiAutomation.autoPauseOnHomeWifi &&
    config.wifiAutomation.simulatedNetwork === 'home_wifi' &&
    !config.wifiAutomation.overrideForceShieldOnHomeWifi;

  const activeCacheTtlSeconds = ultra
    ? Math.max(300, config.batteryOptimization.cacheTtlSeconds)
    : config.batteryOptimization.cacheTtlSeconds;

  const enabledDomains = config.sources
    .filter((s) => s.enabled)
    .reduce((acc, s) => acc + s.entryCount, 0);
  // CompactDomainSet: 8 bytes per 64-bit FNV-1a hash + small base Compose/VPN overhead
  const ramFootprintMb = Math.max(12, Math.round(11 + (enabledDomains * 8) / (1024 * 1024)));

  const blockedLogBonus = logs.filter((l) => l.verdict === 'blocked').length;
  const cacheHitRatePercent = !config.protectionEnabled
    ? 0
    : Math.min(95, (ultra ? 85 : 74) + (activeCacheTtlSeconds >= 300 ? 3 : 0) + Math.min(3, Math.floor(blockedLogBonus / 4)));

  const radioWakeupsAvoided = !config.protectionEnabled
    ? 0
    : Math.round((ultra ? 1640 : 1240) + blockedLogBonus * 12 + (http2 ? 140 : 0));

  let estimatedDailyDrainPercent = 1.3;
  if (!config.protectionEnabled) {
    estimatedDailyDrainPercent = 0.1;
  } else if (homeWifiSavingsActive) {
    estimatedDailyDrainPercent = ultra ? 0.3 : 0.5;
  } else {
    estimatedDailyDrainPercent = ultra ? 0.8 : 1.3;
    if (!http2) estimatedDailyDrainPercent = Number((estimatedDailyDrainPercent + 0.3).toFixed(1));
    if (config.engineMode === 'proxy') estimatedDailyDrainPercent = Number((estimatedDailyDrainPercent + 0.2).toFixed(1));
  }

  const hourlyDohReuse = BASE_DOH_REUSE_BUCKETS.map((b) => {
    const reused = ultra ? Math.round(b.reused * 1.15) : b.reused;
    const fresh = http2 ? (ultra ? Math.max(1, Math.round(b.fresh * 0.65)) : b.fresh) : b.fresh * 2;
    return { label: b.label, reused, fresh };
  });

  const totalReused = hourlyDohReuse.reduce((s, b) => s + b.reused, 0);
  const totalFresh = hourlyDohReuse.reduce((s, b) => s + b.fresh, 0);
  const dohReusedPercent =
    totalReused + totalFresh === 0
      ? 0
      : Math.round((totalReused / (totalReused + totalFresh)) * 100);

  return {
    estimatedDailyDrainPercent,
    cacheHitRatePercent,
    radioWakeupsAvoided,
    cpuIdlePercent: 0.0,
    dohReusedPercent,
    ramFootprintMb,
    activeCacheTtlSeconds,
    homeWifiSavingsActive,
    hourlyDohReuse
  };
}
