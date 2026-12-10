import { UPSTREAM_DNS_PROVIDERS } from './defaults';
import { normalizeDomain } from './filterEngine';
import type {
  AdAwayConfig,
  CnameCloakingDetection,
  CompanyTrackerBreakdown,
  CustomDnsProfileProvider,
  GeoTelemetryRegion,
  LinkCleanResult,
  TrafficLogEntry,
  UpstreamBenchmarkEntry,
  UpstreamDnsId,
  UpstreamProtocol,
  WeeklyPrivacyReport
} from './types';

const PROTOCOL_ENDPOINTS: Record<
  UpstreamDnsId,
  Record<UpstreamProtocol, string>
> = {
  cloudflare: {
    doq: 'quic://security.cloudflare-dns.com:853',
    doh: 'https://security.cloudflare-dns.com/dns-query',
    dot: 'tls://security.cloudflare-dns.com:853'
  },
  quad9: {
    doq: 'quic://dns.quad9.net:853',
    doh: 'https://dns.quad9.net/dns-query',
    dot: 'tls://dns.quad9.net:853'
  },
  mullvad: {
    doq: 'quic://base.dns.mullvad.net:853',
    doh: 'https://base.dns.mullvad.net/dns-query',
    dot: 'tls://base.dns.mullvad.net:853'
  },
  adguard: {
    doq: 'quic://dns.adguard-dns.com:853',
    doh: 'https://dns.adguard-dns.com/dns-query',
    dot: 'tls://dns.adguard-dns.com:853'
  },
  google: {
    doq: 'quic://dns.google:853',
    doh: 'https://dns.google/dns-query',
    dot: 'tls://dns.google:853'
  }
};

const BASE_LATENCY_MS: Record<UpstreamDnsId, number> = {
  cloudflare: 8,
  google: 10,
  quad9: 12,
  adguard: 14,
  mullvad: 16
};

const PROTOCOL_OVERHEAD_MS: Record<UpstreamProtocol, number> = {
  doq: 0,
  dot: 3,
  doh: 4
};

/**
 * Builds an upstream DoQ/DoH/DoT endpoint for NextDNS or ControlD custom profile IDs.
 */
export function buildCustomProfileEndpoint(
  provider: CustomDnsProfileProvider,
  rawProfileId: string,
  protocol: UpstreamProtocol
): string | null {
  const cleanId = rawProfileId.trim().replace(/[^a-zA-Z0-9_-]/g, '');
  if (provider === 'none' || cleanId.length < 3) return null;

  if (provider === 'nextdns') {
    if (protocol === 'doq') return `quic://${cleanId}.dns.nextdns.io:853`;
    if (protocol === 'dot') return `tls://${cleanId}.dns.nextdns.io:853`;
    return `https://dns.nextdns.io/${cleanId}`;
  }

  // ControlD
  if (protocol === 'doq') return `quic://${cleanId}.dns.controld.com:853`;
  if (protocol === 'dot') return `tls://${cleanId}.dns.controld.com:853`;
  return `https://freedns.controld.com/${cleanId}`;
}

export function getUpstreamEndpointForProtocol(
  providerId: UpstreamDnsId,
  protocol: UpstreamProtocol
): string {
  return PROTOCOL_ENDPOINTS[providerId][protocol];
}

/**
 * Runs a deterministic latency benchmark across all configured upstream DNS providers
 * plus any custom NextDNS / ControlD profile, sorted fastest-first.
 */
export function runUpstreamLatencyBenchmark(
  config: AdAwayConfig,
  jitterRound: number = 0
): UpstreamBenchmarkEntry[] {
  const { protocol, failoverUpstream, customProfileProvider, customProfileId } =
    config.upstreamBenchmark;
  const overhead = PROTOCOL_OVERHEAD_MS[protocol];

  const entries: UpstreamBenchmarkEntry[] = UPSTREAM_DNS_PROVIDERS.map((p, idx) => {
    const jitter = jitterRound === 0 ? 0 : ((jitterRound * 3 + idx * 5) % 4) - 1;
    const latencyMs = Math.max(5, BASE_LATENCY_MS[p.id] + overhead + jitter);
    return {
      id: p.id,
      name: p.name.replace(' (DoH)', ''),
      endpoint: PROTOCOL_ENDPOINTS[p.id][protocol],
      protocol,
      latencyMs,
      recommended: false,
      isFailover: config.upstreamBenchmark.failoverEnabled && failoverUpstream === p.id
    };
  });

  const customEndpoint = buildCustomProfileEndpoint(
    customProfileProvider,
    customProfileId,
    protocol
  );
  if (customEndpoint) {
    entries.push({
      id: 'custom_profile',
      name:
        customProfileProvider === 'nextdns'
          ? `NextDNS (${customProfileId.trim()})`
          : `ControlD (${customProfileId.trim()})`,
      endpoint: customEndpoint,
      protocol,
      latencyMs: Math.max(6, 11 + overhead + (jitterRound % 2)),
      recommended: false,
      isFailover: false
    });
  }

  entries.sort((a, b) => a.latencyMs - b.latencyMs);
  if (entries.length > 0) {
    entries[0].recommended = true;
  }
  return entries;
}

const EXACT_TRACKING_PARAMS = new Set([
  'fbclid',
  'gclid',
  'dclid',
  'gbraid',
  'wbraid',
  'msclkid',
  'yclid',
  'ttclid',
  'twclid',
  'li_fat_id',
  'igsh',
  'igshid',
  'si',
  's',
  'ref',
  'ref_src',
  'ref_url',
  'mc_cid',
  'mc_eid',
  'spm',
  's_cid',
  'vero_id',
  'oly_anon_id',
  'oly_enc_id',
  '_hsenc',
  '_hsmi',
  'mkt_tok',
  'icid',
  'ns_mchannel',
  'ns_source',
  'ns_campaign',
  'feature',
  'pp'
]);

const AMAZON_TRACKING_PARAMS = new Set([
  'tag',
  'linkcode',
  'linkid',
  'qid',
  'sr',
  'keywords',
  'dib',
  'dib_tag',
  'pd_rd_w',
  'pd_rd_wg',
  'pd_rd_r',
  'pf_rd_p',
  'pf_rd_r',
  'content-id',
  'crid',
  'sprefix',
  'th',
  'psc'
]);

export interface SampleDirtyUrl {
  label: string;
  url: string;
}

export const SAMPLE_DIRTY_URLS: SampleDirtyUrl[] = [
  {
    label: 'Instagram Reel',
    url: 'https://www.instagram.com/reel/C8x9kLp2/?igsh=MWQ1ZGUxMzBkMA==&utm_source=ig_web_copy_link&fbclid=IwAR3x9f8aK2'
  },
  {
    label: 'Amazon IT',
    url: 'https://www.amazon.it/dp/B0DN123456/ref=sr_1_1?tag=trackaff-21&qid=1733740000&sr=8-1&utm_campaign=promo'
  },
  {
    label: 'YouTube Share',
    url: 'https://youtu.be/dQw4w9WgXcQ?si=9kLpM2x8QzAbCdEf&feature=shared&utm_medium=social'
  },
  {
    label: 'Newsletter / Shop',
    url: 'https://shop.example.it/prodotto/oneplus-15?utm_source=newsletter&utm_medium=email&mc_cid=9f8e7d&gclid=Cj0KCQjw'
  }
];

/**
 * Strips known advertising, affiliate, and cross-site tracking query parameters from any HTTP(S) URL.
 */
export function cleanTrackingUrl(
  rawInput: string,
  options: { stripAmazonTags?: boolean } = {}
): LinkCleanResult {
  const trimmed = rawInput.trim();
  if (!trimmed) {
    return {
      originalUrl: rawInput,
      cleanedUrl: '',
      removedParams: [],
      changed: false,
      error: 'Incolla un link da pulire.'
    };
  }

  // Reject explicit non-HTTP(S) schemes (e.g., javascript:, data:, file:, intent:) before normalizing
  const explicitSchemeMatch = trimmed.match(/^([a-zA-Z][a-zA-Z0-9+.-]*):/);
  if (explicitSchemeMatch && !/^https?$/i.test(explicitSchemeMatch[1])) {
    return {
      originalUrl: trimmed,
      cleanedUrl: '',
      removedParams: [],
      changed: false,
      error: 'Schema URL non consentito: supportati solo link HTTP o HTTPS.'
    };
  }

  const withScheme = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  let parsed: URL;
  try {
    parsed = new URL(withScheme);
  } catch {
    return {
      originalUrl: trimmed,
      cleanedUrl: '',
      removedParams: [],
      changed: false,
      error: 'Formato URL non valido.'
    };
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:' || !parsed.hostname.includes('.')) {
    return {
      originalUrl: trimmed,
      cleanedUrl: '',
      removedParams: [],
      changed: false,
      error: 'Supportati solo link HTTP o HTTPS validi.'
    };
  }

  const stripAmazon = options.stripAmazonTags !== false;
  const isAmazon = /(^|\.)amazon\.[a-z.]{2,}$/i.test(parsed.hostname);
  const removedParams: string[] = [];

  // Strip Amazon /ref=... path tail when enabled
  if (stripAmazon && isAmazon) {
    const refMatch = parsed.pathname.match(/(\/ref=[^/?#]+)/i);
    if (refMatch) {
      parsed.pathname = parsed.pathname.replace(/\/ref=[^/?#]+/i, '');
      removedParams.push('path:ref');
    }
  }

  const keys = Array.from(parsed.searchParams.keys());
  for (const key of keys) {
    const lower = key.toLowerCase();
    const isUtm = lower.startsWith('utm_');
    const isKnown = EXACT_TRACKING_PARAMS.has(lower);
    const isAmazonParam = stripAmazon && isAmazon && AMAZON_TRACKING_PARAMS.has(lower);

    if (isUtm || isKnown || isAmazonParam) {
      parsed.searchParams.delete(key);
      if (!removedParams.includes(key)) {
        removedParams.push(key);
      }
    }
  }

  const cleanedUrl = parsed.toString();
  return {
    originalUrl: trimmed,
    cleanedUrl,
    removedParams,
    changed: removedParams.length > 0 && cleanedUrl !== trimmed
  };
}

const CNAME_CLOAKING_SEED: Omit<CnameCloakingDetection, 'blocked'>[] = [
  {
    id: 'cname-1',
    firstPartyHost: 'metrics.negozio.it',
    cloakedTarget: 'tracker.adobe.net',
    company: 'Adobe Analytics'
  },
  {
    id: 'cname-2',
    firstPartyHost: 'smetrics.corriere.it',
    cloakedTarget: 'corriere.sc.omtrdc.net',
    company: 'Omniture / Adobe'
  },
  {
    id: 'cname-3',
    firstPartyHost: 'analytics.shop-eu.com',
    cloakedTarget: 'etp.eulerian.net',
    company: 'Eulerian Tech'
  },
  {
    id: 'cname-4',
    firstPartyHost: 'trk.app-news.it',
    cloakedTarget: 'go.pardot.com',
    company: 'Salesforce Pardot'
  },
  {
    id: 'cname-5',
    firstPartyHost: 'data.fintech-app.eu',
    cloakedTarget: 'api.segment.io',
    company: 'Twilio Segment'
  }
];

/**
 * Evaluates detected first-party CNAME cloaked trackers against shield state and whitelist.
 */
export function evaluateCnameCloakingList(config: AdAwayConfig): CnameCloakingDetection[] {
  const whitelisted = new Set(config.whitelist.map((r) => normalizeDomain(r.host)));
  const shieldActive = config.protectionEnabled && config.linkCleaner.cnameCloakingShield;

  return CNAME_CLOAKING_SEED.map((item) => {
    const isWhitelisted =
      whitelisted.has(normalizeDomain(item.firstPartyHost)) ||
      whitelisted.has(normalizeDomain(item.cloakedTarget));
    return {
      ...item,
      blocked: shieldActive && !isWhitelisted
    };
  });
}

function classifyCompany(domain: string): 'Google' | 'HeyTap / OPPO' | 'Meta' | 'ByteDance' | 'Altro' {
  const d = domain.toLowerCase();
  if (
    d.includes('doubleclick') ||
    d.includes('googlesyndication') ||
    d.includes('googlead') ||
    d.includes('app-measurement') ||
    d.includes('firebase')
  ) {
    return 'Google';
  }
  if (
    d.includes('oppomobile') ||
    d.includes('heytap') ||
    d.includes('oneplus') ||
    d.includes('oplus')
  ) {
    return 'HeyTap / OPPO';
  }
  if (d.includes('facebook') || d.includes('instagram') || d.includes('fbcdn') || d.includes('meta')) {
    return 'Meta';
  }
  if (d.includes('tiktok') || d.includes('bytedance') || d.includes('byteoversea')) {
    return 'ByteDance';
  }
  return 'Altro';
}

/**
 * Computes the 7-day Weekly Privacy Report with company attribution and geographic telemetry origins.
 */
export function computeWeeklyPrivacyReport(
  config: AdAwayConfig,
  logs: TrafficLogEntry[]
): WeeklyPrivacyReport {
  const liveBlocked = logs.filter((l) => l.verdict === 'blocked');
  const scaleFactor = config.protectionEnabled ? 1 : 0.15;

  const baseCompanyCounts: Record<string, number> = {
    Google: Math.round(1680 * scaleFactor),
    'HeyTap / OPPO': Math.round(1140 * scaleFactor),
    Meta: Math.round(890 * scaleFactor),
    ByteDance: Math.round(620 * scaleFactor),
    Altro: Math.round(490 * scaleFactor)
  };

  for (const log of liveBlocked) {
    const comp = classifyCompany(log.domain);
    baseCompanyCounts[comp] = (baseCompanyCounts[comp] ?? 0) + 18;
  }

  const totalBlockedWeek = Object.values(baseCompanyCounts).reduce((acc, v) => acc + v, 0);
  const topCompanyCount = Math.max(1, ...Object.values(baseCompanyCounts));

  const accentMap: Record<string, 'blue' | 'ice' | 'coral' | 'emerald'> = {
    Google: 'blue',
    'HeyTap / OPPO': 'coral',
    Meta: 'ice',
    ByteDance: 'coral',
    Altro: 'emerald'
  };

  const companies: CompanyTrackerBreakdown[] = Object.entries(baseCompanyCounts)
    .sort((a, b) => b[1] - a[1])
    .map(([company, blockedCount]) => ({
      company,
      blockedCount,
      sharePercent: totalBlockedWeek > 0 ? Math.round((blockedCount / totalBlockedWeek) * 100) : 0,
      barPercent: Math.max(10, Math.round((blockedCount / topCompanyCount) * 100)),
      accent: accentMap[company] ?? 'blue'
    }));

  // Derive geographic destinations cleanly as an exact partition of totalBlockedWeek:
  // Google + Meta (90%) + Altro (30%) -> USA; HeyTap/OPPO + ByteDance -> Cina;
  // EU compliance/CDN nodes (10% Google/Meta + 40% Altro) -> UE; remainder -> Altro.
  const usRaw = (baseCompanyCounts.Google ?? 0) + (baseCompanyCounts.Meta ?? 0);
  const usCount = Math.round(usRaw * 0.9) + Math.round((baseCompanyCounts.Altro ?? 0) * 0.3);
  const cnCount = (baseCompanyCounts['HeyTap / OPPO'] ?? 0) + (baseCompanyCounts.ByteDance ?? 0);
  const euCount = Math.round(usRaw * 0.1) + Math.round((baseCompanyCounts.Altro ?? 0) * 0.4);
  const otherCount = Math.max(0, totalBlockedWeek - usCount - cnCount - euCount);
  const geoTotal = Math.max(1, usCount + cnCount + euCount + otherCount);

  let usPct = Math.round((usCount / geoTotal) * 100);
  const cnPct = Math.round((cnCount / geoTotal) * 100);
  const euPct = Math.round((euCount / geoTotal) * 100);
  let otherPct = 100 - usPct - cnPct - euPct;
  if (otherPct < 0) {
    usPct = Math.max(0, usPct + otherPct);
    otherPct = 0;
  }

  const regions: GeoTelemetryRegion[] = [
    { id: 'us', label: 'USA', sharePercent: usPct, blockedCount: usCount },
    { id: 'cn', label: 'Cina', sharePercent: cnPct, blockedCount: cnCount },
    { id: 'eu', label: 'UE', sharePercent: euPct, blockedCount: euCount },
    { id: 'other', label: 'Altro', sharePercent: otherPct, blockedCount: otherCount }
  ];

  const saved5gMegabytes = Math.round(((totalBlockedWeek * 18) / 1024) * 10) / 10;
  const savedBatteryMinutes = Math.max(
    4,
    Math.round(totalBlockedWeek / 125) + (config.batteryOptimization.ultraSaverEnabled ? 12 : 0)
  );
  const weekOverWeekDeltaPercent = config.protectionEnabled
    ? config.linkCleaner.cnameCloakingShield
      ? -18
      : -12
    : 0;

  return {
    totalBlockedWeek,
    weekOverWeekDeltaPercent,
    saved5gMegabytes,
    savedBatteryMinutes,
    companies,
    regions
  };
}
