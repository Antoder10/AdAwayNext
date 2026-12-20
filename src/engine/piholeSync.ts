import { isValidDomainPattern, isValidSourceUrl, normalizeDomain } from './filterEngine';
import type { ParsedImportBundle, ParsedSourceCandidate } from './listImporter';
import type {
  PiHoleApiVersion,
  PiHolePendingChange,
  PiHolePushAction,
  PiHoleSyncSettings
} from './types';

export interface PiHoleEndpointPlan {
  normalizedBaseUrl: string;
  authEndpoint?: string;
  listsEndpoint: string;
  domainsEndpoint?: string;
}

export function normalizePiHoleBaseUrl(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  const withScheme = /^https?:\/\//i.test(trimmed) ? trimmed : `http://${trimmed}`;
  return withScheme.replace(/\/+$/, '');
}

export function isPrivatePiHoleHost(hostname: string): boolean {
  const h = hostname.trim().toLowerCase();
  if (!h) return false;
  if (h === 'localhost' || h === 'pi.hole' || h === '127.0.0.1' || h === '::1') return true;
  if (h.endsWith('.local') || h.endsWith('.lan') || h.endsWith('.home.arpa')) return true;
  const ipv4 = h.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (!ipv4) return false;
  const a = Number(ipv4[1]);
  const b = Number(ipv4[2]);
  const c = Number(ipv4[3]);
  const d = Number(ipv4[4]);
  if (a > 255 || b > 255 || c > 255 || d > 255) return false;
  if (a === 10) return true;
  if (a === 192 && b === 168) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 100 && b >= 64 && b <= 127) return true; // RFC 6598 CGNAT / Tailscale
  return false;
}

export function isValidPiHoleUrl(raw: string): boolean {
  const normalized = normalizePiHoleBaseUrl(raw);
  if (!normalized) return false;
  try {
    const parsed = new URL(normalized);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return false;
    if (!parsed.hostname) return false;
    // Block cleartext HTTP to public internet hosts so Pi-hole credentials cannot leak over the open internet
    if (parsed.protocol === 'http:' && !isPrivatePiHoleHost(parsed.hostname)) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

export function buildPiHoleEndpoints(
  baseUrl: string,
  apiVersion: PiHoleApiVersion
): PiHoleEndpointPlan {
  const normalizedBaseUrl = normalizePiHoleBaseUrl(baseUrl);
  if (apiVersion === 'v6') {
    return {
      normalizedBaseUrl,
      authEndpoint: `${normalizedBaseUrl}/api/auth`,
      listsEndpoint: `${normalizedBaseUrl}/api/lists`,
      domainsEndpoint: `${normalizedBaseUrl}/api/domains`
    };
  }
  if (apiVersion === 'v5') {
    return {
      normalizedBaseUrl,
      listsEndpoint: `${normalizedBaseUrl}/admin/api.php?list=all`
    };
  }
  return {
    normalizedBaseUrl,
    listsEndpoint: normalizedBaseUrl
  };
}

function inferLabelFromUrl(url: string, fallbackComment?: string): string {
  if (fallbackComment && fallbackComment.trim().length >= 3) {
    return fallbackComment.trim().slice(0, 64);
  }
  try {
    const u = new URL(url);
    const tail = u.pathname.split('/').filter(Boolean).pop() ?? 'hosts';
    return `${u.hostname} (${tail})`;
  } catch {
    return url.slice(0, 48);
  }
}

function isPiHoleEntryEnabled(enabled: boolean | number | string | undefined): boolean {
  if (enabled === undefined || enabled === null) return true;
  if (typeof enabled === 'boolean') return enabled;
  if (typeof enabled === 'number') return enabled !== 0;
  const s = String(enabled).trim().toLowerCase();
  return s !== 'false' && s !== '0';
}

function cleanPiHoleDomainToken(rawDomain: string, isRegex: boolean): string {
  let token = rawDomain.trim();
  if (!token) return '';
  if (isRegex || /[\\^$()*+?[\]|]/.test(token)) {
    token = token
      .replace(/^\^?(\(\\\.\|\^\)|\(\^\|\.\)|\(\^\|\\\.\)|\(\.\+\?\)|\(\.\+\\\.\)\?|\(\.\*\\\.\)\?|\(\[\^\.\]\+\\\.\)\*|\.\*|\.\+)/g, '')
      .replace(/^\^+/g, '')
      .replace(/\(\\\.\.\*\)\?\$?$/g, '')
      .replace(/\$+$/g, '')
      .replace(/\\\./g, '.');
  }
  return normalizeDomain(token.replace(/^\*\./, '').replace(/^\.+|\.+$/g, ''));
}

/**
 * Parses real Pi-hole v6 REST API JSON payloads from:
 * - GET /api/lists -> { lists: [{ address, enabled, type, comment }] }
 * - GET /api/domains -> { domains: [{ domain, type: 'allow'|'deny', kind: 'exact'|'regex', enabled }] }
 */
export function parsePiHoleV6Responses(
  listsJsonText: string,
  domainsJsonText?: string,
  options: { syncAdlists?: boolean; syncCustomDomains?: boolean } = {}
): ParsedImportBundle {
  const syncAdlists = options.syncAdlists ?? true;
  const syncCustomDomains = options.syncCustomDomains ?? true;
  const sources: ParsedSourceCandidate[] = [];
  const blocked = new Set<string>();
  const allowed = new Set<string>();
  const warnings: string[] = [];
  const seenUrls = new Set<string>();

  if (syncAdlists && listsJsonText.trim()) {
    try {
      const parsed = JSON.parse(listsJsonText) as {
        lists?: Array<{
          address?: string;
          enabled?: boolean | number | string;
          type?: string;
          comment?: string;
          number?: number;
        }>;
      };
      for (const item of parsed.lists ?? []) {
        if (!isPiHoleEntryEnabled(item.enabled)) continue;
        const isAllowlist = Boolean(item.type && item.type.toLowerCase() === 'allow');
        const url = (item.address ?? '').trim();
        if (!url || !isValidSourceUrl(url)) continue;
        const key = `${isAllowlist ? 'allow' : 'block'}:${url.toLowerCase()}`;
        if (seenUrls.has(key)) continue;
        seenUrls.add(key);
        sources.push({
          label: inferLabelFromUrl(url, item.comment),
          url,
          enabled: true,
          category: isAllowlist ? 'Personalizzata' : 'Privacy e Tracker',
          listType: isAllowlist ? 'allow' : 'block',
          estimatedEntries:
            typeof item.number === 'number' && item.number > 0
              ? item.number
              : isAllowlist
                ? 2500
                : 35000
        });
      }
    } catch {
      warnings.push('Risposta JSON /api/lists di Pi-hole v6 non valida.');
    }
  }

  if (syncCustomDomains && domainsJsonText && domainsJsonText.trim()) {
    try {
      const parsed = JSON.parse(domainsJsonText) as {
        domains?: Array<{
          domain?: string;
          type?: string;
          kind?: string;
          enabled?: boolean | number | string;
        }>;
      };
      for (const item of parsed.domains ?? []) {
        if (!isPiHoleEntryEnabled(item.enabled)) continue;
        const rawDomain = (item.domain ?? '').trim();
        if (!rawDomain) continue;
        const cleaned = cleanPiHoleDomainToken(rawDomain, item.kind === 'regex');
        if (!cleaned || !isValidDomainPattern(cleaned)) continue;
        if (item.type?.toLowerCase() === 'allow') {
          allowed.add(cleaned);
        } else {
          blocked.add(cleaned);
        }
      }
    } catch {
      warnings.push('Risposta JSON /api/domains di Pi-hole v6 non valida.');
    }
  }

  return {
    format: 'pihole-teleporter',
    formatLabel: 'Auto-Sync Pi-hole v6 API',
    sources,
    blocked: Array.from(blocked),
    allowed: Array.from(allowed),
    redirections: [],
    warnings
  };
}

/**
 * Parses Pi-hole v5 API payload from GET /admin/api.php?list=...&auth=TOKEN
 * Supports { data: [{ type: 0|1|2|3, domain, enabled }] } or { adlists: [...], data: [...] }.
 */
export function parsePiHoleV5Response(
  rawJson: string,
  options: { syncAdlists?: boolean; syncCustomDomains?: boolean } = {}
): ParsedImportBundle {
  const syncAdlists = options.syncAdlists ?? true;
  const syncCustomDomains = options.syncCustomDomains ?? true;
  const sources: ParsedSourceCandidate[] = [];
  const blocked = new Set<string>();
  const allowed = new Set<string>();
  const warnings: string[] = [];
  const seenUrls = new Set<string>();

  try {
    const parsed = JSON.parse(rawJson) as {
      adlists?: Array<{ address?: string; enabled?: boolean | number; comment?: string }>;
      data?: Array<{ type?: number; domain?: string; enabled?: number | boolean }>;
    };

    if (syncAdlists) {
      for (const item of parsed.adlists ?? []) {
        if (!isPiHoleEntryEnabled(item.enabled)) continue;
        const url = (item.address ?? '').trim();
        if (!url || !isValidSourceUrl(url)) continue;
        const key = url.toLowerCase();
        if (seenUrls.has(key)) continue;
        seenUrls.add(key);
        sources.push({
          label: inferLabelFromUrl(url, item.comment),
          url,
          enabled: true,
          category: 'Privacy e Tracker',
          estimatedEntries: 28000
        });
      }
    }

    if (syncCustomDomains) {
      for (const row of parsed.data ?? []) {
        if (!isPiHoleEntryEnabled(row.enabled)) continue;
        const isRegex = row.type === 2 || row.type === 3;
        const host = cleanPiHoleDomainToken(row.domain ?? '', isRegex);
        if (!host || !isValidDomainPattern(host)) continue;
        // Pi-hole v5 types: 0 = exact allow, 1 = exact deny, 2 = regex allow, 3 = regex deny
        if (row.type === 0 || row.type === 2) {
          allowed.add(host);
        } else {
          blocked.add(host);
        }
      }
    }
  } catch {
    warnings.push('Risposta JSON Pi-hole v5 API non valida.');
  }

  return {
    format: 'pihole-teleporter',
    formatLabel: 'Auto-Sync Pi-hole v5 API',
    sources,
    blocked: Array.from(blocked),
    allowed: Array.from(allowed),
    redirections: [],
    warnings
  };
}

/**
 * Generates a realistic Pi-hole sync bundle for Web Studio testing when the browser
 * cannot directly reach a private LAN Pi-hole (192.168.x.x / pi.hole) due to browser
 * CORS / HTTPS mixed-content restrictions. On the real OnePlus 15 Android APK,
 * PiHoleSyncManager.kt + PiHoleSyncWorker.kt connect natively over LAN/VPN via OkHttp.
 */
export function buildPiHoleStudioPreviewBundle(settings: PiHoleSyncSettings): ParsedImportBundle {
  const sampleV6Lists = JSON.stringify({
    lists: [
      {
        address: 'https://v.firebog.net/hosts/Easyprivacy.txt',
        enabled: true,
        type: 'block',
        comment: 'Pi-hole · Firebog EasyPrivacy',
        number: 51400
      },
      {
        address: 'https://big.oisd.nl/domainswild',
        enabled: true,
        type: 'block',
        comment: 'Pi-hole · OISD Big Wildcard',
        number: 412000
      }
    ]
  });

  const sampleV6Domains = JSON.stringify({
    domains: [
      { domain: 'metrics.pihole-lan.example', type: 'deny', kind: 'exact', enabled: true },
      { domain: 'telemetry.smarttv.local', type: 'deny', kind: 'exact', enabled: true },
      { domain: 'homeassistant.local', type: 'allow', kind: 'exact', enabled: true }
    ]
  });

  const bundle = parsePiHoleV6Responses(sampleV6Lists, sampleV6Domains, {
    syncAdlists: settings.syncAdlists,
    syncCustomDomains: settings.syncCustomDomains
  });

  return {
    ...bundle,
    formatLabel:
      settings.apiVersion === 'v6'
        ? 'Pi-hole v6 REST API'
        : settings.apiVersion === 'v5'
          ? 'Pi-hole v5 API'
          : 'URL Pi-hole personalizzato'
  };
}

export interface PiHoleV6PushPayload {
  endpointPath: '/api/domains/allow/exact' | '/api/domains/deny/exact';
  body: {
    domain: string;
    comment: string;
    enabled: boolean;
  };
}

export interface PiHoleV5PushQuery {
  list: 'white' | 'black';
  domain: string;
  queryString: string;
}

export function queuePiHoleOutboundChange(
  current: PiHolePendingChange[],
  rawHost: string,
  action: PiHolePushAction,
  source: 'phone_log' | 'custom_rule' = 'phone_log',
  nowLabel: string = new Date().toTimeString().slice(0, 5)
): PiHolePendingChange[] {
  const host = normalizeDomain(rawHost).replace(/^\*\./, '');
  if (!host || !isValidDomainPattern(host)) return current;
  const filtered = current.filter((item) => item.host.toLowerCase() !== host.toLowerCase());
  return [
    {
      id: `pq-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      host,
      action,
      createdAt: nowLabel,
      source
    },
    ...filtered
  ].slice(0, 60);
}

export function removePiHoleOutboundChange(
  current: PiHolePendingChange[],
  idOrHost: string
): PiHolePendingChange[] {
  const needle = idOrHost.trim().toLowerCase();
  return current.filter(
    (item) => item.id.toLowerCase() !== needle && item.host.toLowerCase() !== needle
  );
}

export function buildPiHoleV6PushPayloads(changes: PiHolePendingChange[]): PiHoleV6PushPayload[] {
  return changes.map((item) => ({
    endpointPath: item.action === 'allow' ? '/api/domains/allow/exact' : '/api/domains/deny/exact',
    body: {
      domain: item.host,
      comment: 'NextShield OnePlus 15',
      enabled: true
    }
  }));
}

export function buildPiHoleV5PushQueries(changes: PiHolePendingChange[]): PiHoleV5PushQuery[] {
  return changes.map((item) => {
    const list = item.action === 'allow' ? 'white' : 'black';
    return {
      list,
      domain: item.host,
      queryString: `/admin/api.php?list=${list}&add=${encodeURIComponent(item.host)}`
    };
  });
}

export function applyPiHolePushSuccess(
  settings: PiHoleSyncSettings,
  nowLabel: string = new Date().toTimeString().slice(0, 5)
): PiHoleSyncSettings {
  const count = settings.pendingOutboundChanges.length;
  if (count === 0) return settings;
  const allowCount = settings.pendingOutboundChanges.filter((c) => c.action === 'allow').length;
  const denyCount = count - allowCount;
  const apiTag = settings.apiVersion === 'v5' ? 'Pi-hole v5' : 'Pi-hole v6';
  const summary = `Inviate ${count} ${count === 1 ? 'regola' : 'regole'} a ${apiTag} (+${allowCount} Consenti, +${denyCount} Blocca)`;

  return {
    ...settings,
    lastSyncedAt: nowLabel,
    lastSyncSummary: summary,
    pendingOutboundChanges: [],
    syncHistory: [
      {
        id: `sh-push-${Date.now()}`,
        timestamp: nowLabel,
        direction: 'push' as const,
        summary,
        count,
        success: true
      },
      ...(settings.syncHistory ?? [])
    ].slice(0, 12)
  };
}

