import type { AdAwayConfig, UpstreamDnsProvider } from './types';

export const UPSTREAM_DNS_PROVIDERS: UpstreamDnsProvider[] = [
  {
    id: 'cloudflare',
    name: 'Cloudflare Security (DoH)',
    dohUrl: 'https://security.cloudflare-dns.com/dns-query',
    ipv4: '1.1.1.2',
    ipv6: '2606:4700:4700::1112',
    note: 'Bassa latenza su reti 5G italiane con blocco malware integrato.'
  },
  {
    id: 'quad9',
    name: 'Quad9 No-Log (DoH)',
    dohUrl: 'https://dns.quad9.net/dns-query',
    ipv4: '9.9.9.9',
    ipv6: '2620:fe::fe',
    note: 'Giurisdizione svizzera, DNSSEC rigoroso e protezione anti-phishing.'
  },
  {
    id: 'mullvad',
    name: 'Mullvad Base (DoH)',
    dohUrl: 'https://base.dns.mullvad.net/dns-query',
    ipv4: '194.242.2.4',
    ipv6: '2a07:e340::4',
    note: 'Zero logging con filtro tracker aggiuntivo lato upstream.'
  },
  {
    id: 'adguard',
    name: 'AdGuard DNS Standard (DoH)',
    dohUrl: 'https://dns.adguard-dns.com/dns-query',
    ipv4: '94.140.14.14',
    ipv6: '2a10:50c0::ad1:ff',
    note: 'Ottimizzato per bloccare annunci in-app e telemetria mobile.'
  },
  {
    id: 'google',
    name: 'Google Public DNS (DoH)',
    dohUrl: 'https://dns.google/dns-query',
    ipv4: '8.8.8.8',
    ipv6: '2001:4860:4860::8888',
    note: 'Massima compatibilità con servizi bancari e portali captive Wi-Fi.'
  }
];

export interface SavedWifiNetwork {
  ssid: string;
  band: string;
  security: string;
  hasPiHoleLan?: boolean;
  isConnected?: boolean;
}

export const SAVED_WIFI_NETWORKS: SavedWifiNetwork[] = [
  {
    ssid: 'Casa_5GHz',
    band: 'Wi-Fi 7 · 5/6 GHz',
    security: 'WPA3',
    hasPiHoleLan: true,
    isConnected: true
  },
  {
    ssid: 'Casa_Mesh',
    band: 'Wi-Fi 6E · 5 GHz',
    security: 'WPA3',
    hasPiHoleLan: true
  },
  {
    ssid: 'Casa_2.4GHz',
    band: '2.4 GHz',
    security: 'WPA2/WPA3',
    hasPiHoleLan: true
  },
  {
    ssid: 'FRITZ!Box 7590',
    band: '5 GHz',
    security: 'WPA3'
  },
  {
    ssid: 'Ufficio_5GHz',
    band: '5 GHz',
    security: 'WPA2-Enterprise'
  },
  {
    ssid: 'Hotspot_Auto',
    band: '5 GHz',
    security: 'WPA2'
  }
];

export const DEFAULT_CONFIG: AdAwayConfig = {
  protectionEnabled: true,
  engineMode: 'vpn',
  upstreamDns: 'cloudflare',
  dnsBlockResponse: 'zero_ip',
  sources: [
    {
      id: 'adaway-official',
      label: 'AdAway Default Hosts (v6.1.4+)',
      url: 'https://adaway.org/hosts.txt',
      category: 'Core AdAway',
      enabled: true,
      entryCount: 7420,
      lastUpdated: '2026-12-06 09:15',
      sampleDomains: [
        'googleads.g.doubleclick.net',
        'pagead2.googlesyndication.com',
        'adservice.google.com',
        'ads.doubleclick.net',
        'ad.doubleclick.net',
        'static.ads-twitter.com',
        'an.facebook.com',
        'app-measurement.com'
      ]
    },
    {
      id: 'stevenblack-unified',
      label: 'StevenBlack Unified Hosts',
      url: 'https://raw.githubusercontent.com/StevenBlack/hosts/master/hosts',
      category: 'Core AdAway',
      enabled: true,
      entryCount: 138450,
      lastUpdated: '2026-12-06 09:15',
      sampleDomains: [
        'graph.instagram.com',
        'analytics.tiktok.com',
        'ads.yahoo.com',
        'pixel.advertising.com',
        'metrics.icloud.com',
        'smetrics.cnn.com',
        'track.hubspot.com',
        'events.data.microsoft.com'
      ]
    },
    {
      id: 'hagezi-multi-pro',
      label: 'HaGeZi Multi PRO (Mobile Tuned)',
      url: 'https://gitlab.com/hagezi/mirror/-/raw/main/dns-blocklists/hosts/pro.txt',
      category: 'Privacy e Tracker',
      enabled: true,
      entryCount: 194320,
      lastUpdated: '2026-12-06 08:40',
      sampleDomains: [
        'ads-api.tiktok.com',
        'log-va.tiktokv.com',
        'sdk.iad-01.braze.com',
        'api2.branch.io',
        'in.appcenter.ms',
        'firebaselogging-pa.googleapis.com',
        'crashlyticsreports-pa.googleapis.com',
        'mobile.pipe.aria.microsoft.com'
      ]
    },
    {
      id: 'coloros-oneplus-shield',
      label: 'ColorOS 16 / OnePlus Telemetry Shield',
      url: 'https://gitlab.com/hagezi/mirror/-/raw/main/dns-blocklists/hosts/native.oppo-realme.txt',
      category: 'ColorOS / OnePlus',
      enabled: true,
      entryCount: 1640,
      lastUpdated: '2026-12-06 09:10',
      sampleDomains: [
        'adsfs.oppomobile.com',
        'adx.ads.oppomobile.com',
        'ck.ads.oppomobile.com',
        'data.ads.oppomobile.com',
        'dc.heytapmobile.com',
        'stat.heytapmobile.com',
        'i.stat.nearme.com.cn',
        'open.oneplus.net',
        'analytics.oneplus.cn',
        'tracking.rus.miui.com'
      ]
    },
    {
      id: 'oisd-small',
      label: 'OISD Small (Zero False Positives)',
      url: 'https://small.oisd.nl/domainswild',
      category: 'Privacy e Tracker',
      enabled: false,
      entryCount: 65194,
      lastUpdated: '2026-12-05 21:00',
      sampleDomains: [
        'telemetry.sdk.qcloud.com',
        'pixel.quantserve.com',
        'sb.scorecardresearch.com',
        'cdn.taboola.com',
        'trc.taboola.com',
        'widgets.outbrain.com'
      ]
    },
    {
      id: 'urlhaus-malware',
      label: 'URLHaus Malware & Phishing',
      url: 'https://malware-filter.gitlab.io/malware-filter/urlhaus-filter-hosts.txt',
      category: 'Sicurezza',
      enabled: true,
      entryCount: 11280,
      lastUpdated: '2026-12-06 09:00',
      sampleDomains: [
        'malicious-drop.example.org',
        'fake-bank-login.top',
        'apk-trojan-cdn.xyz',
        'phish-sms-verify.click'
      ]
    }
  ],
  blacklist: [
    {
      id: 'bl-1',
      host: '*.doubleclick.net',
      note: 'Blocca tutti i sottodomini pubblicitari DoubleClick',
      addedAt: '2026-12-01'
    },
    {
      id: 'bl-2',
      host: 'adx.ads.heytapmobile.com',
      note: 'Banner promozionali App Market ColorOS',
      addedAt: '2026-12-03'
    }
  ],
  whitelist: [
    {
      id: 'wl-1',
      host: 'ota.oneplus.com',
      note: 'Mantieni attivi gli aggiornamenti ufficiali ColorOS 16 / OxygenOS 16',
      addedAt: '2026-12-01'
    },
    {
      id: 'wl-2',
      host: 'connectivitycheck.gstatic.com',
      note: 'Verifica connettività Android 16 e portali captive Wi-Fi',
      addedAt: '2026-12-01'
    }
  ],
  temporaryAllowlist: [],
  redirections: [
    {
      id: 'rd-1',
      host: 'local.nas.home',
      ip: '192.168.1.50',
      addedAt: '2026-12-02'
    },
    {
      id: 'rd-2',
      host: 'pihole.lan',
      ip: '192.168.1.10',
      addedAt: '2026-12-06'
    }
  ],
  apps: [
    {
      packageName: 'com.google.android.projection.gearhead',
      appName: 'Android Auto',
      category: 'Sistema ColorOS',
      bypassed: true,
      recommendedBypass: true,
      reason: 'Evita interruzioni su connessione wireless in auto su Android 16.'
    },
    {
      packageName: 'com.oplus.ota',
      appName: 'Aggiornamento Sistema ColorOS',
      category: 'Sistema ColorOS',
      bypassed: true,
      recommendedBypass: true,
      reason: 'Garantisce download OTA OnePlus 15 senza interferenze DNS.'
    },
    {
      packageName: 'com.heytap.market',
      appName: 'App Market (HeyTap)',
      category: 'Sistema ColorOS',
      bypassed: false,
      reason: 'Filtrato per rimuovere banner sponsorizzati e telemetria.'
    },
    {
      packageName: 'com.oplus.camera',
      appName: 'Fotocamera OnePlus',
      category: 'Sistema ColorOS',
      bypassed: false,
      reason: 'Blocca invio di metriche d’uso in background.'
    },
    {
      packageName: 'com.intesa.mobile',
      appName: 'Intesa Sanpaolo Mobile',
      category: 'Finanza e Banca',
      bypassed: true,
      recommendedBypass: true,
      reason: 'Consigliato per certificate pinning e controlli anti-frode.'
    },
    {
      packageName: 'com.poste.postepay',
      appName: 'PosteID / PostePay',
      category: 'Finanza e Banca',
      bypassed: true,
      recommendedBypass: true,
      reason: 'Previene falsi blocchi sui flussi SPID e 3D Secure.'
    },
    {
      packageName: 'com.android.chrome',
      appName: 'Google Chrome',
      category: 'Media e Browser',
      bypassed: false,
      reason: 'Rimozione annunci web, pop-under e script di tracciamento.'
    },
    {
      packageName: 'com.google.android.youtube',
      appName: 'YouTube',
      category: 'Media e Browser',
      bypassed: false,
      reason: 'Filtra domini di telemetria e annunci secondari.'
    },
    {
      packageName: 'com.instagram.android',
      appName: 'Instagram',
      category: 'Social e Messaggi',
      bypassed: false,
      reason: 'Blocca endpoint di tracking esterni e SDK pubblicitari.'
    },
    {
      packageName: 'com.whatsapp',
      appName: 'WhatsApp',
      category: 'Social e Messaggi',
      bypassed: false,
      reason: 'Mantiene le chat fluide bloccando tracker esterni nei link.'
    }
  ],
  colorOs: {
    alwaysOnWatchdog: true,
    ipv6DualStack: true,
    excludeMeteredFlag: true,
    specialUseForegroundService: true,
    batteryWhitelistPrompt: true,
    quickSettingsTile: true,
    blockQuicHttp3Ads: true,
    proxyPort: 8118,
    localDnsPort: 5353
  },
  piHoleSync: {
    enabled: true,
    baseUrl: 'http://192.168.1.10',
    apiVersion: 'v6',
    apiToken: '',
    intervalHours: 12,
    wifiOnly: true,
    syncAdlists: true,
    syncCustomDomains: true,
    mergeStrategy: 'merge',
    lastSyncedAt: null,
    lastSyncSummary: null,
    twoWayPushEnabled: true,
    autoPushOnHomeWifi: true,
    conflictPolicy: 'union',
    pendingOutboundChanges: [
      {
        id: 'pq-1',
        host: 'ota.oneplus.com',
        action: 'allow',
        createdAt: '14:12',
        source: 'custom_rule'
      },
      {
        id: 'pq-2',
        host: 'adx.ads.heytapmobile.com',
        action: 'deny',
        createdAt: '14:18',
        source: 'phone_log'
      }
    ],
    syncHistory: [
      {
        id: 'sh-1',
        timestamp: '08:15',
        direction: 'pull',
        summary: 'Importate 5 liste e 2 regole da Pi-hole v6',
        count: 7,
        success: true
      }
    ]
  },
  wifiAutomation: {
    autoPauseOnHomeWifi: true,
    autoSyncPiHoleOnReturn: true,
    detectHomeByPiHoleLan: true,
    trustedSsids: ['Casa_5GHz', 'Casa_Mesh'],
    simulatedNetwork: 'cellular_5g',
    overrideForceShieldOnHomeWifi: false
  },
  piHoleRemote: {
    online: true,
    blockingEnabled: true,
    pausedUntilMs: null,
    pausedDurationMinutes: null,
    queriesToday: 18420,
    blockedPercent: 28.4,
    activeClients: 14,
    lastGravityUpdate: 'Oggi · 04:00',
    lastActionMessage: null
  },
  batteryOptimization: {
    ultraSaverEnabled: false,
    cacheTtlSeconds: 120,
    pauseLogsOnScreenOff: true,
    http2ConnectionPool: true
  },
  upstreamBenchmark: {
    protocol: 'doq',
    failoverEnabled: true,
    failoverUpstream: 'quad9',
    customProfileProvider: 'none',
    customProfileId: '',
    lastBenchmarkedAt: null
  },
  linkCleaner: {
    shareSheetEnabled: true,
    cnameCloakingShield: true,
    stripAmazonTags: true,
    cleanedCount: 19
  },
  privacyReport: {
    sundayDigestNotification: true
  },
  vpnCoexistence: {
    enabled: true,
    fallbackMode: 'proxy_pac',
    privateDnsHostname: 'dns.adguard-dns.com',
    autoRestoreOnDisconnect: true,
    simulatedExternalVpn: 'none',
    recognizedApps: ['WireGuard', 'Tailscale', 'Proton VPN', 'Mullvad']
  },
  listOptimization: {
    preferWhitelistOnConflict: true,
    compactedIndex: false,
    lastCompactedAt: null
  },
  cosmeticFilter: {
    enabled: true,
    hideCookieBanners: true,
    collapseAdPlaceholders: true,
    blockOpenInAppPopups: true,
    blockChatAndAutoplay: false,
    activeLists: ['fanboy_annoyances', 'cookie_shield_eu', 'easylist_it'],
    popupsRemovedCount: 342
  },
  colorOsTelemetry: {
    heytap_analytics: true,
    app_market_ads: true,
    global_search_shelf: true,
    oppo_diagnostics: true
  },
  newAppSentinel: {
    enabled: true,
    notifyOnFirstLaunch: true,
    autoBlockHighRisk: false,
    observedApps: [
      {
        id: 'sent-temu',
        packageName: 'com.einnovation.temu',
        appName: 'Temu Shopping',
        installedLabel: 'Installata 12 min fa',
        hoursRemaining: 23,
        trackerDomains: [
          'graph.facebook.com',
          'adjust.com',
          'analytics.tiktok.com',
          'app-measurement.com',
          'api2.branch.io'
        ],
        sdkCategories: ['Ads', 'Analytics', 'Profilazione'],
        status: 'observing'
      },
      {
        id: 'sent-capcut',
        packageName: 'com.lemon.lvoverseas',
        appName: 'CapCut Video Editor',
        installedLabel: 'Installata 3 ore fa',
        hoursRemaining: 21,
        trackerDomains: [
          'log-va.tiktokv.com',
          'ads-api.tiktok.com',
          'sdk.iad-01.braze.com'
        ],
        sdkCategories: ['Ads', 'Analytics'],
        status: 'observing'
      },
      {
        id: 'sent-notes',
        packageName: 'org.standardnotes.offline',
        appName: 'Notes Offline',
        installedLabel: 'Installata ieri',
        hoursRemaining: 4,
        trackerDomains: [],
        sdkCategories: [],
        status: 'trusted'
      }
    ]
  },
  dnsLeakDiagnostic: {
    chromeDohBypassClosed: false,
    braveDohBypassClosed: true,
    blockWebRtcCarrierDns: true,
    lastRunAt: null
  },
  trackerBurstAlert: {
    enabled: true,
    retryThresholdPerMin: 60,
    antiLoopPolicy: 'nxdomain_fast',
    autoThrottleBackgroundLoops: false,
    mitigatedAppPackages: []
  },
  antiPhishing: {
    enabled: true,
    blockNrd: true,
    nrdWindowDays: 30,
    blockTyposquatting: true,
    blockHomographs: true,
    warnShorteners: true,
    notifyOnBlock: true,
    enabledFeedIds: ['hagezi_tif', 'nrd_30d', 'phishing_army_it'],
    customProtectedBrands: [],
    trustedDomains: [],
    recentThreats: [
      {
        id: 'phish-1',
        domain: 'poste-consegna-pacco.xyz',
        category: 'nrd',
        impersonatedBrand: 'poste.it',
        domainAgeLabel: 'Creato 4 ore fa (NRD)',
        riskScore: 98,
        reason: 'Dominio appena registrato (< 30g) su TLD ad alto rischio che imita poste.it',
        timestampLabel: 'Oggi 11:42',
        sourceChannel: 'SMS / Share Sheet'
      },
      {
        id: 'phish-2',
        domain: 'intesa-sanpaolo-verifica.top',
        category: 'typosquatting',
        impersonatedBrand: 'intesasanpaolo.com',
        domainAgeLabel: 'Creato 2 giorni fa (NRD)',
        riskScore: 96,
        reason: 'Imitazione marchio bancario intesasanpaolo.com con esca "verifica"',
        timestampLabel: 'Ieri 18:15',
        sourceChannel: 'WhatsApp'
      },
      {
        id: 'phish-3',
        domain: 'brt-svincolo-spedizione.click',
        category: 'phishing_lure',
        impersonatedBrand: 'brt.it',
        domainAgeLabel: 'Creato 6 giorni fa (NRD)',
        riskScore: 94,
        reason: 'Truffa corriere: imita brt.it su TLD .click con esca "svincolo/spedizione"',
        timestampLabel: '3 giorni fa',
        sourceChannel: 'DNS-VPN'
      }
    ]
  },
  selfHealing: {
    enabled: true,
    bypassMinutes: 10,
    activeSession: null,
    savedExceptions: []
  },
  emailClipboardGuardian: {
    blockEmailPixels: true,
    autoCleanClipboard: true,
    checkClipboardPhishing: true,
    blockedPixelsCount: 47,
    cleanedLinksCount: 19,
    lastAnalyzedLink: {
      rawUrl:
        'https://www.amazon.it/dp/B09G9FPHY6?utm_source=newsletter&fbclid=IwAR3x9k2&igsh=MzRlODBiNWFlZA==',
      cleanedUrl: 'https://www.amazon.it/dp/B09G9FPHY6',
      removedParams: ['utm_source', 'fbclid', 'igsh'],
      phishingVerdict: 'safe',
      phishingReason: 'Dominio ufficiale verificato (Amazon).',
      analyzedAt: 'Oggi 10:14'
    }
  },
  familyQr: {
    simpleModeEnabled: false,
    lockAdvancedSettings: true,
    activePreset: 'parents_zero_scam',
    includeTrustedBanks: true,
    includeCustomRules: true,
    lastExportedAt: null
  },
  appPrivacyXray: {
    nightShieldEnabled: true,
    perAppFirewall: {
      'com.casual.puzzle.ads': 'offline',
      'com.instagram.android': 'shield',
      'org.thoughtcrime.securesms': 'shield'
    }
  }
};

export interface SimulatedTrafficSeed {
  domain: string;
  packageName: string;
  appName: string;
  protocol: 'DNS-UDP' | 'DoH' | 'HTTP-CONNECT' | 'TCP-443';
}

export const SIMULATED_TRAFFIC_SEEDS: SimulatedTrafficSeed[] = [
  {
    domain: 'googleads.g.doubleclick.net',
    packageName: 'com.android.chrome',
    appName: 'Google Chrome',
    protocol: 'DoH'
  },
  {
    domain: 'adx.ads.oppomobile.com',
    packageName: 'com.heytap.market',
    appName: 'App Market (HeyTap)',
    protocol: 'DNS-UDP'
  },
  {
    domain: 'ota.oneplus.com',
    packageName: 'com.oplus.ota',
    appName: 'Aggiornamento Sistema ColorOS',
    protocol: 'TCP-443'
  },
  {
    domain: 'ads-api.tiktok.com',
    packageName: 'com.instagram.android',
    appName: 'Instagram',
    protocol: 'HTTP-CONNECT'
  },
  {
    domain: 'stat.heytapmobile.com',
    packageName: 'com.oplus.camera',
    appName: 'Fotocamera OnePlus',
    protocol: 'DNS-UDP'
  },
  {
    domain: 'api.github.com',
    packageName: 'com.android.chrome',
    appName: 'Google Chrome',
    protocol: 'DoH'
  },
  {
    domain: 'app-measurement.com',
    packageName: 'com.google.android.youtube',
    appName: 'YouTube',
    protocol: 'DoH'
  },
  {
    domain: 'connectivitycheck.gstatic.com',
    packageName: 'com.oplus.ota',
    appName: 'Aggiornamento Sistema ColorOS',
    protocol: 'TCP-443'
  },
  {
    domain: 'analytics.oneplus.cn',
    packageName: 'com.heytap.market',
    appName: 'App Market (HeyTap)',
    protocol: 'DNS-UDP'
  },
  {
    domain: 'local.nas.home',
    packageName: 'com.android.chrome',
    appName: 'Google Chrome',
    protocol: 'DNS-UDP'
  },
  {
    domain: 'api.intesa.it',
    packageName: 'com.intesa.mobile',
    appName: 'Intesa Sanpaolo Mobile',
    protocol: 'TCP-443'
  },
  {
    domain: 'pagead2.googlesyndication.com',
    packageName: 'com.android.chrome',
    appName: 'Google Chrome',
    protocol: 'HTTP-CONNECT'
  }
];
