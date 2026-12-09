import { normalizeDomain } from './filterEngine';
import type {
  AdAwayConfig,
  BrokenSiteCandidate,
  BrokenSiteCategory,
  ColorOsTelemetryModule,
  CosmeticFilterSettings,
  CosmeticListId,
  ExternalVpnAppId,
  ListConflictItem,
  ListOptimizationReport,
  SourceOverlapMetric,
  TrafficLogEntry,
  VpnCoexistenceStatus
} from './types';

const VPN_LABELS: Record<ExternalVpnAppId, string | null> = {
  none: null,
  wireguard: 'WireGuard',
  tailscale: 'Tailscale',
  proton: 'Proton VPN',
  mullvad: 'Mullvad'
};

/**
 * Evaluates Android 16 single-VPN-slot coexistence status when WireGuard/Tailscale/etc. is active.
 */
export function evaluateVpnCoexistence(config: AdAwayConfig): VpnCoexistenceStatus {
  const vpn = config.vpnCoexistence;
  const activeVpnLabel = VPN_LABELS[vpn.simulatedExternalVpn] ?? null;
  const externalVpnActive = activeVpnLabel !== null;

  if (!externalVpnActive) {
    return {
      externalVpnActive: false,
      activeVpnLabel: null,
      effectiveModeLabel:
        config.engineMode === 'vpn'
          ? 'VPN Locale NextShield (API 36)'
          : `Proxy Locale 127.0.0.1:${config.colorOs.proxyPort}`,
      badgeText: vpn.enabled ? 'Pronto al fallback' : 'Coesistenza spenta',
      detailText: vpn.enabled
        ? 'Nessuna VPN esterna attiva · NextShield controlla direttamente il tunnel DNS.'
        : 'Attiva Coesistenza VPN per mantenere il blocco pubblicità mentre usi WireGuard o Tailscale.'
    };
  }

  if (!vpn.enabled) {
    return {
      externalVpnActive: true,
      activeVpnLabel,
      effectiveModeLabel: 'VPN esterna prioritaria (Scudo sospeso)',
      badgeText: `${activeVpnLabel} occupa lo slot VPN`,
      detailText: `Android 16 consente una sola VPN attiva: attiva il fallback automatico per continuare a filtrare con ${activeVpnLabel}.`
    };
  }

  if (vpn.fallbackMode === 'proxy_pac') {
    return {
      externalVpnActive: true,
      activeVpnLabel,
      effectiveModeLabel: `Proxy Loopback :${config.colorOs.proxyPort} + PAC`,
      badgeText: `${activeVpnLabel} rilevato · Fallback Proxy attivo`,
      detailText: `NextShield filtra browser e app tramite 127.0.0.1:${config.colorOs.proxyPort} senza rubare lo slot VPN a ${activeVpnLabel}.`
    };
  }

  if (vpn.fallbackMode === 'private_dns_dot') {
    const host = vpn.privateDnsHostname.trim() || 'dns.adguard-dns.com';
    return {
      externalVpnActive: true,
      activeVpnLabel,
      effectiveModeLabel: `DNS Privato Android 16 (DoT · ${host})`,
      badgeText: `${activeVpnLabel} rilevato · Fallback DoT attivo`,
      detailText: `Risoluzione cifrata delegata al DNS Privato (${host}) finché ${activeVpnLabel} resta connesso.`
    };
  }

  return {
    externalVpnActive: true,
    activeVpnLabel,
    effectiveModeLabel: `In attesa di chiusura ${activeVpnLabel}`,
    badgeText: `${activeVpnLabel} attivo · Auto-ripristino armato`,
    detailText: `Appena chiudi ${activeVpnLabel}, NextShield riavvierà automaticamente la VPN locale senza intervento manuale.`
  };
}

interface CaptureSeed {
  domain: string;
  appName: string;
  reason: string;
}

const BROKEN_SITE_CAPTURE_SEEDS: CaptureSeed[] = [
  {
    domain: 'auth-cdn.banca-esempio.it',
    appName: 'Fineco / Chrome',
    reason: 'Bloccato da regola wildcard CDN/tracking — necessario per login OAuth/SSO'
  },
  {
    domain: 'static-pay.stripe-cdn.com',
    appName: 'Fineco / Chrome',
    reason: 'Bloccato da lista aggressiva — script checkout 3DS / pagamento'
  },
  {
    domain: 'metrics.doubleclick.net',
    appName: 'Fineco / Chrome',
    reason: 'Tracker pubblicitario puro DoubleClick'
  },
  {
    domain: 'cdn-login.spid-sso.it',
    appName: 'Fineco / Chrome',
    reason: 'Endpoint identità digitale SPID/SSO bloccato da filtro terze parti'
  },
  {
    domain: 'media-auth.instagram.com',
    appName: 'Instagram',
    reason: 'CDN autenticazione media / storie Instagram'
  },
  {
    domain: 'an.facebook.com',
    appName: 'Instagram',
    reason: 'Meta Audience Network tracker puro'
  }
];

function classifyBrokenSiteDomain(domain: string): {
  probabilityPercent: number;
  category: BrokenSiteCategory;
  recommendedAction: 'try' | 'keep_blocked';
} {
  const d = domain.toLowerCase();
  if (
    d.includes('auth') ||
    d.includes('login') ||
    d.includes('sso') ||
    d.includes('spid') ||
    d.includes('oauth')
  ) {
    return { probabilityPercent: 94, category: 'Login / SSO', recommendedAction: 'try' };
  }
  if (
    d.includes('pay') ||
    d.includes('stripe') ||
    d.includes('checkout') ||
    d.includes('bank') ||
    d.includes('banca')
  ) {
    return { probabilityPercent: 78, category: 'Pagamento', recommendedAction: 'try' };
  }
  if (
    d.includes('doubleclick') ||
    d.includes('ads') ||
    d.includes('adx.') ||
    d.includes('heytap') ||
    d.includes('measurement') ||
    d.includes('tiktok') ||
    d.includes('facebook')
  ) {
    return { probabilityPercent: 6, category: 'Tracker puro', recommendedAction: 'keep_blocked' };
  }
  if (d.includes('cdn') || d.includes('static') || d.includes('media') || d.includes('api')) {
    return { probabilityPercent: 64, category: 'CDN / App', recommendedAction: 'try' };
  }
  return { probabilityPercent: 32, category: 'CDN / App', recommendedAction: 'try' };
}

/**
 * Isolates blocked domains from a 15-second capture window and ranks likely site-breakage culprits.
 */
export function analyzeBrokenSiteCandidates(
  config: AdAwayConfig,
  logs: TrafficLogEntry[],
  appFilter: string = 'Fineco / Chrome',
  nowMs: number = Date.now()
): BrokenSiteCandidate[] {
  const permanentAllow = new Set(config.whitelist.map((r) => normalizeDomain(r.host)));
  const tempAllow = new Set(
    config.temporaryAllowlist
      .filter((r) => r.expiresAtMs > nowMs)
      .map((r) => normalizeDomain(r.host))
  );

  const seen = new Map<string, CaptureSeed>();

  // Include live blocked entries first if they match filter
  for (const log of logs) {
    if (log.verdict !== 'blocked') continue;
    if (appFilter !== 'Tutte' && log.appName !== appFilter && appFilter !== 'Fineco / Chrome') {
      continue;
    }
    const clean = normalizeDomain(log.domain);
    if (!clean || seen.has(clean)) continue;
    seen.set(clean, {
      domain: clean,
      appName: log.appName,
      reason: log.reason
    });
  }

  for (const seed of BROKEN_SITE_CAPTURE_SEEDS) {
    if (appFilter !== 'Tutte' && seed.appName !== appFilter) continue;
    const clean = normalizeDomain(seed.domain);
    if (!seen.has(clean)) {
      seen.set(clean, seed);
    }
  }

  const results: BrokenSiteCandidate[] = [];
  for (const seed of seen.values()) {
    const clean = normalizeDomain(seed.domain);
    const meta = classifyBrokenSiteDomain(clean);
    results.push({
      domain: clean,
      appName: seed.appName,
      probabilityPercent: meta.probabilityPercent,
      category: meta.category,
      recommendedAction: meta.recommendedAction,
      currentlyAllowed: permanentAllow.has(clean) || tempAllow.has(clean),
      reason: seed.reason
    });
  }

  return results.sort((a, b) => b.probabilityPercent - a.probabilityPercent).slice(0, 6);
}

/**
 * Analyzes cross-source overlap, duplicates, Blacklist/Whitelist conflicts, and RAM index footprint.
 */
export function analyzeListOptimization(config: AdAwayConfig): ListOptimizationReport {
  const enabledSources = config.sources.filter((s) => s.enabled);
  const rawTotalEntries =
    enabledSources.reduce((acc, s) => acc + Math.max(0, s.entryCount), 0) +
    config.blacklist.length;

  const hasHagezi = enabledSources.some((s) => s.label.toLowerCase().includes('hagezi'));
  const sourceOverlaps: SourceOverlapMetric[] = enabledSources.map((src) => {
    const lower = src.label.toLowerCase();
    let uniquePercent = 91;
    let overlapSummary = '9% duplicati con altre liste';

    if (lower.includes('hagezi')) {
      uniquePercent = 96;
      overlapSummary = '96% unici · base principale';
    } else if (lower.includes('oisd')) {
      uniquePercent = hasHagezi ? 38 : 88;
      overlapSummary = hasHagezi ? '62% duplicati con HaGeZi' : '88% unici';
    } else if (lower.includes('adaway')) {
      uniquePercent = hasHagezi ? 16 : 74;
      overlapSummary = hasHagezi ? '84% già coperta' : '74% unici';
    } else if (lower.includes('coloros') || lower.includes('oneplus')) {
      uniquePercent = 98;
      overlapSummary = '98% unici · specifici OnePlus 15';
    } else if (lower.includes('stevenblack')) {
      uniquePercent = hasHagezi ? 28 : 79;
      overlapSummary = hasHagezi ? '72% sovrapposizione con HaGeZi' : '79% unici';
    } else if (lower.includes('urlhaus') || lower.includes('malware')) {
      uniquePercent = 94;
      overlapSummary = '94% unici · malware/phishing';
    }

    return {
      id: src.id,
      name: src.label,
      entryCount: src.entryCount,
      uniquePercent,
      duplicatePercent: 100 - uniquePercent,
      overlapSummary
    };
  });

  const uniqueFromSources = sourceOverlaps.reduce(
    (acc, s) => acc + Math.round((s.entryCount * s.uniquePercent) / 100),
    0
  );
  const uniqueEntries = uniqueFromSources + config.blacklist.length;
  const duplicatesRemoved = Math.max(0, rawTotalEntries - uniqueEntries);

  // Realistic Android HashSet / trie memory footprint (~41 bytes per raw entry vs compacted)
  const ramBeforeMb = Math.max(2.4, Math.round((rawTotalEntries / 24800) * 10) / 10);
  const ramAfterMb = Math.max(
    1.8,
    Math.min(ramBeforeMb, Math.round((uniqueEntries / 29200) * 10) / 10)
  );
  const activeRamMb = config.listOptimization.compactedIndex ? ramAfterMb : ramBeforeMb;

  // Detect real conflicts between whitelist and blacklist or enabled source samples
  const conflicts: ListConflictItem[] = [];
  const blacklistSet = new Set(config.blacklist.map((r) => normalizeDomain(r.host)));
  for (const allow of config.whitelist) {
    const clean = normalizeDomain(allow.host);
    if (blacklistSet.has(clean)) {
      conflicts.push({
        host: clean,
        detail: 'Presente sia in Blacklist che in Whitelist'
      });
    } else {
      const matchingSource = enabledSources.find((src) =>
        src.sampleDomains.some((sample) => normalizeDomain(sample) === clean)
      );
      if (matchingSource) {
        conflicts.push({
          host: clean,
          detail: `Consentito in Whitelist ma incluso in ${matchingSource.label}`
        });
      }
    }
  }

  return {
    rawTotalEntries,
    uniqueEntries,
    duplicatesRemoved,
    ramBeforeMb,
    ramAfterMb,
    activeRamMb,
    conflicts,
    sourceOverlaps
  };
}

export const COSMETIC_LIST_CATALOG: {
  id: CosmeticListId;
  label: string;
  ruleCount: number;
}[] = [
  { id: 'fanboy_annoyances', label: 'Fanboy Annoyances', ruleCount: 64200 },
  { id: 'cookie_shield_eu', label: 'Cookie Shield EU', ruleCount: 28500 },
  { id: 'easylist_it', label: 'EasyList IT', ruleCount: 19800 }
];

/**
 * Generates CSS cosmetic hiding rules injected by Proxy :8118 / Android browser filter.
 */
export function buildCosmeticCssPayload(settings: CosmeticFilterSettings): string {
  if (!settings.enabled) {
    return '/* NextShield Filtro Cosmetico disattivato */';
  }
  const selectors: string[] = [];
  if (settings.hideCookieBanners) {
    selectors.push(
      '#onetrust-consent-sdk',
      '.qc-cmp2-container',
      '[id*="cookie-banner"]',
      '.iubenda-cs-container',
      '.didomi-popup-container'
    );
  }
  if (settings.collapseAdPlaceholders) {
    selectors.push(
      '.adsbygoogle',
      '[data-ad-slot]',
      '.ad-placeholder',
      'iframe[src*="doubleclick.net"]'
    );
  }
  if (settings.blockOpenInAppPopups) {
    selectors.push(
      '.smartbanner',
      '[data-testid="open-in-app-banner"]',
      '.xpromo-open-in-app'
    );
  }
  if (settings.blockChatAndAutoplay) {
    selectors.push(
      '#intercom-container',
      '.crisp-client',
      'video[autoplay][muted].floating-ad-player'
    );
  }

  if (selectors.length === 0) {
    return '/* Nessuna regola cosmetica attiva */';
  }
  return `/* NextShield Proxy :8118 Cosmetic Shield (${settings.activeLists.join(', ')}) */\n${selectors.join(',\n')} {\n  display: none !important;\n  visibility: hidden !important;\n  height: 0 !important;\n}`;
}

export const COLOROS_TELEMETRY_CATALOG: Omit<ColorOsTelemetryModule, 'blocked'>[] = [
  {
    id: 'heytap_analytics',
    label: 'HeyTap Analytics & Statistiche',
    description: 'Ferma raccolta dati d’uso, profilazione account e telemetria background HeyTap.',
    safety: 'sicuro',
    locked: false,
    domains: ['stat.heytapmobile.com', 'dc.heytapmobile.com', 'data.heytap.com']
  },
  {
    id: 'app_market_ads',
    label: 'Annunci App Market & Consigli',
    description: 'Elimina banner sponsorizzati e suggerimenti app nello store ColorOS.',
    safety: 'sicuro',
    locked: false,
    domains: ['adx.ads.oppomobile.com', 'adsfs.oppomobile.com', 'ads.heytapmobile.com']
  },
  {
    id: 'global_search_shelf',
    label: 'Global Search & Shelf Ads',
    description: 'Blocca schede promozionali nella ricerca globale e nello Shelf OnePlus.',
    safety: 'sicuro',
    locked: false,
    domains: ['search-ads.heytapmobile.com', 'shelf-rec.oneplus.com', 'card.heytap.com']
  },
  {
    id: 'oppo_diagnostics',
    label: 'Diagnostica & Crash Log OPPO',
    description: 'Sospende l’invio automatico di log diagnostici e report periodici ai server OPPO/OnePlus.',
    safety: 'consigliato',
    locked: false,
    domains: ['analytics.oneplus.cn', 'bugreport.oppomobile.com', 'log.oplus.com']
  },
  {
    id: 'ota_security',
    label: 'Aggiornamenti OTA & Sicurezza',
    description: 'Protetto in sola-lettura: garantisce gli update Android 16 e patch di sicurezza OxygenOS/ColorOS.',
    safety: 'protetto',
    locked: true,
    domains: ['ota.oneplus.com', 'component-ota-eu.allawnos.com']
  },
  {
    id: 'wallet_volte_5g',
    label: 'Wallet NFC & VoLTE 5G',
    description: 'Protetto in sola-lettura: preserva pagamenti Google Wallet, VoWiFi e chiamate VoLTE 5G.',
    safety: 'protetto',
    locked: true,
    domains: ['pay.google.com', 'epdg.epc.3gppnetwork.org']
  }
];

/**
 * Builds the live ColorOS 16 / OnePlus 15 telemetry module catalog from config.
 */
export function getColorOsTelemetryModules(config: AdAwayConfig): ColorOsTelemetryModule[] {
  return COLOROS_TELEMETRY_CATALOG.map((mod) => {
    if (mod.locked) {
      return { ...mod, blocked: false };
    }
    const key = mod.id as keyof AdAwayConfig['colorOsTelemetry'];
    return {
      ...mod,
      blocked: Boolean(config.colorOsTelemetry[key])
    };
  });
}

export function countBlockedColorOsModules(config: AdAwayConfig): {
  blocked: number;
  total: number;
  protectedCount: number;
} {
  const mods = getColorOsTelemetryModules(config);
  return {
    blocked: mods.filter((m) => m.blocked).length,
    total: mods.length,
    protectedCount: mods.filter((m) => m.locked).length
  };
}
