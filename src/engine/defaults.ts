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
  },
  piHoleCompanion: {
    wireguardAwareCompanion: true,
    autoResumeAfterWireguard: true,
    showLivePiHoleQueries: true,
    recentQueries: [
      {
        id: 'phq-1',
        domain: 'googleads.g.doubleclick.net',
        clientIp: '10.10.2.3',
        status: 'GRAVITY',
        blocked: true,
        timestamp: '14:04:18'
      },
      {
        id: 'phq-2',
        domain: 'pagead2.googlesyndication.com',
        clientIp: '10.10.2.3',
        status: 'GRAVITY',
        blocked: true,
        timestamp: '14:04:11'
      },
      {
        id: 'phq-3',
        domain: 'adx.ads.oppomobile.com',
        clientIp: '10.10.2.3',
        status: 'GRAVITY',
        blocked: true,
        timestamp: '14:03:54'
      },
      {
        id: 'phq-4',
        domain: 'api.sofascore.com',
        clientIp: '10.10.2.3',
        status: 'FORWARDED',
        blocked: false,
        timestamp: '14:03:42'
      },
      {
        id: 'phq-5',
        domain: 'app-measurement.com',
        clientIp: '10.10.2.3',
        status: 'GRAVITY',
        blocked: true,
        timestamp: '14:03:29'
      }
    ]
  },
  proDnsEngine: {
    blockDohCanaries: true,
    stripHttpsSvcbQuic: true,
    deepMultiHopCname: true,
    adblockSyntaxIndex: true,
    fullIpv6Capture: true,
    blockAppDnsBypass: true,
    blockMobileAdSdks: true
  },
  quickUnblock: {
    enabled: true,
    windowSeconds: 10,
    defaultDurationMinutes: 5,
    recentBlockedDomains: [
      {
        domain: 'auth-3ds.nexi.it',
        appName: 'Google Chrome · Pagamenti',
        categoryLabel: '3DS / Autenticazione',
        secondsAgo: 3
      },
      {
        domain: 'cdn.spid.gov.it',
        appName: 'PosteID / SPID',
        categoryLabel: 'Identità Digitale',
        secondsAgo: 6
      },
      {
        domain: 'checkout.stripe.com',
        appName: 'Amazon / Shopping',
        categoryLabel: 'Checkout Pagamento',
        secondsAgo: 9
      }
    ]
  },
  sleepGuard: {
    enabled: true,
    startHour: 0,
    endHour: 7,
    vampireDomains: [
      {
        domain: 'ads-api.tiktok.com',
        appName: 'TikTok / Instagram',
        pingsPerNight: 94,
        blockedInStandby: true
      },
      {
        domain: 'stat.heytapmobile.com',
        appName: 'Servizi ColorOS',
        pingsPerNight: 68,
        blockedInStandby: true
      },
      {
        domain: 'app-measurement.com',
        appName: 'Firebase Analytics',
        pingsPerNight: 51,
        blockedInStandby: true
      },
      {
        domain: 'events.data.microsoft.com',
        appName: 'Outlook / Telemetria',
        pingsPerNight: 38,
        blockedInStandby: true
      },
      {
        domain: 'sdk.iad-01.braze.com',
        appName: 'Marketing SDK',
        pingsPerNight: 61,
        blockedInStandby: false
      }
    ]
  },
  piHoleGroups: {
    enabled: true,
    selectedGroupId: 2,
    autoSyncOnHomeOrWireguard: true,
    lastGroupSyncAt: 'Oggi 14:12',
    groups: [
      {
        id: 2,
        name: 'Smartphone OnePlus 15',
        description: 'Regole mobili dedicate (WireGuard + Wi-Fi Casa)',
        enabled: true
      },
      {
        id: 0,
        name: 'Default',
        description: 'Gruppo globale predefinito Pi-hole v6',
        enabled: true
      },
      {
        id: 1,
        name: 'Smart TV LAN',
        description: 'Protetto · nessuna eccezione da smartphone',
        enabled: true,
        protectedLan: true
      },
      {
        id: 3,
        name: 'IoT',
        description: 'Domotica VLAN isolata',
        enabled: true,
        protectedLan: true
      }
    ],
    groupRules: [
      {
        domain: 'api.sofascore.com',
        listType: 'allow',
        groupId: 2,
        syncedAt: '14:12'
      },
      {
        domain: 'metrics.corriere.it',
        listType: 'deny',
        groupId: 2,
        syncedAt: '14:08'
      },
      {
        domain: 'adx.ads.oppomobile.com',
        listType: 'deny',
        groupId: 2,
        syncedAt: '13:55'
      }
    ]
  },
  cnameRadar: {
    enabled: true,
    detections: [
      {
        id: 'cname-corriere',
        firstPartyHost: 'metrics.corriere.it',
        cnameChain: ['corriere.it.102.112.2o7.net', 'adobe.omtrdc.net'],
        hiddenTracker: 'adobe.omtrdc.net',
        trackerVendor: 'Adobe Analytics',
        appName: 'Google Chrome',
        hitsToday: 7,
        lastSeenAt: '14:18'
      },
      {
        id: 'cname-subito',
        firstPartyHost: 's.subito.it',
        cnameChain: ['subito.it.eulerian.net', 'eulerian.net'],
        hiddenTracker: 'eulerian.net',
        trackerVendor: 'Eulerian Technologies',
        appName: 'Subito / Chrome',
        hitsToday: 5,
        lastSeenAt: '14:11'
      },
      {
        id: 'cname-zalando',
        firstPartyHost: 'trk.zalando.it',
        cnameChain: ['dnsdelegation.zalando.criteo.com', 'criteo.com'],
        hiddenTracker: 'criteo.com',
        trackerVendor: 'Criteo Retargeting',
        appName: 'Zalando',
        hitsToday: 4,
        lastSeenAt: '13:54'
      },
      {
        id: 'cname-ansa',
        firstPartyHost: 'data.ansa.it',
        cnameChain: ['ansa.pardot.com', 'go.pardot.com'],
        hiddenTracker: 'go.pardot.com',
        trackerVendor: 'Salesforce Pardot',
        appName: 'Google Chrome',
        hitsToday: 2,
        lastSeenAt: '13:29'
      }
    ]
  },
  cookieAnnoyanceShield: {
    enabled: true,
    bankingSafeMode: true,
    protectedBankingHosts: [
      'intesasanpaolo.com',
      'unicredit.it',
      'poste.it',
      'nexi.it',
      'paypal.com'
    ],
    modules: [
      {
        id: 'onetrust_cookiebot',
        label: 'OneTrust & Cookiebot',
        vendors: 'cdn.cookielaw.org · consent.cookiebot.com',
        domains: ['cdn.cookielaw.org', 'consent.cookiebot.com', 'geolocation.onetrust.com'],
        blockedToday: 28,
        enabled: true
      },
      {
        id: 'quantcast_didomi',
        label: 'Quantcast Choice & Didomi',
        vendors: 'sdk.privacy-center.org · cmp.quantcast.com',
        domains: ['sdk.privacy-center.org', 'api.privacy-center.org', 'cmp.quantcast.com'],
        blockedToday: 19,
        enabled: true
      },
      {
        id: 'app_banners_newsletter',
        label: 'Popup «Apri nell’App» & Newsletter',
        vendors: 'static.klaviyo.com · optinmonster.com',
        domains: ['static.klaviyo.com', 'a.optmnstr.com', 'smartbanner.app.link'],
        blockedToday: 11,
        enabled: true
      },
      {
        id: 'support_chat_widgets',
        label: 'Widget Chat Supporto Invasivi',
        vendors: 'widget.intercom.io · js.driftt.com',
        domains: ['widget.intercom.io', 'js.driftt.com', 'static.zdassets.com'],
        blockedToday: 5,
        enabled: false
      }
    ]
  },
  crossAppBrokerShield: {
    enabled: true,
    brokers: [
      {
        id: 'appsflyer',
        name: 'AppsFlyer',
        sdkLabel: 'Attribuzione & Device Graph',
        domains: ['t.appsflyer.com', 'launches.appsflyer.com', 'inapps.appsflyer.com'],
        connectedApps: ['Instagram', 'Subito', 'Zalando', 'Temu', 'Deliveroo', 'TikTok'],
        blocked: true,
        hitsToday: 34
      },
      {
        id: 'adjust',
        name: 'Adjust SDK',
        sdkLabel: 'Cross-App Identity Matching',
        domains: ['app.adjust.com', 'app.eu.adjust.com', 's2s.adjust.com'],
        connectedApps: ['Spotify', 'Glovo', 'Booking', 'Vinted', 'eBay'],
        blocked: true,
        hitsToday: 27
      },
      {
        id: 'branch',
        name: 'Branch Deep-Link',
        sdkLabel: 'Persona & Cross-Device Graph',
        domains: ['api2.branch.io', 'cdn.branch.io', 'bnc.lt'],
        connectedApps: ['Reddit', 'Pinterest', 'Airbnb', 'Spotify'],
        blocked: true,
        hitsToday: 19
      },
      {
        id: 'kochava_singular',
        name: 'Kochava & Singular',
        sdkLabel: 'Ad Attribution & Retargeting ID',
        domains: ['control.kochava.com', 'sdk-api-v1.singular.net'],
        connectedApps: ['TikTok', 'Temu', 'Booking'],
        blocked: true,
        hitsToday: 14
      }
    ]
  },
  captivePortalPass: {
    autoDetectEnabled: true,
    defaultDurationSeconds: 90,
    blockPublicLanScansAfterLogin: true,
    activePass: null,
    lastCompletedPortal: 'Frecciarossa Wi-Fi · portal.frecciarossa.it'
  },
  videoPrerollShield: {
    enabled: true,
    zeroBlackScreenCdnGuard: true,
    protectedStreamCdns: [
      'akamaized.net',
      'cloudfront.net',
      'fastly.net',
      'mediaset.net',
      'rai.it'
    ],
    modules: [
      {
        id: 'teads_outstream',
        label: 'Teads Outstream Autoplay',
        description: 'Blocca video pubblicitari in-read tra i paragrafi di notizie',
        domains: ['a.teads.tv', 'cdn.teads.tv', 't.teads.tv'],
        blockedToday: 14,
        enabled: true
      },
      {
        id: 'taboola_video',
        label: 'Taboola & Outbrain Video',
        description: 'Ferma riquadri video sponsorizzati e widget autoplay in fondo articolo',
        domains: ['cdn.taboola.com', 'trc.taboola.com', 'video.outbrain.com'],
        blockedToday: 9,
        enabled: true
      },
      {
        id: 'freewheel_spotx',
        label: 'Freewheel & SpotX Pre-Roll',
        description: 'Intercetta server VAST/DAI prima dell’avvio dei video web',
        domains: ['v.fwmrm.net', 'search.spotxchange.com', 'sync.spotxchange.com'],
        blockedToday: 8,
        enabled: true
      },
      {
        id: 'ima_vast_beacons',
        label: 'Google IMA & Beacon Video',
        description: 'Elimina telemetria di visualizzazione spot e tag VPAID',
        domains: ['imasdk.googleapis.com', 'pubads.g.doubleclick.net', 'pixel.moatads.com'],
        blockedToday: 6,
        enabled: true
      }
    ]
  },
  bankingVault: {
    enabled: true,
    blockNrdUnder30Days: true,
    strictSslOfficialOnly: true,
    otpAnd3dsSafeDomains: [
      '3ds.nexi.it',
      'acs.nexi.it',
      'otp.intesasanpaolo.com',
      'auth.revolut.com',
      'finecobank.com',
      'paypal.com',
      'poste.it'
    ],
    thirdPartyTrackerBlocklist: [
      'analytics-sdk.thirdparty.io',
      'cdn.sessioncam.com',
      'sdk.iad-01.braze.com',
      'api.mixpanel.com',
      'collector.newrelic.com',
      'in.appcenter.ms'
    ],
    lastBlockedEvent: {
      domain: 'analytics-sdk.thirdparty.io',
      appName: 'PayPal',
      reason: 'SDK analytics terze parti bloccato durante sessione finanziaria'
    },
    apps: [
      {
        id: 'intesa',
        appName: 'Intesa Sanpaolo',
        packageName: 'com.latuabancaperandroid',
        badgeLabel: 'OTP e 3DS consentiti',
        officialDomains: ['intesasanpaolo.com', 'api.intesasanpaolo.com', 'nexi.it'],
        blockedTrackersToday: 0,
        isolated: true
      },
      {
        id: 'revolut',
        appName: 'Revolut',
        packageName: 'com.revolut.revolut',
        badgeLabel: 'SDK analytics isolati',
        officialDomains: ['revolut.com', 'api.revolut.com', 'auth.revolut.com'],
        blockedTrackersToday: 3,
        isolated: true
      },
      {
        id: 'fineco',
        appName: 'Fineco',
        packageName: 'com.fineco.it',
        badgeLabel: 'Solo domini ufficiali SSL',
        officialDomains: ['finecobank.com', 'fineco.it', 'api.finecobank.com'],
        blockedTrackersToday: 1,
        isolated: true
      },
      {
        id: 'paypal',
        appName: 'PayPal',
        packageName: 'com.paypal.android.p2pmobile',
        badgeLabel: 'Anti-skimmer attivo',
        officialDomains: ['paypal.com', 'paypalobjects.com', 'api-m.paypal.com'],
        blockedTrackersToday: 4,
        isolated: true
      }
    ]
  },
  aiOemShield: {
    enabled: true,
    allowExplicitAiChats: true,
    explicitAiChatDomains: [
      'gemini.google.com',
      'generativelanguage.googleapis.com',
      'chatgpt.com',
      'api.openai.com',
      'claude.ai'
    ],
    categories: [
      {
        id: 'oem_coloros',
        label: 'Telemetria OEM & ColorOS',
        vendors: 'heytap · nearme · breeno',
        domains: [
          'log.heytapmobile.com',
          'breeno-telemetry.heytap.com',
          'stat.nearme.com.cn',
          'data-dc.heytapdl.com'
        ],
        blocked7d: 642,
        enabled: true
      },
      {
        id: 'ai_scrapers_training',
        label: 'Scraper & Training AI',
        vendors: 'Meta AI · ByteDance · SDK telemetry',
        domains: [
          'ai-telemetry.meta.com',
          'mon-va.byteoversea.com',
          'ab.chatgpt.com',
          'telemetry.llm-sdk.io'
        ],
        blocked7d: 518,
        enabled: true
      },
      {
        id: 'keyboard_voice_cloud',
        label: 'Tastiera & Metadati Vocali',
        vendors: 'Blocca invio log cloud predittivi',
        domains: [
          'input-telemetry.heytap.com',
          'voice-log.coloros.com',
          'typing-metrics.gboard-ext.net',
          'dictation-stats.thirdparty.io'
        ],
        blocked7d: 322,
        enabled: true
      }
    ]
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
