import { matchesHostPattern, normalizeDomain } from './filterEngine';
import type {
  AdAwayConfig,
  AiOemCategoryEntry,
  AiOemCategoryId,
  BankingVaultAppEntry,
  BankingVaultAppId,
  BankingVaultBlockedEvent
} from './types';

// ---------------------------------------------------------------------------
// Wave 6 — Proposta 02: Cassaforte App Bancarie (Isolamento Zero-Terze-Parti)
// ---------------------------------------------------------------------------

export interface BankingVaultSummary {
  active: boolean;
  isolatedAppCount: number;
  totalAppCount: number;
  totalTrackersBlockedToday: number;
  allAppsIsolated: boolean;
  blockNrdUnder30Days: boolean;
  strictSslOfficialOnly: boolean;
  otpSafeDomainCount: number;
  lastBlockedEvent: BankingVaultBlockedEvent | null;
  apps: BankingVaultAppEntry[];
}

export interface BankingDnsDecision {
  verdict: 'allowed' | 'blocked';
  reason: string;
  appName?: string;
}

export function evaluateBankingVault(config: AdAwayConfig): BankingVaultSummary {
  const settings = config.bankingVault;
  const active = config.protectionEnabled && settings.enabled;
  const isolatedApps = active ? settings.apps.filter((a) => a.isolated) : [];
  const totalTrackersBlockedToday = isolatedApps.reduce(
    (sum, a) => sum + a.blockedTrackersToday,
    0
  );

  return {
    active,
    isolatedAppCount: isolatedApps.length,
    totalAppCount: settings.apps.length,
    totalTrackersBlockedToday,
    allAppsIsolated: active && isolatedApps.length === settings.apps.length,
    blockNrdUnder30Days: settings.blockNrdUnder30Days,
    strictSslOfficialOnly: settings.strictSslOfficialOnly,
    otpSafeDomainCount: settings.otpAnd3dsSafeDomains.length,
    lastBlockedEvent: settings.lastBlockedEvent,
    apps: settings.apps
  };
}

export function toggleBankingVaultMaster(config: AdAwayConfig, enabled: boolean): AdAwayConfig {
  return {
    ...config,
    bankingVault: {
      ...config.bankingVault,
      enabled
    }
  };
}

export function toggleBankingVaultApp(
  config: AdAwayConfig,
  appId: BankingVaultAppId
): { config: AdAwayConfig; appName: string; nowIsolated: boolean } {
  const target = config.bankingVault.apps.find((a) => a.id === appId);
  const nowIsolated = target ? !target.isolated : true;

  return {
    appName: target?.appName ?? appId,
    nowIsolated,
    config: {
      ...config,
      bankingVault: {
        ...config.bankingVault,
        apps: config.bankingVault.apps.map((a) =>
          a.id === appId ? { ...a, isolated: nowIsolated } : a
        )
      }
    }
  };
}

export function isolateAllBankingApps(config: AdAwayConfig): AdAwayConfig {
  return {
    ...config,
    bankingVault: {
      ...config.bankingVault,
      enabled: true,
      apps: config.bankingVault.apps.map((a) => ({ ...a, isolated: true }))
    }
  };
}

export function toggleBankingVaultNrdGuard(config: AdAwayConfig): AdAwayConfig {
  return {
    ...config,
    bankingVault: {
      ...config.bankingVault,
      blockNrdUnder30Days: !config.bankingVault.blockNrdUnder30Days
    }
  };
}

export function inspectBankingDnsQuery(
  rawDomain: string,
  config: AdAwayConfig,
  packageName?: string
): BankingDnsDecision | null {
  const settings = config.bankingVault;
  if (!config.protectionEnabled || !settings?.enabled) return null;

  const clean = normalizeDomain(rawDomain);
  if (!clean) return null;

  const isolatedApps = settings.apps.filter((a) => a.isolated);
  if (isolatedApps.length === 0) return null;

  const matchedBankingApp = packageName
    ? isolatedApps.find((a) => a.packageName === packageName)
    : undefined;

  const isOtpOrOfficial =
    settings.otpAnd3dsSafeDomains.some((d) => matchesHostPattern(clean, d)) ||
    isolatedApps.some((app) => app.officialDomains.some((d) => matchesHostPattern(clean, d)));

  if (isOtpOrOfficial) {
    return {
      verdict: 'allowed',
      reason: 'Cassaforte Bancaria · Dominio ufficiale OTP/3DS SSL garantito',
      appName: matchedBankingApp?.appName
    };
  }

  const isKnownBankingThirdPartyTracker = settings.thirdPartyTrackerBlocklist.some((d) =>
    matchesHostPattern(clean, d)
  );
  if (isKnownBankingThirdPartyTracker) {
    return {
      verdict: 'blocked',
      reason: `Cassaforte Bancaria · SDK terze parti bloccato (${clean})`,
      appName: matchedBankingApp?.appName ?? 'Sessione finanziaria'
    };
  }

  if (matchedBankingApp && settings.strictSslOfficialOnly) {
    return {
      verdict: 'blocked',
      reason: `Cassaforte Bancaria (${matchedBankingApp.appName}) · Host esterno non ufficiale isolato`,
      appName: matchedBankingApp.appName
    };
  }

  return null;
}

export function simulateBankingTrackerBlock(
  config: AdAwayConfig,
  cursor: number
): { config: AdAwayConfig; event: BankingVaultBlockedEvent } {
  const isolatedPool = config.bankingVault.apps.filter((a) => a.isolated);
  const pool = isolatedPool.length > 0 ? isolatedPool : config.bankingVault.apps;
  const targetApp = pool[Math.abs(cursor) % pool.length];
  const trackerDomain =
    config.bankingVault.thirdPartyTrackerBlocklist[
      Math.abs(cursor) % config.bankingVault.thirdPartyTrackerBlocklist.length
    ] ?? 'analytics-sdk.thirdparty.io';

  const event: BankingVaultBlockedEvent = {
    domain: trackerDomain,
    appName: targetApp.appName,
    reason: `SDK terze parti neutralizzato durante sessione ${targetApp.appName}`
  };

  return {
    event,
    config: {
      ...config,
      bankingVault: {
        ...config.bankingVault,
        enabled: true,
        lastBlockedEvent: event,
        apps: config.bankingVault.apps.map((a) =>
          a.id === targetApp.id
            ? { ...a, isolated: true, blockedTrackersToday: a.blockedTrackersToday + 1 }
            : a
        )
      }
    }
  };
}

// ---------------------------------------------------------------------------
// Wave 6 — Proposta 03: Scudo Telemetria AI & OEM (ColorOS · Scraper · Tastiera)
// ---------------------------------------------------------------------------

export interface AiOemCategoryShare {
  id: AiOemCategoryId;
  label: string;
  blocked7d: number;
  percent: number;
  enabled: boolean;
}

export interface AiOemShieldSummary {
  active: boolean;
  totalBlocked7d: number;
  activeCategoryCount: number;
  totalCategoryCount: number;
  allowExplicitAiChats: boolean;
  explicitChatDomainCount: number;
  categories: AiOemCategoryEntry[];
  categoryShares: AiOemCategoryShare[];
}

export interface AiOemDnsDecision {
  verdict: 'allowed' | 'blocked';
  reason: string;
  categoryLabel?: string;
}

export function evaluateAiOemShield(config: AdAwayConfig): AiOemShieldSummary {
  const settings = config.aiOemShield;
  const active = config.protectionEnabled && settings.enabled;
  const activeCategories = active ? settings.categories.filter((c) => c.enabled) : [];
  const totalBlocked7d = activeCategories.reduce((sum, c) => sum + c.blocked7d, 0);

  const categoryShares: AiOemCategoryShare[] = settings.categories.map((cat) => {
    const count = active && cat.enabled ? cat.blocked7d : 0;
    const percent =
      totalBlocked7d > 0 ? Math.round((count / totalBlocked7d) * 100) : 0;
    return {
      id: cat.id,
      label: cat.label,
      blocked7d: cat.blocked7d,
      percent,
      enabled: cat.enabled
    };
  });

  return {
    active,
    totalBlocked7d,
    activeCategoryCount: activeCategories.length,
    totalCategoryCount: settings.categories.length,
    allowExplicitAiChats: settings.allowExplicitAiChats,
    explicitChatDomainCount: settings.explicitAiChatDomains.length,
    categories: settings.categories,
    categoryShares
  };
}

export function toggleAiOemShieldMaster(config: AdAwayConfig, enabled: boolean): AdAwayConfig {
  return {
    ...config,
    aiOemShield: {
      ...config.aiOemShield,
      enabled
    }
  };
}

export function toggleAiOemCategory(
  config: AdAwayConfig,
  categoryId: AiOemCategoryId
): { config: AdAwayConfig; categoryLabel: string; nowEnabled: boolean } {
  const target = config.aiOemShield.categories.find((c) => c.id === categoryId);
  const nowEnabled = target ? !target.enabled : true;

  return {
    categoryLabel: target?.label ?? categoryId,
    nowEnabled,
    config: {
      ...config,
      aiOemShield: {
        ...config.aiOemShield,
        categories: config.aiOemShield.categories.map((c) =>
          c.id === categoryId ? { ...c, enabled: nowEnabled } : c
        )
      }
    }
  };
}

export function toggleExplicitAiChatsException(config: AdAwayConfig): AdAwayConfig {
  return {
    ...config,
    aiOemShield: {
      ...config.aiOemShield,
      allowExplicitAiChats: !config.aiOemShield.allowExplicitAiChats
    }
  };
}

export function inspectAiOemDnsQuery(
  rawDomain: string,
  config: AdAwayConfig
): AiOemDnsDecision | null {
  const settings = config.aiOemShield;
  if (!config.protectionEnabled || !settings?.enabled) return null;

  const clean = normalizeDomain(rawDomain);
  if (!clean) return null;

  if (
    settings.allowExplicitAiChats &&
    settings.explicitAiChatDomains.some((d) => matchesHostPattern(clean, d))
  ) {
    return {
      verdict: 'allowed',
      reason: 'Scudo AI & OEM · Chat AI esplicita (Gemini / ChatGPT) consentita'
    };
  }

  for (const cat of settings.categories) {
    if (!cat.enabled) continue;
    const matched = cat.domains.some((d) => matchesHostPattern(clean, d));
    if (matched) {
      return {
        verdict: 'blocked',
        categoryLabel: cat.label,
        reason: `Scudo AI & OEM · ${cat.label} (${clean})`
      };
    }
  }

  return null;
}

export function simulateAiOemTelemetryBlock(
  config: AdAwayConfig,
  cursor: number
): { config: AdAwayConfig; categoryLabel: string; domain: string } {
  const activePool = config.aiOemShield.categories.filter((c) => c.enabled);
  const pool = activePool.length > 0 ? activePool : config.aiOemShield.categories;
  const target = pool[Math.abs(cursor) % pool.length];
  const domain = target.domains[Math.abs(cursor) % target.domains.length];

  return {
    categoryLabel: target.label,
    domain,
    config: {
      ...config,
      aiOemShield: {
        ...config.aiOemShield,
        enabled: true,
        categories: config.aiOemShield.categories.map((c) =>
          c.id === target.id ? { ...c, enabled: true, blocked7d: c.blocked7d + 1 } : c
        )
      }
    }
  };
}
