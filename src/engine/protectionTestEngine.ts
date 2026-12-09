import { evaluateDomain } from './filterEngine';
import type {
  AdAwayConfig,
  DnsProtectionCategoryId,
  DnsProtectionCategorySummary,
  DnsProtectionProbeResult,
  DnsProtectionRecommendation,
  DnsProtectionSuiteResult
} from './types';

export interface DnsProtectionProbeSpec {
  domain: string;
  label: string;
  category: DnsProtectionCategoryId;
  recommendedSourceId?: string;
}

const CATEGORY_META: { id: DnsProtectionCategoryId; label: string }[] = [
  { id: 'ads', label: 'Annunci Web' },
  { id: 'trackers', label: 'Tracker App & SDK' },
  { id: 'coloros', label: 'Telemetria ColorOS' },
  { id: 'malware', label: 'Malware & Phishing' }
];

export const DNS_PROTECTION_PROBES: DnsProtectionProbeSpec[] = [
  // Annunci Web (8 sonde)
  { domain: 'googleads.g.doubleclick.net', label: 'Google DoubleClick Ads', category: 'ads', recommendedSourceId: 'adaway-official' },
  { domain: 'pagead2.googlesyndication.com', label: 'Google AdSense Banner', category: 'ads', recommendedSourceId: 'adaway-official' },
  { domain: 'adservice.google.com', label: 'Google AdService', category: 'ads', recommendedSourceId: 'adaway-official' },
  { domain: 'ads.doubleclick.net', label: 'DoubleClick Network', category: 'ads', recommendedSourceId: 'adaway-official' },
  { domain: 'static.ads-twitter.com', label: 'X / Twitter Ads', category: 'ads', recommendedSourceId: 'adaway-official' },
  { domain: 'an.facebook.com', label: 'Meta Audience Network', category: 'ads', recommendedSourceId: 'adaway-official' },
  { domain: 'ads.yahoo.com', label: 'Yahoo Ad Network', category: 'ads', recommendedSourceId: 'stevenblack-unified' },
  { domain: 'cdn.taboola.com', label: 'Taboola Native Ads', category: 'ads', recommendedSourceId: 'oisd-small' },

  // Tracker App & SDK (6 sonde)
  { domain: 'app-measurement.com', label: 'Firebase Analytics SDK', category: 'trackers', recommendedSourceId: 'adaway-official' },
  { domain: 'ads-api.tiktok.com', label: 'TikTok Ads & Attribution', category: 'trackers', recommendedSourceId: 'hagezi-multi-pro' },
  { domain: 'sdk.iad-01.braze.com', label: 'Braze Marketing SDK', category: 'trackers', recommendedSourceId: 'hagezi-multi-pro' },
  { domain: 'api2.branch.io', label: 'Branch Deep-Link Tracker', category: 'trackers', recommendedSourceId: 'hagezi-multi-pro' },
  { domain: 'firebaselogging-pa.googleapis.com', label: 'Firebase Logging Telemetry', category: 'trackers', recommendedSourceId: 'hagezi-multi-pro' },
  { domain: 'pixel.quantserve.com', label: 'Quantcast Tracking Pixel', category: 'trackers', recommendedSourceId: 'oisd-small' },

  // Telemetria ColorOS / OnePlus (5 sonde)
  { domain: 'adx.ads.oppomobile.com', label: 'ColorOS App Market Ads', category: 'coloros', recommendedSourceId: 'coloros-oneplus-shield' },
  { domain: 'adsfs.oppomobile.com', label: 'OPPO Ad Framework', category: 'coloros', recommendedSourceId: 'coloros-oneplus-shield' },
  { domain: 'stat.heytapmobile.com', label: 'HeyTap System Telemetry', category: 'coloros', recommendedSourceId: 'coloros-oneplus-shield' },
  { domain: 'dc.heytapmobile.com', label: 'HeyTap Data Collector', category: 'coloros', recommendedSourceId: 'coloros-oneplus-shield' },
  { domain: 'analytics.oneplus.cn', label: 'OnePlus Analytics Endpoint', category: 'coloros', recommendedSourceId: 'coloros-oneplus-shield' },

  // Malware & Phishing (5 sonde)
  { domain: 'malicious-drop.example.org', label: 'URLHaus Malware Dropper', category: 'malware', recommendedSourceId: 'urlhaus-malware' },
  { domain: 'fake-bank-login.top', label: 'Phishing Bancario', category: 'malware', recommendedSourceId: 'urlhaus-malware' },
  { domain: 'apk-trojan-cdn.xyz', label: 'CDN APK Malevoli', category: 'malware', recommendedSourceId: 'urlhaus-malware' },
  { domain: 'phish-sms-verify.click', label: 'Smishing / SMS Phishing', category: 'malware', recommendedSourceId: 'urlhaus-malware' },
  { domain: 'events.data.microsoft.com', label: 'Telemetria Diagnostica Esterna', category: 'malware', recommendedSourceId: 'stevenblack-unified' }
];

export function runDnsProtectionSuite(
  config: AdAwayConfig,
  nowMs: number = Date.now()
): DnsProtectionSuiteResult {
  const probes: DnsProtectionProbeResult[] = DNS_PROTECTION_PROBES.map((spec) => {
    const evalRes = evaluateDomain(spec.domain, config, undefined, nowMs);
    const blocked = evalRes.verdict === 'blocked';
    return {
      domain: spec.domain,
      label: spec.label,
      category: spec.category,
      blocked,
      reason: evalRes.reason,
      latencyMs: evalRes.latencyMs,
      recommendedSourceId: spec.recommendedSourceId
    };
  });

  const blockedCount = probes.filter((p) => p.blocked).length;
  const totalCount = probes.length;
  const score = totalCount > 0 ? Math.round((blockedCount / totalCount) * 100) : 0;

  const categories: DnsProtectionCategorySummary[] = CATEGORY_META.map((cat) => {
    const inCat = probes.filter((p) => p.category === cat.id);
    const catBlocked = inCat.filter((p) => p.blocked).length;
    return {
      id: cat.id,
      label: cat.label,
      blockedCount: catBlocked,
      totalCount: inCat.length,
      percent: inCat.length > 0 ? Math.round((catBlocked / inCat.length) * 100) : 0
    };
  });

  const recommendations: DnsProtectionRecommendation[] = [];

  if (!config.protectionEnabled) {
    recommendations.push({
      id: 'rec-enable-shield',
      title: 'Riattiva lo Scudo DNS locale',
      detail: 'La protezione è attualmente sospesa: riattivala per bloccare annunci, tracker e malware.',
      actionType: 'enable_protection',
      ctaLabel: 'Attiva Scudo'
    });
  } else {
    const missedProbes = probes.filter((p) => !p.blocked);
    const missedSourceIds = Array.from(
      new Set(
        missedProbes
          .map((p) => p.recommendedSourceId)
          .filter((id): id is string => Boolean(id))
      )
    );

    for (const srcId of missedSourceIds) {
      const source = config.sources.find((s) => s.id === srcId && !s.enabled);
      if (source) {
        const coveredCount = missedProbes.filter((p) => p.recommendedSourceId === srcId).length;
        recommendations.push({
          id: `rec-src-${source.id}`,
          title: `Attiva ${source.label}`,
          detail: `Copre ${coveredCount} ${coveredCount === 1 ? 'sonda scoperta' : 'sonde scoperte'} per avvicinarti al 100% di protezione.`,
          actionType: 'enable_source',
          sourceId: source.id,
          ctaLabel: 'Attiva ora'
        });
      }
    }

    if (recommendations.length === 0 && missedProbes.length > 0) {
      const firstMissed = missedProbes[0];
      recommendations.push({
        id: `rec-dom-${firstMissed.domain}`,
        title: `Blocca ${firstMissed.domain}`,
        detail: `${firstMissed.label} è attualmente consentito: puoi aggiungerlo subito alla Blacklist.`,
        actionType: 'block_domain',
        domain: firstMissed.domain,
        ctaLabel: 'Blocca dominio'
      });
    }
  }

  return {
    score,
    blockedCount,
    totalCount,
    testedAt: new Date(nowMs).toTimeString().slice(0, 8),
    categories,
    probes,
    recommendations
  };
}
