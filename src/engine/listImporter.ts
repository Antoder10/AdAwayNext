import { isValidDomainPattern, isValidIpv4, isValidSourceUrl, normalizeDomain } from './filterEngine';
import type { AdAwayConfig, CustomRule, HostsSource, RedirectRule } from './types';

export type ImportFormat =
  | 'adaway-json'
  | 'pihole-teleporter'
  | 'pihole-adlists'
  | 'hosts-or-abp'
  | 'unknown';

export type ImportMergeStrategy = 'merge' | 'replace';

export interface ParsedSourceCandidate {
  label: string;
  url: string;
  enabled: boolean;
  category: HostsSource['category'];
  listType?: 'block' | 'allow';
  estimatedEntries: number;
}

export interface ParsedImportBundle {
  format: ImportFormat;
  formatLabel: string;
  sources: ParsedSourceCandidate[];
  blocked: string[];
  allowed: string[];
  redirections: { host: string; ip: string }[];
  warnings: string[];
}

export interface ImportDiffSummary {
  newSources: number;
  newBlocked: number;
  newAllowed: number;
  newRedirections: number;
  duplicatesSkipped: number;
}

export interface CatalogPreset {
  id: string;
  label: string;
  ecosystem: 'AdAway' | 'Pi-hole' | 'Firebog' | 'OISD' | 'ColorOS';
  url: string;
  category: HostsSource['category'];
  entryCount: number;
  description: string;
  sampleDomains: string[];
}

export const CURATED_IMPORT_CATALOG: CatalogPreset[] = [
  {
    id: 'cat-hagezi-pro',
    label: 'HaGeZi Multi PRO (Pi-hole / AdAway)',
    ecosystem: 'Pi-hole',
    url: 'https://gitlab.com/hagezi/mirror/-/raw/main/dns-blocklists/hosts/pro.txt',
    category: 'Privacy e Tracker',
    entryCount: 248000,
    description: 'Bilanciamento ideale anti-tracker, pubblicità mobile e telemetria senza falsi positivi.',
    sampleDomains: ['metrics.icloud.com', 'app-measurement.com', 'pixel.advertising.com']
  },
  {
    id: 'cat-firebog-tick',
    label: 'Firebog Ticked — Advertising & Tracking',
    ecosystem: 'Firebog',
    url: 'https://v.firebog.net/hosts/AdguardDNS.txt',
    category: 'Core AdAway',
    entryCount: 64500,
    description: 'Lista certificata dalla community Pi-hole (Firebog verde) sicura per uso quotidiano.',
    sampleDomains: ['pagead2.googlesyndication.com', 'adservice.google.com', 'an.facebook.com']
  },
  {
    id: 'cat-oisd-big',
    label: 'OISD Big (Protezione Completa)',
    ecosystem: 'OISD',
    url: 'https://big.oisd.nl/domainswild',
    category: 'Core AdAway',
    entryCount: 412000,
    description: 'Versione estesa di OISD con protezione anti-phishing, annunci in-app e telemetria.',
    sampleDomains: ['ads.tiktok.com', 'analytics.s3.amazonaws.com', 'ads-api.twitter.com']
  },
  {
    id: 'cat-adaway-official',
    label: 'AdAway Default Hosts (ufficiale)',
    ecosystem: 'AdAway',
    url: 'https://adaway.org/hosts.txt',
    category: 'Core AdAway',
    entryCount: 7400,
    description: 'Lista storica ufficiale di AdAway mobile per banner Android in-app.',
    sampleDomains: ['googleads.g.doubleclick.net', 'ads.mopub.com', 'media.admob.com']
  },
  {
    id: 'cat-oplus-telemetry',
    label: 'OnePlus / ColorOS 16 Telemetry Shield',
    ecosystem: 'ColorOS',
    url: 'https://raw.githubusercontent.com/hagezi/dns-blocklists/main/hosts/native.oppo-realme.txt',
    category: 'ColorOS / OnePlus',
    entryCount: 9200,
    description: 'Blocca tracker HeyTap/Oplus preservando aggiornamenti OTA ufficiali e servizi di sistema.',
    sampleDomains: ['adx.ads.oppomobile.com', 'stat.heytapmobile.com', 'data.ads.oppomobile.com']
  }
];

export const SAMPLE_ADAWAY_JSON = JSON.stringify(
  {
    sources: [
      {
        label: 'HaGeZi Multi PRO',
        url: 'https://gitlab.com/hagezi/mirror/-/raw/main/dns-blocklists/hosts/pro.txt',
        enabled: true,
        redirectEnabled: false
      },
      {
        label: 'Firebog AdGuard DNS',
        url: 'https://v.firebog.net/hosts/AdguardDNS.txt',
        enabled: true,
        redirectEnabled: false
      }
    ],
    blocked: [
      { host: 'ads.tiktok.com', enabled: true },
      { host: 'tracking.miui.com', enabled: true },
      { host: 'adx.ads.oppomobile.com', enabled: true }
    ],
    allowed: [
      { host: 'ota.oneplus.com', enabled: true },
      { host: 'connectivitycheck.gstatic.com', enabled: true }
    ],
    redirected: [{ host: 'router.casa.lan', redirection: '192.168.1.1', enabled: true }]
  },
  null,
  2
);

export const SAMPLE_PIHOLE_TEXT = `# Esportazione Pi-hole (adlists.list + blacklist + custom.list)
https://v.firebog.net/hosts/Easyprivacy.txt
https://gitlab.com/hagezi/mirror/-/raw/main/dns-blocklists/hosts/pro.txt
||telemetry.sdk.qiyi.com^
||ads.snapchat.com^
0.0.0.0 metrics.data.hicloud.com
192.168.1.10 pihole.home.arpa
`;

function deriveLabelFromUrl(url: string): string {
  try {
    const parsed = new URL(url);
    const segments = parsed.pathname.split('/').filter(Boolean);
    const tail = segments[segments.length - 1] ?? parsed.hostname;
    const cleanTail = tail.replace(/\.(txt|hosts|list|json)$/i, '');
    return `${parsed.hostname.replace(/^www\./, '')} · ${cleanTail}`;
  } catch {
    return 'Sorgente importata';
  }
}

function cleanAdBlockLine(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed || trimmed.startsWith('!') || trimmed.startsWith('#') || trimmed.startsWith('[')) {
    return null;
  }
  // AdBlock / Pi-hole / OISD syntax: ||example.com^ or ||example.com^$important
  if (trimmed.startsWith('||')) {
    const body = trimmed.slice(2).split('^')[0].split('$')[0].trim();
    const norm = normalizeDomain(body);
    return norm && isValidDomainPattern(norm) ? norm : null;
  }
  return null;
}

function parseJsonPayload(raw: string): ParsedImportBundle | null {
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!data || typeof data !== 'object') return null;
  const obj = data as Record<string, unknown>;

  // Support AdAway Next own backup wrapper: { schema: "adaway-next-backup-v7", config: { ... } }
  const root =
    obj.config && typeof obj.config === 'object' ? (obj.config as Record<string, unknown>) : obj;

  const sources: ParsedSourceCandidate[] = [];
  const blocked = new Set<string>();
  const allowed = new Set<string>();
  const redirections = new Map<string, string>();
  const warnings: string[] = [];

  const isPiholeJson =
    Array.isArray(root.adlists) ||
    Array.isArray(root.lists) ||
    Array.isArray(root.domainlist) ||
    Boolean(root.gravity);

  // 1. Sources / Adlists
  const rawSources = [
    ...(Array.isArray(root.sources) ? root.sources : []),
    ...(Array.isArray(root.adlists) ? root.adlists : []),
    ...(Array.isArray(root.lists) ? root.lists : [])
  ];
  for (const item of rawSources) {
    if (typeof item === 'string' && isValidSourceUrl(item)) {
      sources.push({
        label: deriveLabelFromUrl(item),
        url: item.trim(),
        enabled: true,
        category: 'Personalizzata',
        estimatedEntries: 18500
      });
    } else if (item && typeof item === 'object') {
      const rec = item as Record<string, unknown>;
      const url = String(rec.url ?? rec.address ?? '').trim();
      if (!isValidSourceUrl(url)) continue;
      const enabled = rec.enabled === undefined ? true : Boolean(rec.enabled);
      const label = String(rec.label ?? rec.comment ?? '').trim() || deriveLabelFromUrl(url);
      const rawType = String(rec.type ?? rec.listType ?? 'block').toLowerCase();
      const listType: 'block' | 'allow' = rawType === 'allow' ? 'allow' : 'block';
      sources.push({
        label,
        url,
        enabled,
        category: 'Personalizzata',
        listType,
        estimatedEntries:
          typeof rec.entryCount === 'number' && rec.entryCount > 0 ? rec.entryCount : 24000
      });
    }
  }

  // 2. Blocked hosts (AdAway `blocked` / `blacklist`, Pi-hole `blacklist` / `domainlist`)
  const rawBlocked = [
    ...(Array.isArray(root.blocked) ? root.blocked : []),
    ...(Array.isArray(root.blacklist) ? root.blacklist : [])
  ];
  for (const item of rawBlocked) {
    if (typeof item === 'string') {
      const clean = normalizeDomain(item);
      if (clean && isValidDomainPattern(clean)) blocked.add(clean);
    } else if (item && typeof item === 'object') {
      const rec = item as Record<string, unknown>;
      if (rec.enabled === false) continue;
      const clean = normalizeDomain(String(rec.host ?? rec.domain ?? ''));
      if (clean && isValidDomainPattern(clean)) blocked.add(clean);
    }
  }

  // 3. Allowed hosts (AdAway `allowed` / `whitelist`, Pi-hole `whitelist`)
  const rawAllowed = [
    ...(Array.isArray(root.allowed) ? root.allowed : []),
    ...(Array.isArray(root.whitelist) ? root.whitelist : [])
  ];
  for (const item of rawAllowed) {
    if (typeof item === 'string') {
      const clean = normalizeDomain(item);
      if (clean && isValidDomainPattern(clean)) allowed.add(clean);
    } else if (item && typeof item === 'object') {
      const rec = item as Record<string, unknown>;
      if (rec.enabled === false) continue;
      const clean = normalizeDomain(String(rec.host ?? rec.domain ?? ''));
      if (clean && isValidDomainPattern(clean)) allowed.add(clean);
    }
  }

  // Pi-hole v5/v6 `domainlist`: type 0=exact allow, 1=exact deny, 2=regex allow, 3=regex deny
  if (Array.isArray(root.domainlist)) {
    for (const item of root.domainlist) {
      if (!item || typeof item !== 'object') continue;
      const rec = item as Record<string, unknown>;
      if (rec.enabled === 0 || rec.enabled === false) continue;
      const clean = normalizeDomain(String(rec.domain ?? ''));
      if (!clean || !isValidDomainPattern(clean)) continue;
      const t = Number(rec.type ?? 1);
      if (t === 0 || t === 2) allowed.add(clean);
      else blocked.add(clean);
    }
  }

  // 4. Redirections (AdAway `redirected` / `redirections`, Pi-hole `custom_dns`)
  const rawRedirects = [
    ...(Array.isArray(root.redirected) ? root.redirected : []),
    ...(Array.isArray(root.redirections) ? root.redirections : [])
  ];
  for (const item of rawRedirects) {
    if (!item || typeof item !== 'object') continue;
    const rec = item as Record<string, unknown>;
    if (rec.enabled === false) continue;
    const host = normalizeDomain(String(rec.host ?? rec.domain ?? ''));
    const ip = String(rec.redirection ?? rec.ip ?? '').trim();
    if (host && isValidDomainPattern(host) && isValidIpv4(ip)) {
      redirections.set(host, ip);
    }
  }

  if (sources.length === 0 && blocked.size === 0 && allowed.size === 0 && redirections.size === 0) {
    warnings.push('Il file JSON è valido ma non contiene sorgenti o regole AdAway/Pi-hole.');
  }

  return {
    format: isPiholeJson ? 'pihole-teleporter' : 'adaway-json',
    formatLabel: isPiholeJson ? 'Pi-hole Teleporter (JSON)' : 'Backup AdAway (.json)',
    sources,
    blocked: Array.from(blocked),
    allowed: Array.from(allowed),
    redirections: Array.from(redirections.entries()).map(([host, ip]) => ({ host, ip })),
    warnings
  };
}

/**
 * Parses AdAway JSON backups, Pi-hole Teleporter JSON, Pi-hole adlists.list,
 * custom.list redirections, AdBlock `||domain^` lists, and standard hosts files.
 */
export function parseImportPayload(rawInput: string): ParsedImportBundle {
  const trimmed = rawInput.trim();
  if (!trimmed) {
    return {
      format: 'unknown',
      formatLabel: 'Nessun dato',
      sources: [],
      blocked: [],
      allowed: [],
      redirections: [],
      warnings: ['Incolla un file o seleziona un backup AdAway / Pi-hole.']
    };
  }

  if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
    const jsonResult = parseJsonPayload(trimmed);
    if (jsonResult) return jsonResult;
  }

  const sources = new Map<string, ParsedSourceCandidate>();
  const blocked = new Set<string>();
  const allowed = new Set<string>();
  const redirections = new Map<string, string>();
  const warnings: string[] = [];

  for (const rawLine of trimmed.split(/\r?\n/)) {
    const noComment = rawLine.split('#')[0].trim();
    if (!noComment) continue;

    // 1. Direct URL (Pi-hole adlists.list)
    if (isValidSourceUrl(noComment)) {
      if (!sources.has(noComment)) {
        sources.set(noComment, {
          label: deriveLabelFromUrl(noComment),
          url: noComment,
          enabled: true,
          category: 'Personalizzata',
          estimatedEntries: 24000
        });
      }
      continue;
    }

    // 2. AdBlock / Pi-hole whitelist exception: @@||domain^
    if (noComment.startsWith('@@||')) {
      const clean = cleanAdBlockLine(noComment.slice(2));
      if (clean) allowed.add(clean);
      continue;
    }

    // 3. AdBlock / OISD block rule: ||domain^
    if (noComment.startsWith('||')) {
      const clean = cleanAdBlockLine(noComment);
      if (clean) blocked.add(clean);
      continue;
    }

    // 4. Hosts line or Pi-hole custom.list (`0.0.0.0 domain` vs `192.168.1.10 domain`)
    const parts = noComment.split(/\s+/);
    if (parts.length >= 2 && (parts[0] === '0.0.0.0' || parts[0] === '127.0.0.1' || parts[0] === '::')) {
      const domain = normalizeDomain(parts[1]);
      if (domain && domain !== 'localhost' && isValidDomainPattern(domain)) {
        blocked.add(domain);
      }
      continue;
    }

    if (parts.length >= 2 && isValidIpv4(parts[0])) {
      const domain = normalizeDomain(parts[1]);
      if (domain && domain !== 'localhost' && isValidDomainPattern(domain)) {
        redirections.set(domain, parts[0]);
      }
      continue;
    }

    // 5. Plain domain line (Pi-hole blacklist.txt)
    if (parts.length === 1) {
      const domain = normalizeDomain(parts[0]);
      if (domain && domain !== 'localhost' && isValidDomainPattern(domain)) {
        blocked.add(domain);
      }
    }
  }

  const format: ImportFormat =
    sources.size > 0
      ? 'pihole-adlists'
      : blocked.size > 0 || allowed.size > 0 || redirections.size > 0
        ? 'hosts-or-abp'
        : 'unknown';

  const formatLabel =
    format === 'pihole-adlists'
      ? 'Pi-hole Adlists / Liste miste'
      : format === 'hosts-or-abp'
        ? 'Lista Hosts / AdBlock / Pi-hole'
        : 'Formato non riconosciuto';

  if (format === 'unknown') {
    warnings.push('Nessun URL sorgente o dominio valido riconosciuto nel contenuto.');
  }

  return {
    format,
    formatLabel,
    sources: Array.from(sources.values()),
    blocked: Array.from(blocked),
    allowed: Array.from(allowed),
    redirections: Array.from(redirections.entries()).map(([host, ip]) => ({ host, ip })),
    warnings
  };
}

export function previewImportDiff(
  config: AdAwayConfig,
  bundle: ParsedImportBundle,
  strategy: ImportMergeStrategy
): ImportDiffSummary {
  if (strategy === 'replace') {
    return {
      newSources: bundle.sources.length,
      newBlocked: bundle.blocked.length,
      newAllowed: bundle.allowed.length,
      newRedirections: bundle.redirections.length,
      duplicatesSkipped: 0
    };
  }

  const existingUrls = new Set(config.sources.map((s) => s.url.trim().toLowerCase()));
  const existingBlocked = new Set(config.blacklist.map((r) => r.host));
  const existingAllowed = new Set(config.whitelist.map((r) => r.host));
  const existingRedirects = new Set(config.redirections.map((r) => r.host));

  const newSources = bundle.sources.filter((s) => !existingUrls.has(s.url.trim().toLowerCase())).length;
  const newBlocked = bundle.blocked.filter((h) => !existingBlocked.has(h)).length;
  const newAllowed = bundle.allowed.filter((h) => !existingAllowed.has(h)).length;
  const newRedirections = bundle.redirections.filter((r) => !existingRedirects.has(r.host)).length;

  const totalIncoming =
    bundle.sources.length +
    bundle.blocked.length +
    bundle.allowed.length +
    bundle.redirections.length;
  const totalNew = newSources + newBlocked + newAllowed + newRedirections;

  return {
    newSources,
    newBlocked,
    newAllowed,
    newRedirections,
    duplicatesSkipped: Math.max(0, totalIncoming - totalNew)
  };
}

export function applyImportBundle(
  config: AdAwayConfig,
  bundle: ParsedImportBundle,
  strategy: ImportMergeStrategy,
  nowDate = new Date().toISOString().slice(0, 10)
): AdAwayConfig {
  const nowStamp = new Date().toISOString().slice(0, 16).replace('T', ' ');

  const baseSources = strategy === 'replace' && bundle.sources.length > 0 ? [] : config.sources;
  const baseBlocked = strategy === 'replace' && bundle.blocked.length > 0 ? [] : config.blacklist;
  const baseAllowed = strategy === 'replace' && bundle.allowed.length > 0 ? [] : config.whitelist;
  const baseRedirs =
    strategy === 'replace' && bundle.redirections.length > 0 ? [] : config.redirections;

  const existingUrls = new Set(baseSources.map((s) => s.url.trim().toLowerCase()));
  const addedSources: HostsSource[] = bundle.sources
    .filter((s) => !existingUrls.has(s.url.trim().toLowerCase()))
    .map((s, idx) => ({
      id: `imp-src-${Date.now()}-${idx}`,
      label: s.label,
      url: s.url,
      category: s.category,
      listType: s.listType ?? 'block',
      enabled: s.enabled,
      entryCount: s.estimatedEntries,
      lastUpdated: nowStamp,
      sampleDomains: []
    }));

  const existingBlocked = new Set(baseBlocked.map((r) => r.host));
  const addedBlocked: CustomRule[] = bundle.blocked
    .filter((h) => !existingBlocked.has(h))
    .map((host, idx) => ({
      id: `imp-blk-${Date.now()}-${idx}`,
      host,
      note: `Importato (${bundle.formatLabel})`,
      addedAt: nowDate
    }));

  const existingAllowed = new Set(baseAllowed.map((r) => r.host));
  const addedAllowed: CustomRule[] = bundle.allowed
    .filter((h) => !existingAllowed.has(h))
    .map((host, idx) => ({
      id: `imp-alw-${Date.now()}-${idx}`,
      host,
      note: `Importato (${bundle.formatLabel})`,
      addedAt: nowDate
    }));

  const existingRedirs = new Set(baseRedirs.map((r) => r.host));
  const addedRedirs: RedirectRule[] = bundle.redirections
    .filter((r) => !existingRedirs.has(r.host))
    .map((r, idx) => ({
      id: `imp-red-${Date.now()}-${idx}`,
      host: r.host,
      ip: r.ip,
      addedAt: nowDate
    }));

  return {
    ...config,
    sources: [...addedSources, ...baseSources],
    blacklist: [...addedBlocked, ...baseBlocked],
    whitelist: [...addedAllowed, ...baseAllowed],
    redirections: [...addedRedirs, ...baseRedirs]
  };
}
