import type {
  AntiPhishingInspectionResult,
  AntiPhishingSettings,
  AntiPhishingThreatEvent
} from './types';

export interface ProtectedBrandEntry {
  id: string;
  label: string;
  officialDomain: string;
  aliases: string[];
  sector: 'Banche' | 'Corrieri & Poste' | 'PA & SPID' | 'Tech & Pagamenti';
}

export interface AntiPhishingFeedSpec {
  id: string;
  name: string;
  url: string;
  description: string;
  entryCount: number;
  category: 'NRD' | 'Phishing' | 'Malware';
}

export const ANTI_PHISHING_THREAT_FEEDS: AntiPhishingFeedSpec[] = [
  {
    id: 'hagezi_tif',
    name: 'HaGeZi Threat Intelligence Feeds (TIF)',
    url: 'https://cdn.jsdelivr.net/gh/hagezi/dns-blocklists@latest/hosts/tif.mini.txt',
    description: 'Malware, phishing attivo, criptojacking e domini truffa verificati ogni 6 ore.',
    entryCount: 118400,
    category: 'Phishing'
  },
  {
    id: 'nrd_30d',
    name: 'NRD 30-Day Newly Registered Domains',
    url: 'https://cdn.jsdelivr.net/gh/hagezi/dns-blocklists@latest/hosts/tif.txt',
    description: 'Blocca domini registrati negli ultimi 30 giorni usati in campagne SMS/WhatsApp.',
    entryCount: 245000,
    category: 'NRD'
  },
  {
    id: 'phishing_army_it',
    name: 'Phishing Army Extended (Banche & Corrieri EU)',
    url: 'https://phishing.army/download/phishing_army_blocklist_extended.txt',
    description: 'Lista ad alta precisione contro finti portali bancari, corrieri e pagamenti.',
    entryCount: 42800,
    category: 'Phishing'
  }
];

export const PROTECTED_BRAND_CATALOG: ProtectedBrandEntry[] = [
  {
    id: 'poste',
    label: 'Poste Italiane',
    officialDomain: 'poste.it',
    aliases: ['poste', 'posteitaliane', 'postepay', 'posteid'],
    sector: 'Corrieri & Poste'
  },
  {
    id: 'intesa',
    label: 'Intesa Sanpaolo',
    officialDomain: 'intesasanpaolo.com',
    aliases: ['intesasanpaolo', 'intesa', 'sanpaolo', 'isybank'],
    sector: 'Banche'
  },
  {
    id: 'unicredit',
    label: 'UniCredit',
    officialDomain: 'unicredit.it',
    aliases: ['unicredit', 'buddybank'],
    sector: 'Banche'
  },
  {
    id: 'fineco',
    label: 'FinecoBank',
    officialDomain: 'finecobank.com',
    aliases: ['fineco', 'finecobank'],
    sector: 'Banche'
  },
  {
    id: 'revolut',
    label: 'Revolut',
    officialDomain: 'revolut.com',
    aliases: ['revolut'],
    sector: 'Banche'
  },
  {
    id: 'nexi',
    label: 'Nexi',
    officialDomain: 'nexi.it',
    aliases: ['nexi', 'cartasi'],
    sector: 'Banche'
  },
  {
    id: 'bnl',
    label: 'BNL BNP Paribas',
    officialDomain: 'bnl.it',
    aliases: ['bnl', 'hellobank'],
    sector: 'Banche'
  },
  {
    id: 'bper',
    label: 'BPER Banca',
    officialDomain: 'bper.it',
    aliases: ['bper', 'bperbanca'],
    sector: 'Banche'
  },
  {
    id: 'mediolanum',
    label: 'Banca Mediolanum',
    officialDomain: 'bancamediolanum.it',
    aliases: ['mediolanum', 'bancamediolanum'],
    sector: 'Banche'
  },
  {
    id: 'ing',
    label: 'ING Italia',
    officialDomain: 'ing.it',
    aliases: ['ingdirect', 'contoarancio'],
    sector: 'Banche'
  },
  {
    id: 'brt',
    label: 'BRT Bartolini',
    officialDomain: 'brt.it',
    aliases: ['brt', 'bartolini'],
    sector: 'Corrieri & Poste'
  },
  {
    id: 'gls',
    label: 'GLS Italy',
    officialDomain: 'gls-italy.com',
    aliases: ['gls', 'glsitaly'],
    sector: 'Corrieri & Poste'
  },
  {
    id: 'dhl',
    label: 'DHL Express',
    officialDomain: 'dhl.com',
    aliases: ['dhl', 'dhlexpress'],
    sector: 'Corrieri & Poste'
  },
  {
    id: 'ups',
    label: 'UPS',
    officialDomain: 'ups.com',
    aliases: ['upsparcel', 'upsdelivery'],
    sector: 'Corrieri & Poste'
  },
  {
    id: 'inpost',
    label: 'InPost',
    officialDomain: 'inpost.it',
    aliases: ['inpost'],
    sector: 'Corrieri & Poste'
  },
  {
    id: 'inps',
    label: 'INPS',
    officialDomain: 'inps.it',
    aliases: ['inps'],
    sector: 'PA & SPID'
  },
  {
    id: 'agenziaentrate',
    label: 'Agenzia delle Entrate',
    officialDomain: 'agenziaentrate.gov.it',
    aliases: ['agenziaentrate', 'agenziaentrateit', 'fisconline'],
    sector: 'PA & SPID'
  },
  {
    id: 'pagopa',
    label: 'pagoPA / App IO',
    officialDomain: 'pagopa.it',
    aliases: ['pagopa', 'appio'],
    sector: 'PA & SPID'
  },
  {
    id: 'spid',
    label: 'SPID / ArubaID',
    officialDomain: 'spid.gov.it',
    aliases: ['spid', 'arubaid', 'infocert'],
    sector: 'PA & SPID'
  },
  {
    id: 'paypal',
    label: 'PayPal',
    officialDomain: 'paypal.com',
    aliases: ['paypal'],
    sector: 'Tech & Pagamenti'
  },
  {
    id: 'amazon',
    label: 'Amazon',
    officialDomain: 'amazon.it',
    aliases: ['amazon', 'amzn'],
    sector: 'Tech & Pagamenti'
  },
  {
    id: 'apple',
    label: 'Apple / iCloud',
    officialDomain: 'apple.com',
    aliases: ['apple', 'icloud', 'appleid'],
    sector: 'Tech & Pagamenti'
  },
  {
    id: 'whatsapp',
    label: 'WhatsApp',
    officialDomain: 'whatsapp.com',
    aliases: ['whatsapp'],
    sector: 'Tech & Pagamenti'
  },
  {
    id: 'netflix',
    label: 'Netflix',
    officialDomain: 'netflix.com',
    aliases: ['netflix'],
    sector: 'Tech & Pagamenti'
  }
];

const OFFICIAL_PARTNER_DOMAINS: Record<string, string> = {
  'amazonaws.com': 'Amazon AWS',
  'cloudfront.net': 'Amazon CloudFront',
  'amazon.com': 'Amazon',
  'amazon.co.uk': 'Amazon UK',
  'amazon.de': 'Amazon DE',
  'amazon.fr': 'Amazon FR',
  'amazon.es': 'Amazon ES',
  'cdn-apple.com': 'Apple CDN',
  'apple-cloudkit.com': 'Apple iCloud',
  'apple-dns.net': 'Apple DNS',
  'icloud.com': 'Apple iCloud',
  'paypalobjects.com': 'PayPal CDN',
  'braintreegateway.com': 'PayPal Braintree',
  'whatsapp.net': 'WhatsApp',
  'nflxvideo.net': 'Netflix Video',
  'nflximg.net': 'Netflix Media',
  'nflxso.net': 'Netflix CDN',
  'revolut.me': 'Revolut',
  'fineco.it': 'FinecoBank'
};

const BENIGN_TYPO_EXCLUSIONS = new Set([
  'post',
  'posts',
  'paste',
  'porte',
  'piste',
  'coste',
  'foste',
  'next',
  'apply',
  'peer',
  'beer',
  'spin',
  'paid',
  'said',
  'ips'
]);

const HIGH_RISK_TLDS = new Set([
  'xyz',
  'top',
  'click',
  'icu',
  'buzz',
  'tk',
  'ml',
  'ga',
  'cf',
  'gq',
  'zip',
  'mov',
  'loan',
  'work',
  'rest',
  'shop',
  'online',
  'site',
  'live',
  'cfd',
  'sbs',
  'quest',
  'vip',
  'monster'
]);

const COMMERCIAL_GENERAL_TLDS = new Set(['shop', 'online', 'site', 'live']);

const PHISHING_LURE_KEYWORDS = [
  'verifica',
  'consegna',
  'pacco',
  'spedizione',
  'svincolo',
  'sblocco',
  'sospeso',
  'bloccato',
  'rimborso',
  'sicurezza',
  'accesso',
  'login',
  'conto',
  'alert',
  'urgent',
  'fattura',
  'bonus',
  'premio',
  'rinnovo',
  'update',
  'secure',
  'verify',
  'confirm',
  'wallet',
  'supporto',
  'assistenza',
  'carta',
  'giacenza'
];

const URL_SHORTENER_DOMAINS = new Set([
  'bit.ly',
  'tinyurl.com',
  'cutt.ly',
  'rb.gy',
  'shorturl.at',
  'is.gd',
  'rebrand.ly',
  'tiny.cc',
  'ow.ly',
  't.ly'
]);

// Known NRD (< 30d) sample index with simulated age in days for deterministic offline evaluation
const KNOWN_NRD_SAMPLE_AGES: Record<string, number> = {
  'poste-consegna-pacco.xyz': 0.2,
  'intesa-sanpaolo-verifica.top': 2,
  'brt-svincolo-spedizione.click': 6,
  'inps-rimborso-2026.online': 1,
  'unicredit-alert-sicurezza.icu': 4,
  'gls-giacenza-pacco.shop': 9,
  'nexi-sblocco-carta.xyz': 3,
  'pagopa-multa-urgente.top': 11,
  'paypal-verify-account.cfd': 18,
  'amazon-premio-fedelta.buzz': 24
};

const CONFUSABLE_MAP: Record<string, string> = {
  '\u0430': 'a', // Cyrillic а
  '\u0435': 'e', // Cyrillic е
  '\u043e': 'o', // Cyrillic о
  '\u0440': 'p', // Cyrillic р
  '\u0441': 'c', // Cyrillic с
  '\u0445': 'x', // Cyrillic х
  '\u0456': 'i', // Cyrillic і
  '\u0443': 'y', // Cyrillic у
  '0': 'o',
  '1': 'i',
  '3': 'e',
  '4': 'a',
  '5': 's',
  '7': 't'
};

export interface AntiPhishingTestPreset {
  id: string;
  label: string;
  input: string;
  channel: AntiPhishingThreatEvent['sourceChannel'];
}

export const ANTI_PHISHING_TEST_PRESETS: AntiPhishingTestPreset[] = [
  {
    id: 'preset-poste-sms',
    label: 'Finto SMS Poste (NRD)',
    input: 'PosteInfo: il tuo pacco è in giacenza. Conferma indirizzo su https://poste-consegna-pacco.xyz/track',
    channel: 'SMS / Share Sheet'
  },
  {
    id: 'preset-intesa',
    label: 'Finta Banca Intesa',
    input: 'intesa-sanpaolo-verifica.top',
    channel: 'WhatsApp'
  },
  {
    id: 'preset-revolut-typo',
    label: 'Typosquatting Revolut',
    input: 'revo1ut-sicurezza.com',
    channel: 'Browser'
  },
  {
    id: 'preset-homograph',
    label: 'Omografo Punycode',
    input: 'xn--pste-4qa.it',
    channel: 'DNS-VPN'
  },
  {
    id: 'preset-safe-poste',
    label: 'Sito Ufficiale (Sicuro)',
    input: 'https://www.poste.it/cerca/index.html',
    channel: 'Browser'
  }
];

const SIMULATED_PHISHING_POOL: Omit<AntiPhishingThreatEvent, 'id' | 'timestampLabel'>[] = [
  {
    domain: 'inps-rimborso-2026.online',
    category: 'nrd',
    impersonatedBrand: 'inps.it',
    domainAgeLabel: 'Creato 1 giorno fa (NRD)',
    riskScore: 97,
    reason: 'Dominio NRD (< 30g) che imita inps.it con esca "rimborso"',
    sourceChannel: 'SMS / Share Sheet'
  },
  {
    domain: 'unicredit-alert-sicurezza.icu',
    category: 'typosquatting',
    impersonatedBrand: 'unicredit.it',
    domainAgeLabel: 'Creato 4 giorni fa (NRD)',
    riskScore: 96,
    reason: 'Imitazione bancaria unicredit.it su TLD .icu con esca "alert/sicurezza"',
    sourceChannel: 'WhatsApp'
  },
  {
    domain: 'nexi-sblocco-carta.xyz',
    category: 'phishing_lure',
    impersonatedBrand: 'nexi.it',
    domainAgeLabel: 'Creato 3 giorni fa (NRD)',
    riskScore: 95,
    reason: 'Truffa carta di credito: imita nexi.it con esca "sblocco/carta"',
    sourceChannel: 'SMS / Share Sheet'
  },
  {
    domain: 'xn--pste-4qa.it',
    category: 'homograph',
    impersonatedBrand: 'poste.it',
    domainAgeLabel: 'Punycode IDN rilevato',
    riskScore: 93,
    reason: 'Attacco omografo Punycode/IDN potenzialmente ingannevole',
    sourceChannel: 'Browser'
  },
  {
    domain: 'gls-giacenza-pacco.shop',
    category: 'nrd',
    impersonatedBrand: 'gls-italy.com',
    domainAgeLabel: 'Creato 9 giorni fa (NRD)',
    riskScore: 94,
    reason: 'Dominio NRD (< 30g) che imita gls-italy.com con esca "giacenza/pacco"',
    sourceChannel: 'DNS-VPN'
  }
];

export function defangDomain(domain: string): string {
  const idx = domain.lastIndexOf('.');
  if (idx <= 0) return domain;
  return `${domain.slice(0, idx)}[.]${domain.slice(idx + 1)}`;
}

/**
 * Extracts a clean lowercase hostname from either a bare domain, a defanged domain
 * (e.g. poste-consegna[.]xyz), a full URL, or an entire pasted SMS/WhatsApp message.
 */
export function extractDomainFromRawInput(rawInput: string): string {
  const refanged = rawInput
    .trim()
    .replace(/\[\.\]/g, '.')
    .replace(/\(\.\)/g, '.')
    .replace(/hxxps?:\/\//gi, 'https://');

  if (!refanged) return '';

  const urlMatch = refanged.match(/https?:\/\/([^\s/?#]+)/i);
  let candidate = urlMatch?.[1] ?? '';

  if (!candidate) {
    const domainTokenMatch = refanged.match(
      /\b((?:xn--)?[a-z0-9\u0400-\u04ff](?:[a-z0-9\u0400-\u04ff-]{0,61}[a-z0-9\u0400-\u04ff])?(?:\.(?:xn--)?[a-z0-9\u0400-\u04ff](?:[a-z0-9\u0400-\u04ff-]{0,61}[a-z0-9\u0400-\u04ff])?)+)\b/i
    );
    candidate = domainTokenMatch?.[1] ?? refanged;
  }

  candidate = candidate
    .toLowerCase()
    .replace(/^https?:\/\//, '')
    .split('/')[0]
    .split('?')[0]
    .split('#')[0]
    .replace(/:\d+$/, '')
    .replace(/^\.+|\.+$/g, '')
    .replace(/^www\./, '');

  return candidate.includes('.') && !/\s/.test(candidate) ? candidate : '';
}

export function foldConfusables(input: string): string {
  let out = '';
  for (const ch of input.toLowerCase()) {
    out += CONFUSABLE_MAP[ch] ?? ch;
  }
  return out.replace(/rn/g, 'm').replace(/vv/g, 'w');
}

export function damerauLevenshtein(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;

  const dp: number[][] = Array.from({ length: m + 1 }, () => new Array<number>(n + 1).fill(0));
  for (let i = 0; i <= m; i += 1) dp[i][0] = i;
  for (let j = 0; j <= n; j += 1) dp[0][j] = j;

  for (let i = 1; i <= m; i += 1) {
    for (let j = 1; j <= n; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        dp[i][j] = Math.min(dp[i][j], dp[i - 2][j - 2] + 1);
      }
    }
  }
  return dp[m][n];
}

function getEffectiveBrandCatalog(customBrands: string[]): ProtectedBrandEntry[] {
  const customEntries: ProtectedBrandEntry[] = customBrands
    .map((raw) => extractDomainFromRawInput(raw))
    .filter((d) => d.includes('.'))
    .map((domain) => {
      const baseLabel = domain.split('.')[0] ?? domain;
      return {
        id: `custom-${domain}`,
        label: domain,
        officialDomain: domain,
        aliases: [baseLabel],
        sector: 'Banche' as const
      };
    });
  return [...PROTECTED_BRAND_CATALOG, ...customEntries];
}

function isOfficialDomainMatch(domain: string, officialDomain: string): boolean {
  const cleanOfficial = officialDomain.toLowerCase().replace(/^www\./, '');
  if (domain === cleanOfficial || domain.endsWith(`.${cleanOfficial}`)) return true;
  // Also allow alternate regional TLD for multi-TLD global tech brands (e.g. amazon.com / amazon.it)
  const globalMultiTldBases = ['amazon', 'google', 'apple', 'paypal', 'dhl', 'ups', 'netflix'];
  const base = cleanOfficial.split('.')[0];
  if (globalMultiTldBases.includes(base)) {
    const parts = domain.split('.');
    const sld = parts.length >= 2 ? parts[parts.length - 2] : '';
    const tld = parts[parts.length - 1] ?? '';
    const trustedTlds = new Set(['com', 'it', 'eu', 'org', 'net', 'de', 'fr', 'co', 'uk']);
    if (sld === base && trustedTlds.has(tld)) return true;
  }
  return false;
}

function hasMixedOrNonAsciiScript(domain: string): boolean {
  return /[\u0400-\u04ff]/.test(domain) || domain.split('.').some((label) => label.startsWith('xn--'));
}

function formatAgeDays(ageDays: number): string {
  if (ageDays < 1) {
    const hours = Math.max(1, Math.round(ageDays * 24));
    return `Creato ${hours} ore fa (NRD)`;
  }
  const rounded = Math.round(ageDays);
  return rounded === 1 ? 'Creato 1 giorno fa (NRD)' : `Creato ${rounded} giorni fa (NRD)`;
}

/**
 * Inspects any domain, URL, or pasted SMS message against NextShield's Anti-Phishing,
 * Typosquatting, Homograph/Punycode, and Newly Registered Domain (NRD) engine.
 */
export function inspectPhishingInput(
  rawInput: string,
  settings: AntiPhishingSettings
): AntiPhishingInspectionResult {
  const domain = extractDomainFromRawInput(rawInput);
  if (!domain || !domain.includes('.')) {
    return {
      input: rawInput,
      domain,
      defangedDomain: domain,
      verdict: 'safe',
      category: 'safe',
      riskScore: 0,
      impersonatedBrand: null,
      domainAgeLabel: null,
      reason: 'Inserisci un dominio o incolla un SMS contenente un link da verificare.',
      matchedSignals: []
    };
  }

  const defanged = defangDomain(domain);

  if (!settings.enabled) {
    return {
      input: rawInput,
      domain,
      defangedDomain: defanged,
      verdict: 'safe',
      category: 'safe',
      riskScore: 0,
      impersonatedBrand: null,
      domainAgeLabel: null,
      reason: 'Scudo Anti-Phishing disattivato',
      matchedSignals: []
    };
  }

  // User-trusted domain override
  const isTrusted = settings.trustedDomains.some(
    (trusted) => domain === trusted || domain.endsWith(`.${trusted}`)
  );
  if (isTrusted) {
    return {
      input: rawInput,
      domain,
      defangedDomain: defanged,
      verdict: 'safe',
      category: 'safe',
      riskScore: 0,
      impersonatedBrand: null,
      domainAgeLabel: null,
      reason: 'Dominio contrassegnato come sicuro dall’utente',
      matchedSignals: ['Eccezione Anti-Phishing'],
      whitelisted: true
    };
  }

  const catalog = getEffectiveBrandCatalog(settings.customProtectedBrands);

  // Fast-path: legitimate official brand domain, partner CDN, or subdomain
  const officialBrand = catalog.find((b) => isOfficialDomainMatch(domain, b.officialDomain));
  if (officialBrand && !hasMixedOrNonAsciiScript(domain)) {
    return {
      input: rawInput,
      domain,
      defangedDomain: defanged,
      verdict: 'safe',
      category: 'safe',
      riskScore: 0,
      impersonatedBrand: null,
      domainAgeLabel: 'Dominio ufficiale verificato',
      reason: `Dominio legittimo di ${officialBrand.label} (${officialBrand.officialDomain})`,
      matchedSignals: [`Verificato: ${officialBrand.officialDomain}`]
    };
  }

  const partnerMatch = Object.entries(OFFICIAL_PARTNER_DOMAINS).find(([partnerDomain]) =>
    isOfficialDomainMatch(domain, partnerDomain)
  );
  if (partnerMatch && !hasMixedOrNonAsciiScript(domain)) {
    const [partnerDomain, partnerLabel] = partnerMatch;
    return {
      input: rawInput,
      domain,
      defangedDomain: defanged,
      verdict: 'safe',
      category: 'safe',
      riskScore: 0,
      impersonatedBrand: null,
      domainAgeLabel: 'Dominio ufficiale / CDN verificato',
      reason: `Infrastruttura legittima di ${partnerLabel} (${partnerDomain})`,
      matchedSignals: [`CDN/Partner verificato: ${partnerDomain}`]
    };
  }

  const labels = domain.split('.');
  const tld = labels[labels.length - 1] ?? '';
  const sld = labels.length >= 2 ? labels[labels.length - 2] ?? '' : labels[0] ?? '';
  const hostBody = labels.slice(0, -1).join('.');
  const tokens = hostBody
    .split(/[.-]+/)
    .map((t) => t.trim())
    .filter(Boolean);
  const foldedTokens = tokens.map((t) => foldConfusables(t));
  const sldTokens = sld
    .split('-')
    .map((t) => foldConfusables(t.trim()))
    .filter(Boolean);
  const foldedBody = foldConfusables(hostBody.replace(/[.-]/g, ''));

  const signals: string[] = [];
  let riskScore = 0;
  let impersonatedBrand: string | null = null;
  let domainAgeLabel: string | null = null;
  let primaryCategory: AntiPhishingInspectionResult['category'] = 'safe';

  // 1. Homograph / Punycode IDN detection
  const hasHomograph = hasMixedOrNonAsciiScript(domain);
  if (settings.blockHomographs && hasHomograph) {
    riskScore = Math.max(riskScore, 92);
    primaryCategory = 'homograph';
    domainAgeLabel = 'Punycode / IDN sospetto';
    signals.push('Caratteri omografi o prefisso Punycode (xn--) rilevati');
    // Check if stripped punycode/confusable resembles a protected brand
    const strippedPuny = hostBody.replace(/^xn--/, '').split('-')[0] ?? '';
    const foldedPuny = foldConfusables(strippedPuny);
    for (const brand of catalog) {
      if (
        brand.aliases.some(
          (alias) =>
            alias.length >= 4 &&
            (foldedPuny.includes(alias) || damerauLevenshtein(foldedPuny, alias) <= 2)
        )
      ) {
        impersonatedBrand = brand.officialDomain;
        signals.push(`Possibile imitazione omografa di ${brand.officialDomain}`);
        break;
      }
    }
  }

  // 2. Known NRD (< nrdWindowDays) check
  const knownAgeDays = KNOWN_NRD_SAMPLE_AGES[domain];
  if (settings.blockNrd && knownAgeDays !== undefined && knownAgeDays <= settings.nrdWindowDays) {
    riskScore = Math.max(riskScore, 94);
    if (primaryCategory === 'safe') primaryCategory = 'nrd';
    domainAgeLabel = formatAgeDays(knownAgeDays);
    signals.push(`Dominio appena registrato (< ${settings.nrdWindowDays}g)`);
  }

  // 3. Typosquatting & brand-token impersonation check
  const matchedLures = PHISHING_LURE_KEYWORDS.filter(
    (kw) => tokens.includes(kw) || hostBody.includes(kw)
  );
  const isHighRiskTld = HIGH_RISK_TLDS.has(tld);

  if (settings.blockTyposquatting) {
    for (const brand of catalog) {
      if (isOfficialDomainMatch(domain, brand.officialDomain)) continue;

      let matchedBrand = false;
      let matchKind = '';

      for (const alias of brand.aliases) {
        // Exact alias embedded as a token (e.g., poste-consegna-pacco.xyz, brt-svincolo.click)
        if (tokens.includes(alias) || foldedTokens.includes(alias)) {
          matchedBrand = true;
          matchKind = `Contiene il marchio "${alias}" fuori dal dominio ufficiale`;
          break;
        }
        // Multi-word brand joined or separated (e.g., intesa + sanpaolo)
        if (alias.length >= 5 && foldedBody.includes(alias)) {
          matchedBrand = true;
          matchKind = `Imita il nome "${alias}"`;
          break;
        }
        // Damerau-Levenshtein typosquatting strictly on SLD tokens (prevents false positives on subdomains like posts.reddit.com)
        if (alias.length >= 5) {
          for (const tok of sldTokens) {
            if (tok.length < 4 || BENIGN_TYPO_EXCLUSIONS.has(tok)) continue;
            const dist = damerauLevenshtein(tok, alias);
            const maxDist = alias.length >= 7 ? 2 : 1;
            if (dist > 0 && dist <= maxDist) {
              matchedBrand = true;
              matchKind = `Typosquatting rilevato ("${tok}" ≈ "${alias}")`;
              break;
            }
          }
          if (matchedBrand) break;
        }
      }

      if (matchedBrand) {
        impersonatedBrand = brand.officialDomain;
        signals.push(`${matchKind} (ufficiale: ${brand.officialDomain})`);
        const scoreBoost = 82 + (matchedLures.length > 0 ? 12 : 0) + (isHighRiskTld ? 5 : 0);
        riskScore = Math.max(riskScore, Math.min(99, scoreBoost));
        if (primaryCategory === 'safe') {
          primaryCategory = matchedLures.length > 0 && isHighRiskTld ? 'phishing_lure' : 'typosquatting';
        }
        break;
      }
    }
  }

  // 4. Heuristic NRD / Lure on disposable high-risk TLDs
  // Commercial general TLDs (.shop/.online/.site/.live) require an impersonated brand to avoid false positives on normal sites.
  const canApplyHeuristicTld =
    isHighRiskTld &&
    matchedLures.length > 0 &&
    (!COMMERCIAL_GENERAL_TLDS.has(tld) || impersonatedBrand !== null);
  if (canApplyHeuristicTld) {
    signals.push(`TLD ad alto rischio (.${tld}) + parole esca (${matchedLures.slice(0, 3).join(', ')})`);
    const heuristicScore = matchedLures.length >= 2 ? 90 : 78;
    riskScore = Math.max(riskScore, heuristicScore);
    if (settings.blockNrd && !domainAgeLabel) {
      domainAgeLabel = `Sospetto NRD (< ${settings.nrdWindowDays}g) su .${tld}`;
    }
    if (primaryCategory === 'safe') {
      primaryCategory = settings.blockNrd ? 'nrd' : 'phishing_lure';
    }
  }

  // 5. URL Shortener warning (common in SMS phishing)
  if (settings.warnShorteners && URL_SHORTENER_DOMAINS.has(domain)) {
    signals.push('Link abbreviato (shortener) spesso usato negli SMS di phishing');
    return {
      input: rawInput,
      domain,
      defangedDomain: defanged,
      verdict: 'warning',
      category: 'shortener',
      riskScore: 55,
      impersonatedBrand: null,
      domainAgeLabel: 'Shortener · destinazione nascosta',
      reason: 'Link abbreviato rilevato: verifica la destinazione reale prima di inserire credenziali.',
      matchedSignals: signals
    };
  }

  if (riskScore >= 75) {
    const reasonParts: string[] = [];
    if (primaryCategory === 'homograph') {
      reasonParts.push('Attacco omografo Punycode/IDN');
    } else if (primaryCategory === 'nrd') {
      reasonParts.push(`Dominio appena creato (< ${settings.nrdWindowDays}g)`);
    } else if (primaryCategory === 'phishing_lure') {
      reasonParts.push('Esca phishing su TLD a rischio');
    } else {
      reasonParts.push('Typosquatting / sito clone');
    }
    if (impersonatedBrand) {
      reasonParts.push(`imita ${impersonatedBrand}`);
    }
    if (matchedLures.length > 0) {
      reasonParts.push(`esca "${matchedLures.slice(0, 2).join('/')}"`);
    }

    return {
      input: rawInput,
      domain,
      defangedDomain: defanged,
      verdict: 'blocked',
      category: primaryCategory,
      riskScore,
      impersonatedBrand,
      domainAgeLabel,
      reason: reasonParts.join(' · '),
      matchedSignals: signals
    };
  }

  return {
    input: rawInput,
    domain,
    defangedDomain: defanged,
    verdict: 'safe',
    category: 'safe',
    riskScore,
    impersonatedBrand: null,
    domainAgeLabel: 'Nessuna anomalia NRD o phishing',
    reason: 'Nessun segnale di phishing, typosquatting o dominio appena creato rilevato.',
    matchedSignals: signals.length > 0 ? signals : ['Controllo NRD & Typosquatting superato']
  };
}

export function createSimulatedPhishingThreat(
  cursor: number
): AntiPhishingThreatEvent {
  const seed = SIMULATED_PHISHING_POOL[cursor % SIMULATED_PHISHING_POOL.length];
  const now = new Date();
  const timeLabel = `Oggi ${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
  return {
    ...seed,
    id: `phish-sim-${Date.now()}-${cursor}`,
    timestampLabel: timeLabel
  };
}

export function getAntiPhishingProtectedFeedDomainsCount(settings: AntiPhishingSettings): number {
  return ANTI_PHISHING_THREAT_FEEDS.filter((f) => settings.enabledFeedIds.includes(f.id)).reduce(
    (sum, f) => sum + f.entryCount,
    0
  );
}
