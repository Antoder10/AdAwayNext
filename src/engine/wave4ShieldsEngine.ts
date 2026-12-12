import { normalizeDomain } from './filterEngine';
import type {
  AdAwayConfig,
  CaptivePortalPreset,
  CookieShieldModule,
  CookieShieldModuleId,
  CrossAppBrokerEntry,
  CrossAppBrokerId,
  VideoShieldModule,
  VideoShieldModuleId
} from './types';

// ---------------------------------------------------------------------------
// Proposta 01: Scudo Banner Cookie & Popup Web (CMP Blocker)
// ---------------------------------------------------------------------------

export interface CookieShieldSummary {
  active: boolean;
  bankingSafeMode: boolean;
  totalBannersBlockedToday: number;
  activeModuleCount: number;
  totalModuleCount: number;
  activeCmpDomains: string[];
  modules: CookieShieldModule[];
}

export function evaluateCookieAnnoyanceShield(config: AdAwayConfig): CookieShieldSummary {
  const settings = config.cookieAnnoyanceShield;
  const active = config.protectionEnabled && settings.enabled;
  const activeModules = active ? settings.modules.filter((m) => m.enabled) : [];
  const totalBannersBlockedToday = activeModules.reduce((sum, m) => sum + m.blockedToday, 0);
  const activeCmpDomains = activeModules.flatMap((m) => m.domains);

  return {
    active,
    bankingSafeMode: settings.bankingSafeMode,
    totalBannersBlockedToday,
    activeModuleCount: activeModules.length,
    totalModuleCount: settings.modules.length,
    activeCmpDomains,
    modules: settings.modules
  };
}

export function isHostProtectedByBankingSafeMode(config: AdAwayConfig, host: string): boolean {
  if (!config.cookieAnnoyanceShield.bankingSafeMode) return false;
  const clean = normalizeDomain(host);
  if (!clean) return false;
  return config.cookieAnnoyanceShield.protectedBankingHosts.some((bankHost) => {
    const cleanBank = normalizeDomain(bankHost);
    return clean === cleanBank || clean.endsWith(`.${cleanBank}`);
  });
}

export function toggleCookieShieldModule(
  config: AdAwayConfig,
  moduleId: CookieShieldModuleId
): AdAwayConfig {
  return {
    ...config,
    cookieAnnoyanceShield: {
      ...config.cookieAnnoyanceShield,
      modules: config.cookieAnnoyanceShield.modules.map((m) =>
        m.id === moduleId ? { ...m, enabled: !m.enabled } : m
      )
    }
  };
}

export function simulateCookieBannerBlock(
  config: AdAwayConfig,
  cursor: number
): { config: AdAwayConfig; moduleLabel: string; domain: string } {
  const enabledModules = config.cookieAnnoyanceShield.modules.filter((m) => m.enabled);
  const pool = enabledModules.length > 0 ? enabledModules : config.cookieAnnoyanceShield.modules;
  const target = pool[Math.abs(cursor) % pool.length];
  const domain = target.domains[Math.abs(cursor) % target.domains.length];

  return {
    moduleLabel: target.label,
    domain,
    config: {
      ...config,
      cookieAnnoyanceShield: {
        ...config.cookieAnnoyanceShield,
        enabled: true,
        modules: config.cookieAnnoyanceShield.modules.map((m) =>
          m.id === target.id ? { ...m, enabled: true, blockedToday: m.blockedToday + 1 } : m
        )
      }
    }
  };
}

// ---------------------------------------------------------------------------
// Proposta 02: Scudo Cross-App & Broker Identità Pubblicitaria
// ---------------------------------------------------------------------------

export interface CrossAppBrokerSummary {
  active: boolean;
  isolatedBrokerCount: number;
  totalBrokerCount: number;
  totalConnectedAppLinksSevered: number;
  totalHitsBlockedToday: number;
  allBrokersSevered: boolean;
  brokers: CrossAppBrokerEntry[];
}

export function evaluateCrossAppBrokers(config: AdAwayConfig): CrossAppBrokerSummary {
  const settings = config.crossAppBrokerShield;
  const active = config.protectionEnabled && settings.enabled;
  const blockedBrokers = active ? settings.brokers.filter((b) => b.blocked) : [];
  const totalConnectedAppLinksSevered = blockedBrokers.reduce(
    (sum, b) => sum + b.connectedApps.length,
    0
  );
  const totalHitsBlockedToday = blockedBrokers.reduce((sum, b) => sum + b.hitsToday, 0);

  return {
    active,
    isolatedBrokerCount: blockedBrokers.length,
    totalBrokerCount: settings.brokers.length,
    totalConnectedAppLinksSevered,
    totalHitsBlockedToday,
    allBrokersSevered: active && blockedBrokers.length === settings.brokers.length,
    brokers: settings.brokers
  };
}

export function toggleCrossAppBroker(
  config: AdAwayConfig,
  brokerId: CrossAppBrokerId
): { config: AdAwayConfig; brokerName: string; nowBlocked: boolean } {
  const target = config.crossAppBrokerShield.brokers.find((b) => b.id === brokerId);
  const nowBlocked = target ? !target.blocked : true;

  return {
    brokerName: target?.name ?? brokerId,
    nowBlocked,
    config: {
      ...config,
      crossAppBrokerShield: {
        ...config.crossAppBrokerShield,
        brokers: config.crossAppBrokerShield.brokers.map((b) =>
          b.id === brokerId ? { ...b, blocked: nowBlocked } : b
        )
      }
    }
  };
}

export function severAllCrossAppBrokers(config: AdAwayConfig): AdAwayConfig {
  return {
    ...config,
    crossAppBrokerShield: {
      ...config.crossAppBrokerShield,
      enabled: true,
      brokers: config.crossAppBrokerShield.brokers.map((b) => ({
        ...b,
        blocked: true
      }))
    }
  };
}

// ---------------------------------------------------------------------------
// Proposta 03: Pass Captive Portal 90s (Treni · Hotel · Aeroporti)
// ---------------------------------------------------------------------------

export const CAPTIVE_PORTAL_PRESETS: CaptivePortalPreset[] = [
  {
    id: 'frecciarossa',
    networkName: 'Frecciarossa Wi-Fi',
    portalHost: 'portal.frecciarossa.it',
    category: 'train'
  },
  {
    id: 'italo',
    networkName: 'Italo Live Wi-Fi',
    portalHost: 'wifi.italotreno.it',
    category: 'train'
  },
  {
    id: 'airport',
    networkName: 'Airport Free Wi-Fi',
    portalHost: 'login.airportwifi.eu',
    category: 'airport'
  },
  {
    id: 'hotel',
    networkName: 'Hotel Guest Portal',
    portalHost: 'captive.hotel-wifi.local',
    category: 'hotel'
  }
];

export interface CaptivePortalPassSummary {
  isPassActive: boolean;
  remainingSeconds: number;
  formattedCountdown: string;
  progressPercent: number;
  activeNetworkName: string | null;
  activePortalHost: string | null;
  autoDetectEnabled: boolean;
  defaultDurationSeconds: 60 | 90 | 180;
  blockPublicLanScansAfterLogin: boolean;
  lastCompletedPortal: string | null;
}

export function formatCountdownMMSS(totalSeconds: number): string {
  const clamped = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function evaluateCaptivePortalPass(
  config: AdAwayConfig,
  nowMs: number = Date.now()
): CaptivePortalPassSummary {
  const settings = config.captivePortalPass;
  const pass = settings.activePass;
  const remainingMs = pass ? pass.expiresAtMs - nowMs : 0;
  const isPassActive = Boolean(pass && remainingMs > 0);
  const remainingSeconds = isPassActive ? Math.ceil(remainingMs / 1000) : 0;
  const totalSec = pass?.durationSeconds ?? settings.defaultDurationSeconds;
  const progressPercent = isPassActive
    ? Math.max(0, Math.min(100, Math.round((remainingSeconds / Math.max(1, totalSec)) * 100)))
    : 0;

  return {
    isPassActive,
    remainingSeconds,
    formattedCountdown: formatCountdownMMSS(remainingSeconds),
    progressPercent,
    activeNetworkName: isPassActive && pass ? pass.networkName : null,
    activePortalHost: isPassActive && pass ? pass.portalHost : null,
    autoDetectEnabled: settings.autoDetectEnabled,
    defaultDurationSeconds: settings.defaultDurationSeconds,
    blockPublicLanScansAfterLogin: settings.blockPublicLanScansAfterLogin,
    lastCompletedPortal: settings.lastCompletedPortal
  };
}

export function startCaptivePortalPass(
  config: AdAwayConfig,
  presetId: string,
  nowMs: number = Date.now()
): { config: AdAwayConfig; preset: CaptivePortalPreset } {
  const preset =
    CAPTIVE_PORTAL_PRESETS.find((p) => p.id === presetId) ?? CAPTIVE_PORTAL_PRESETS[0];
  const durationSeconds = config.captivePortalPass.defaultDurationSeconds;

  return {
    preset,
    config: {
      ...config,
      captivePortalPass: {
        ...config.captivePortalPass,
        activePass: {
          presetId: preset.id,
          networkName: preset.networkName,
          portalHost: preset.portalHost,
          category: preset.category,
          startedAtMs: nowMs,
          expiresAtMs: nowMs + durationSeconds * 1000,
          durationSeconds
        }
      }
    }
  };
}

export function endCaptivePortalPass(config: AdAwayConfig): AdAwayConfig {
  const active = config.captivePortalPass.activePass;
  return {
    ...config,
    captivePortalPass: {
      ...config.captivePortalPass,
      activePass: null,
      lastCompletedPortal: active
        ? `${active.networkName} · ${active.portalHost}`
        : config.captivePortalPass.lastCompletedPortal
    }
  };
}

// ---------------------------------------------------------------------------
// Proposta 04: Scudo Video & Pre-Roll Web (Zero Schermo Nero)
// ---------------------------------------------------------------------------

export interface VideoPrerollSummary {
  active: boolean;
  zeroBlackScreenCdnGuard: boolean;
  totalSpotsBlockedToday: number;
  activeModuleCount: number;
  totalModuleCount: number;
  protectedCdnCount: number;
  modules: VideoShieldModule[];
}

export function evaluateVideoPrerollShield(config: AdAwayConfig): VideoPrerollSummary {
  const settings = config.videoPrerollShield;
  const active = config.protectionEnabled && settings.enabled;
  const activeModules = active ? settings.modules.filter((m) => m.enabled) : [];
  const totalSpotsBlockedToday = activeModules.reduce((sum, m) => sum + m.blockedToday, 0);

  return {
    active,
    zeroBlackScreenCdnGuard: settings.zeroBlackScreenCdnGuard,
    totalSpotsBlockedToday,
    activeModuleCount: activeModules.length,
    totalModuleCount: settings.modules.length,
    protectedCdnCount: settings.protectedStreamCdns.length,
    modules: settings.modules
  };
}

export function isProtectedVideoStreamCdn(config: AdAwayConfig, host: string): boolean {
  if (!config.videoPrerollShield.zeroBlackScreenCdnGuard) return false;
  const clean = normalizeDomain(host);
  if (!clean) return false;
  return config.videoPrerollShield.protectedStreamCdns.some((cdn) => {
    const cleanCdn = normalizeDomain(cdn);
    return clean === cleanCdn || clean.endsWith(`.${cleanCdn}`);
  });
}

export function toggleVideoShieldModule(
  config: AdAwayConfig,
  moduleId: VideoShieldModuleId
): AdAwayConfig {
  return {
    ...config,
    videoPrerollShield: {
      ...config.videoPrerollShield,
      modules: config.videoPrerollShield.modules.map((m) =>
        m.id === moduleId ? { ...m, enabled: !m.enabled } : m
      )
    }
  };
}

export function simulateVideoAdBlock(
  config: AdAwayConfig,
  cursor: number
): { config: AdAwayConfig; moduleLabel: string; domain: string } {
  const enabledModules = config.videoPrerollShield.modules.filter((m) => m.enabled);
  const pool = enabledModules.length > 0 ? enabledModules : config.videoPrerollShield.modules;
  const target = pool[Math.abs(cursor) % pool.length];
  const domain = target.domains[Math.abs(cursor) % target.domains.length];

  return {
    moduleLabel: target.label,
    domain,
    config: {
      ...config,
      videoPrerollShield: {
        ...config.videoPrerollShield,
        enabled: true,
        modules: config.videoPrerollShield.modules.map((m) =>
          m.id === target.id ? { ...m, enabled: true, blockedToday: m.blockedToday + 1 } : m
        )
      }
    }
  };
}
