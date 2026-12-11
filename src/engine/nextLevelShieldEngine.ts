import { inspectPhishingInput } from './antiPhishingEngine';
import { cleanTrackingUrl } from './nextGenShieldEngine';
import type {
  AdAwayConfig,
  AppFirewallMode,
  AppPrivacyGrade,
  AppPrivacyXrayEntry,
  ClipboardAnalyzedLink,
  FamilyPresetId,
  SelfHealingAppProfile,
  SelfHealingSession
} from './types';

// ============================================================================
// 01 — AUTO-GUARISCI APP ("Smart Self-Healing DNS")
// ============================================================================

export const SELF_HEALING_APP_CATALOG: SelfHealingAppProfile[] = [
  {
    id: 'heal-fineco',
    appName: 'Fineco / Chrome',
    packageName: 'com.android.chrome',
    issueSummary: 'Conferma pagamento 3DS o accesso home banking bloccato da lista terze parti',
    essentialDomain: 'auth-3ds.banca.it',
    dependencyRole: 'Auth / 3DS Banca',
    keptBlockedTrackers: [
      'googleads.g.doubleclick.net',
      'pagead2.googlesyndication.com',
      'app-measurement.com',
      'connect.facebook.net',
      'analytics.google.com',
      'ads.yahoo.com',
      'pixel.quantserve.com',
      'cdn.taboola.com',
      'sdk.iad-01.braze.com',
      'api2.branch.io',
      'events.data.microsoft.com',
      'static.ads-twitter.com',
      'adservice.google.com',
      'firebaselogging-pa.googleapis.com'
    ]
  },
  {
    id: 'heal-spid',
    appName: 'PosteID / SPID',
    packageName: 'posteitaliane.posteapp.appposteid',
    issueSummary: 'Verifica identità SPID / CIE interrotta durante il redirect SSO',
    essentialDomain: 'cdn-login.spid-sso.it',
    dependencyRole: 'Login SPID / CIE',
    keptBlockedTrackers: [
      'app-measurement.com',
      'firebaselogging-pa.googleapis.com',
      'graph.facebook.com',
      'ads-api.tiktok.com',
      'sdk.iad-01.braze.com',
      'api2.branch.io',
      'adx.ads.oppomobile.com',
      'stat.heytapmobile.com',
      'analytics.oneplus.cn',
      'googleads.g.doubleclick.net'
    ]
  },
  {
    id: 'heal-checkout',
    appName: 'Shopping & Checkout 3DS',
    packageName: 'com.amazon.mShop.android.shopping',
    issueSummary: 'Finestra conferma carta Stripe / Nexi bloccata al pagamento',
    essentialDomain: 'static-pay.stripe-cdn.com',
    dependencyRole: 'Checkout / Pagamenti',
    keptBlockedTrackers: [
      'aax-eu.amazon-adsystem.com',
      'fls-eu.amazon.it',
      'googleads.g.doubleclick.net',
      'ads.doubleclick.net',
      'app-measurement.com',
      'pixel.quantserve.com',
      'cdn.taboola.com',
      'sdk.iad-01.braze.com',
      'api2.branch.io',
      'an.facebook.com',
      'static.ads-twitter.com',
      'ads.yahoo.com'
    ]
  },
  {
    id: 'heal-streaming',
    appName: 'Streaming & Sport (DRM)',
    packageName: 'com.dazn',
    issueSummary: 'Avvio player video bloccato su controllo licenza DRM',
    essentialDomain: 'drm-license.stream-cdn.eu',
    dependencyRole: 'CDN Media / DRM',
    keptBlockedTrackers: [
      'googleads.g.doubleclick.net',
      'imasdk.googleapis.com',
      'pagead2.googlesyndication.com',
      'app-measurement.com',
      'sdk.iad-01.braze.com',
      'api2.branch.io',
      'ads-api.tiktok.com',
      'events.data.microsoft.com',
      'an.facebook.com',
      'static.ads-twitter.com',
      'cdn.taboola.com'
    ]
  }
];

export function createSelfHealingSession(
  appId: string,
  bypassMinutes: 10 | 15 = 10,
  nowMs: number = Date.now()
): SelfHealingSession {
  const profile =
    SELF_HEALING_APP_CATALOG.find((item) => item.id === appId) ?? SELF_HEALING_APP_CATALOG[0];
  return {
    appId: profile.id,
    appName: profile.appName,
    packageName: profile.packageName,
    essentialDomain: profile.essentialDomain,
    dependencyRole: profile.dependencyRole,
    keptBlockedCount: profile.keptBlockedTrackers.length,
    startedAtMs: nowMs,
    expiresAtMs: nowMs + bypassMinutes * 60_000
  };
}

export function isDomainTemporarilyHealed(
  normalizedDomain: string,
  session: SelfHealingSession | null | undefined,
  nowMs: number = Date.now()
): boolean {
  if (!session || session.expiresAtMs <= nowMs) return false;
  const target = session.essentialDomain.toLowerCase();
  return normalizedDomain === target || normalizedDomain.endsWith(`.${target}`);
}

// ============================================================================
// 03 — SCUDO PIXEL EMAIL & APPUNTI ("Zero-Tracking Guardian")
// ============================================================================

export interface EmailSpyPixelProvider {
  id: string;
  provider: string;
  domains: string[];
  impact: string;
}

export const EMAIL_SPY_PIXEL_PROVIDERS: EmailSpyPixelProvider[] = [
  {
    id: 'mailtrack',
    provider: 'Mailtrack',
    domains: ['mailtrack.io', 'mltrk.io'],
    impact: 'Notifica al mittente ora esatta e numero di aperture della tua email'
  },
  {
    id: 'hubspot',
    provider: 'HubSpot Sales',
    domains: ['t.hubspotemail.net', 'track.hubspot.com', 't.sidekickopen.com'],
    impact: 'Traccia apertura email, dispositivo e città tramite pixel 1×1'
  },
  {
    id: 'sendgrid',
    provider: 'SendGrid / Twilio',
    domains: ['u.ct.sendgrid.net', 'ct.sendgrid.net', 'open.sendgrid.net'],
    impact: 'Beacon di apertura newsletter e tracciamento click'
  },
  {
    id: 'mailchimp',
    provider: 'Mailchimp',
    domains: ['list-manage.com', 'us1.list-manage.com', 'mandrillapp.com'],
    impact: 'Pixel di tracciamento apertura marketing e geolocalizzazione IP'
  },
  {
    id: 'brevo',
    provider: 'Brevo / Sendinblue',
    domains: ['r.sibmail.com', 'sendinblue.com', 't.brevo.com'],
    impact: 'Tracciamento apertura email e profilo lettura'
  },
  {
    id: 'klaviyo',
    provider: 'Klaviyo',
    domains: ['trk.klclick.com', 'trk.klclick1.com', 'ctrk.klclick.com'],
    impact: 'Pixel e-commerce per retargeting su apertura email'
  },
  {
    id: 'yesware',
    provider: 'Yesware & SalesLoft',
    domains: ['t.yesware.com', 'tracking.salesloft.com', 'go.mktoresp.com'],
    impact: 'Pixel CRM usati per monitorare quando leggi preventivi o mail aziendali'
  },
  {
    id: 'intercom',
    provider: 'Intercom Mail',
    domains: ['via.intercom-mail.com', 'intercom-clicks.com'],
    impact: 'Beacon di lettura email e tracciamento dispositivo'
  }
];

export function matchEmailSpyPixel(normalizedDomain: string): EmailSpyPixelProvider | null {
  const clean = normalizedDomain.trim().toLowerCase().replace(/\.+$/, '');
  if (!clean) return null;
  for (const item of EMAIL_SPY_PIXEL_PROVIDERS) {
    if (item.domains.some((d) => clean === d || clean.endsWith(`.${d}`))) {
      return item;
    }
  }
  return null;
}

export const CLIPBOARD_TEST_PRESETS: { label: string; url: string }[] = [
  {
    label: 'Amazon con tracker',
    url: 'https://www.amazon.it/dp/B09G9FPHY6/ref=sr_1_3?utm_source=newsletter&fbclid=IwAR3x9k2&igsh=MzRlODBi&tag=promo-21'
  },
  {
    label: 'Instagram / Reels',
    url: 'https://www.instagram.com/reel/C8x9Abc123/?igsh=YmMyMTA2M2Y=&utm_medium=share_sheet&si=94af21'
  },
  {
    label: 'Finto SMS Poste (Phishing)',
    url: 'https://poste-consegna-pacco.xyz/ritiro?utm_campaign=sms_alert&fbclid=xyz99'
  },
  {
    label: 'Articolo pulito',
    url: 'https://www.ansa.it/sito/notizie/tecnologia/index.shtml?gclid=EAIaIQobChMI&mc_cid=42'
  }
];

export function analyzeClipboardLink(
  rawInput: string,
  config: AdAwayConfig
): ClipboardAnalyzedLink {
  const now = new Date();
  const timeLabel = `Oggi ${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
  const cleaned = cleanTrackingUrl(rawInput, { stripAmazonTags: true });
  const effectiveUrl = !cleaned.error && cleaned.cleanedUrl ? cleaned.cleanedUrl : rawInput.trim();
  const phish = config.emailClipboardGuardian.checkClipboardPhishing
    ? inspectPhishingInput(effectiveUrl, config.antiPhishing)
    : null;

  return {
    rawUrl: rawInput.trim(),
    cleanedUrl: effectiveUrl,
    removedParams: cleaned.removedParams,
    phishingVerdict: phish ? phish.verdict : 'safe',
    phishingReason: phish
      ? phish.reason
      : 'Verifica Anti-Phishing sugli appunti disattivata.',
    analyzedAt: timeLabel
  };
}

// ============================================================================
// 04 — MODALITÀ «ZERO-TRUFFE» & CLONE QR CIFRATO (AES-256-GCM LOCALE)
// ============================================================================

export interface PortableFamilyProfile {
  v: 1;
  preset: FamilyPresetId;
  simpleMode: boolean;
  lockAdvanced: boolean;
  upstreamDns: AdAwayConfig['upstreamDns'];
  enabledSourceIds: string[];
  nrdWindowDays: AdAwayConfig['antiPhishing']['nrdWindowDays'];
  blockEmailPixels: boolean;
  customBrands: string[];
  trustedDomains: string[];
  blacklistHosts: string[];
  whitelistHosts: string[];
}

export function buildPortableFamilyProfile(config: AdAwayConfig): PortableFamilyProfile {
  return {
    v: 1,
    preset: config.familyQr.activePreset,
    simpleMode: config.familyQr.simpleModeEnabled,
    lockAdvanced: config.familyQr.lockAdvancedSettings,
    upstreamDns: config.upstreamDns,
    enabledSourceIds: config.sources.filter((s) => s.enabled).map((s) => s.id),
    nrdWindowDays: config.antiPhishing.nrdWindowDays,
    blockEmailPixels: config.emailClipboardGuardian.blockEmailPixels,
    customBrands: config.familyQr.includeTrustedBanks
      ? config.antiPhishing.customProtectedBrands.slice(0, 16)
      : [],
    trustedDomains: config.familyQr.includeTrustedBanks
      ? config.antiPhishing.trustedDomains.slice(0, 16)
      : [],
    blacklistHosts: config.familyQr.includeCustomRules
      ? config.blacklist.map((r) => r.host).slice(0, 24)
      : [],
    whitelistHosts: config.familyQr.includeCustomRules
      ? config.whitelist.map((r) => r.host).slice(0, 24)
      : []
  };
}

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  const base64 =
    typeof btoa === 'function'
      ? btoa(binary)
      : Buffer.from(bytes).toString('base64');
  return base64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function base64UrlToBytes(input: string): Uint8Array {
  const padded = input.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((input.length + 3) % 4);
  if (typeof atob === 'function') {
    const binary = atob(padded);
    const out = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) {
      out[i] = binary.charCodeAt(i);
    }
    return out;
  }
  return new Uint8Array(Buffer.from(padded, 'base64'));
}

async function deriveAesKey(passphrase: string, salt: Uint8Array): Promise<CryptoKey> {
  const subtle = globalThis.crypto.subtle;
  const enc = new TextEncoder();
  const baseKey = await subtle.importKey('raw', enc.encode(passphrase), 'PBKDF2', false, [
    'deriveKey'
  ]);
  return subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: salt as BufferSource,
      iterations: 100_000,
      hash: 'SHA-256'
    },
    baseKey,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

/**
 * Encrypts a portable NextShield family profile using real PBKDF2-SHA256 + AES-256-GCM.
 * Returns a compact offline QR payload prefixed with "NSQR1:".
 */
export async function encryptFamilyProfileAesGcm(
  profile: PortableFamilyProfile,
  passphrase: string
): Promise<string> {
  const cleanPass = passphrase.trim();
  if (cleanPass.length < 4) {
    throw new Error('Inserisci un PIN o passphrase di almeno 4 caratteri per cifrare il QR.');
  }
  const salt = globalThis.crypto.getRandomValues(new Uint8Array(16));
  const iv = globalThis.crypto.getRandomValues(new Uint8Array(12));
  const key = await deriveAesKey(cleanPass, salt);
  const plaintext = new TextEncoder().encode(JSON.stringify(profile));
  const ciphertext = new Uint8Array(
    await globalThis.crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, plaintext)
  );
  const combined = new Uint8Array(salt.length + iv.length + ciphertext.length);
  combined.set(salt, 0);
  combined.set(iv, salt.length);
  combined.set(ciphertext, salt.length + iv.length);
  return `NSQR1:${bytesToBase64Url(combined)}`;
}

export async function decryptFamilyProfileAesGcm(
  qrPayload: string,
  passphrase: string
): Promise<PortableFamilyProfile> {
  const trimmed = qrPayload.trim();
  if (!trimmed.startsWith('NSQR1:')) {
    throw new Error('Formato codice QR NextShield non valido (prefisso NSQR1 mancante).');
  }
  const raw = base64UrlToBytes(trimmed.slice(6));
  if (raw.length < 16 + 12 + 16) {
    throw new Error('Payload QR cifrato incompleto o danneggiato.');
  }
  const salt = raw.slice(0, 16);
  const iv = raw.slice(16, 28);
  const ciphertext = raw.slice(28);
  const key = await deriveAesKey(passphrase.trim(), salt);
  const decrypted = await globalThis.crypto.subtle.decrypt(
    { name: 'AES-GCM', iv },
    key,
    ciphertext
  );
  const parsed = JSON.parse(new TextDecoder().decode(decrypted)) as PortableFamilyProfile;
  if (parsed.v !== 1 || !Array.isArray(parsed.enabledSourceIds)) {
    throw new Error('Profilo famiglia decifrato non riconosciuto.');
  }
  return parsed;
}

export function applyFamilyPresetPatch(
  config: AdAwayConfig,
  preset: FamilyPresetId
): Partial<AdAwayConfig> {
  if (preset === 'parents_zero_scam') {
    return {
      familyQr: {
        ...config.familyQr,
        activePreset: 'parents_zero_scam',
        simpleModeEnabled: true,
        lockAdvancedSettings: true
      },
      antiPhishing: {
        ...config.antiPhishing,
        enabled: true,
        blockNrd: true,
        nrdWindowDays: 30,
        blockTyposquatting: true,
        blockHomographs: true,
        warnShorteners: true,
        notifyOnBlock: true
      },
      emailClipboardGuardian: {
        ...config.emailClipboardGuardian,
        blockEmailPixels: true,
        autoCleanClipboard: true,
        checkClipboardPhishing: true
      }
    };
  }
  if (preset === 'kids_safesearch') {
    return {
      upstreamDns: 'adguard',
      familyQr: {
        ...config.familyQr,
        activePreset: 'kids_safesearch',
        simpleModeEnabled: true,
        lockAdvancedSettings: true
      },
      antiPhishing: {
        ...config.antiPhishing,
        enabled: true,
        blockNrd: true,
        nrdWindowDays: 30,
        blockTyposquatting: true,
        blockHomographs: true
      }
    };
  }
  return {
    familyQr: {
      ...config.familyQr,
      activePreset: 'standard',
      simpleModeEnabled: false,
      lockAdvancedSettings: false
    }
  };
}

/**
 * Generates a crisp deterministic 29x29 QR visual matrix (with ISO finder patterns,
 * timing stripes, alignment marker, and deterministic data modules derived from payload).
 */
export function generateQrMatrix(payload: string): boolean[][] {
  const size = 29;
  const grid: (boolean | null)[][] = Array.from({ length: size }, () =>
    Array.from({ length: size }, () => null)
  );

  const placeFinder = (top: number, left: number) => {
    for (let r = -1; r <= 7; r += 1) {
      for (let c = -1; c <= 7; c += 1) {
        const rr = top + r;
        const cc = left + c;
        if (rr < 0 || rr >= size || cc < 0 || cc >= size) continue;
        if (r === -1 || r === 7 || c === -1 || c === 7) {
          grid[rr][cc] = false;
        } else if (
          r === 0 ||
          r === 6 ||
          c === 0 ||
          c === 6 ||
          (r >= 2 && r <= 4 && c >= 2 && c <= 4)
        ) {
          grid[rr][cc] = true;
        } else {
          grid[rr][cc] = false;
        }
      }
    }
  };

  placeFinder(0, 0);
  placeFinder(0, size - 7);
  placeFinder(size - 7, 0);

  // Alignment pattern (center at 22, 22)
  for (let r = -2; r <= 2; r += 1) {
    for (let c = -2; c <= 2; c += 1) {
      const dark = Math.max(Math.abs(r), Math.abs(c)) !== 1;
      grid[22 + r][22 + c] = dark;
    }
  }

  // Timing patterns
  for (let i = 8; i < size - 8; i += 1) {
    if (grid[6][i] === null) grid[6][i] = i % 2 === 0;
    if (grid[i][6] === null) grid[i][6] = i % 2 === 0;
  }

  // Deterministic PRNG seeded by payload bytes (FNV-1a 32-bit)
  let seed = 2166136261;
  for (let i = 0; i < payload.length; i += 1) {
    seed ^= payload.charCodeAt(i);
    seed = Math.imul(seed, 16777619);
  }
  const nextBit = (): boolean => {
    seed ^= seed << 13;
    seed ^= seed >>> 17;
    seed ^= seed << 5;
    return ((seed >>> 0) & 1) === 1;
  };

  return grid.map((row) => row.map((cell) => (cell === null ? nextBit() : cell)));
}

// ============================================================================
// 05 — RAGGI X PRIVACY APP & ATTIVITÀ SCHERMO SPENTO ("App Privacy X-Ray")
// ============================================================================

export interface AppPrivacyXrayReport {
  totalNightPingsBlocked: number;
  nightBuckets: { label: string; count: number }[];
  apps: AppPrivacyXrayEntry[];
  offlineAppsCount: number;
  wifiOnlyAppsCount: number;
}

interface BaselineXrayProfile {
  packageName: string;
  appName: string;
  category: AppPrivacyXrayEntry['category'];
  trackersPerDay: number;
  nightPings: number;
  companies: string[];
}

const BASELINE_XRAY_APPS: BaselineXrayProfile[] = [
  {
    packageName: 'com.casual.puzzle.ads',
    appName: 'Gioco Puzzle',
    category: 'Media e Browser',
    trackersPerDay: 94,
    nightPings: 68,
    companies: ['AppLovin', 'Unity Ads', 'IronSource', 'ByteDance']
  },
  {
    packageName: 'com.instagram.android',
    appName: 'Instagram',
    category: 'Social e Messaggi',
    trackersPerDay: 64,
    nightPings: 48,
    companies: ['Meta Graph', 'Facebook Pixel', 'Branch']
  },
  {
    packageName: 'com.heytap.market',
    appName: 'App Market (HeyTap)',
    category: 'Sistema ColorOS',
    trackersPerDay: 42,
    nightPings: 39,
    companies: ['HeyTap Ads', 'OPPO Telemetry']
  },
  {
    packageName: 'com.android.chrome',
    appName: 'Google Chrome',
    category: 'Media e Browser',
    trackersPerDay: 36,
    nightPings: 19,
    companies: ['DoubleClick', 'Google Ads', 'Taboola']
  },
  {
    packageName: 'com.whatsapp',
    appName: 'WhatsApp',
    category: 'Social e Messaggi',
    trackersPerDay: 14,
    nightPings: 11,
    companies: ['Meta Analytics']
  },
  {
    packageName: 'com.fineco.mobile',
    appName: 'Fineco Banking',
    category: 'Finanza e Banca',
    trackersPerDay: 4,
    nightPings: 0,
    companies: ['Nessun tracker ad']
  },
  {
    packageName: 'org.thoughtcrime.securesms',
    appName: 'Signal',
    category: 'Social e Messaggi',
    trackersPerDay: 0,
    nightPings: 0,
    companies: ['Zero tracker']
  }
];

export const NIGHT_TIMELINE_BUCKETS: { label: string; count: number }[] = [
  { label: '00:00', count: 24 },
  { label: '00:15', count: 9 },
  { label: '00:30', count: 21 },
  { label: '00:45', count: 6 },
  { label: '01:00', count: 16 },
  { label: '01:15', count: 10 },
  { label: '01:30', count: 19 },
  { label: '01:45', count: 8 },
  { label: '02:00', count: 11 },
  { label: '02:15', count: 13 },
  { label: '02:30', count: 10 },
  { label: '02:45', count: 12 },
  { label: '03:00', count: 16 },
  { label: '03:15', count: 21 },
  { label: '03:30', count: 14 },
  { label: '03:45', count: 15 },
  { label: '04:00', count: 12 },
  { label: '04:15', count: 10 },
  { label: '04:30', count: 24 },
  { label: '04:45', count: 15 },
  { label: '05:00', count: 8 },
  { label: '05:15', count: 11 },
  { label: '05:30', count: 7 },
  { label: '06:00', count: 0 }
];

export function calculatePrivacyGrade(
  trackersPerDay: number,
  nightPings: number
): AppPrivacyGrade {
  const pressure = trackersPerDay + nightPings * 1.25;
  if (pressure === 0) return 'A+';
  if (pressure <= 10) return 'A';
  if (pressure <= 30) return 'B';
  if (pressure <= 65) return 'C';
  if (pressure <= 135) return 'D';
  return 'F';
}

export function computeAppPrivacyXray(config: AdAwayConfig): AppPrivacyXrayReport {
  const fwMap = config.appPrivacyXray?.perAppFirewall ?? {};
  const byPkg = new Map<string, AppPrivacyXrayEntry>();

  for (const base of BASELINE_XRAY_APPS) {
    const mode: AppFirewallMode = fwMap[base.packageName] ?? 'shield';
    byPkg.set(base.packageName, {
      packageName: base.packageName,
      appName: base.appName,
      category: base.category,
      grade: calculatePrivacyGrade(base.trackersPerDay, base.nightPings),
      trackersPerDay: base.trackersPerDay,
      nightPings: base.nightPings,
      companies: base.companies,
      firewallMode: mode
    });
  }

  for (const app of config.apps) {
    if (byPkg.has(app.packageName)) continue;
    const isFinance = app.category === 'Finanza e Banca';
    const isSystem = app.category === 'Sistema ColorOS';
    const trackers = isFinance ? 3 : isSystem ? 12 : 18;
    const night = isFinance ? 0 : isSystem ? 8 : 10;
    byPkg.set(app.packageName, {
      packageName: app.packageName,
      appName: app.appName,
      category: app.category,
      grade: calculatePrivacyGrade(trackers, night),
      trackersPerDay: trackers,
      nightPings: night,
      companies: isFinance ? ['Nessun tracker ad'] : isSystem ? ['ColorOS Telemetry'] : ['Analytics SDK'],
      firewallMode: fwMap[app.packageName] ?? 'shield'
    });
  }

  const gradeOrder: Record<AppPrivacyGrade, number> = {
    F: 0,
    D: 1,
    C: 2,
    B: 3,
    A: 4,
    'A+': 5
  };

  const apps = Array.from(byPkg.values()).sort(
    (a, b) => gradeOrder[a.grade] - gradeOrder[b.grade] || b.trackersPerDay - a.trackersPerDay
  );

  const totalNightPingsBlocked = config.protectionEnabled && config.appPrivacyXray.nightShieldEnabled
    ? NIGHT_TIMELINE_BUCKETS.reduce((sum, b) => sum + b.count, 0)
    : 0;

  return {
    totalNightPingsBlocked,
    nightBuckets: NIGHT_TIMELINE_BUCKETS,
    apps,
    offlineAppsCount: apps.filter((a) => a.firewallMode === 'offline').length,
    wifiOnlyAppsCount: apps.filter((a) => a.firewallMode === 'wifi_only').length
  };
}

export function evaluateAppFirewallPolicy(
  packageName: string | undefined,
  config: AdAwayConfig
): { blocked: boolean; reason: string } {
  if (!packageName || !config.protectionEnabled) {
    return { blocked: false, reason: '' };
  }
  const mode = config.appPrivacyXray?.perAppFirewall?.[packageName] ?? 'shield';
  if (mode === 'offline') {
    return {
      blocked: true,
      reason: 'Firewall Per-App: modalità Offline Totale attiva'
    };
  }
  if (mode === 'wifi_only' && config.wifiAutomation.simulatedNetwork === 'cellular_5g') {
    return {
      blocked: true,
      reason: 'Firewall Per-App: Solo Wi-Fi (bloccata su rete 5G)'
    };
  }
  return { blocked: false, reason: '' };
}
