export type EngineMode = 'vpn' | 'proxy';

export type DnsBlockResponse = 'zero_ip' | 'nxdomain';

export type UpstreamDnsId = 'cloudflare' | 'quad9' | 'mullvad' | 'adguard' | 'google';

export interface UpstreamDnsProvider {
  id: UpstreamDnsId;
  name: string;
  dohUrl: string;
  ipv4: string;
  ipv6: string;
  note: string;
}

export interface HostsSource {
  id: string;
  label: string;
  url: string;
  category: 'Core AdAway' | 'Privacy e Tracker' | 'ColorOS / OnePlus' | 'Sicurezza' | 'Personalizzata';
  listType?: 'block' | 'allow';
  enabled: boolean;
  entryCount: number;
  lastUpdated: string;
  sampleDomains: string[];
}

export interface CustomRule {
  id: string;
  host: string;
  note?: string;
  addedAt: string;
}

export interface RedirectRule {
  id: string;
  host: string;
  ip: string;
  addedAt: string;
}

export type AppCategory = 'Sistema ColorOS' | 'Social e Messaggi' | 'Finanza e Banca' | 'Media e Browser';

export interface ManagedApp {
  packageName: string;
  appName: string;
  category: AppCategory;
  bypassed: boolean;
  recommendedBypass?: boolean;
  reason: string;
}

export interface ColorOsSettings {
  alwaysOnWatchdog: boolean;
  ipv6DualStack: boolean;
  excludeMeteredFlag: boolean;
  specialUseForegroundService: boolean;
  batteryWhitelistPrompt: boolean;
  quickSettingsTile: boolean;
  blockQuicHttp3Ads: boolean;
  proxyPort: number;
  localDnsPort: number;
}

export type PiHoleApiVersion = 'v6' | 'v5' | 'custom_url';

export type PiHoleSyncIntervalHours = 6 | 12 | 24 | 72;

export type PiHolePushAction = 'allow' | 'deny';

export type PiHoleConflictPolicy = 'union' | 'phone_wins' | 'pihole_wins';

export interface PiHolePendingChange {
  id: string;
  host: string;
  action: PiHolePushAction;
  createdAt: string;
  source: 'phone_log' | 'custom_rule';
}

export interface PiHoleSyncHistoryItem {
  id: string;
  timestamp: string;
  direction: 'push' | 'pull';
  summary: string;
  count: number;
  success: boolean;
}

export interface PiHoleSyncSettings {
  enabled: boolean;
  baseUrl: string;
  apiVersion: PiHoleApiVersion;
  apiToken: string;
  intervalHours: PiHoleSyncIntervalHours;
  wifiOnly: boolean;
  syncAdlists: boolean;
  syncCustomDomains: boolean;
  mergeStrategy: 'merge' | 'replace';
  lastSyncedAt: string | null;
  lastSyncSummary: string | null;
  twoWayPushEnabled: boolean;
  autoPushOnHomeWifi: boolean;
  conflictPolicy: PiHoleConflictPolicy;
  pendingOutboundChanges: PiHolePendingChange[];
  syncHistory: PiHoleSyncHistoryItem[];
}

export type DnsProtectionCategoryId = 'ads' | 'trackers' | 'coloros' | 'malware';

export interface DnsProtectionProbeResult {
  domain: string;
  label: string;
  category: DnsProtectionCategoryId;
  blocked: boolean;
  reason: string;
  latencyMs: number;
  recommendedSourceId?: string;
}

export interface DnsProtectionCategorySummary {
  id: DnsProtectionCategoryId;
  label: string;
  blockedCount: number;
  totalCount: number;
  percent: number;
}

export interface DnsProtectionRecommendation {
  id: string;
  title: string;
  detail: string;
  actionType: 'enable_source' | 'enable_protection' | 'block_domain';
  sourceId?: string;
  domain?: string;
  ctaLabel: string;
}

export interface DnsProtectionSuiteResult {
  score: number;
  blockedCount: number;
  totalCount: number;
  testedAt: string;
  categories: DnsProtectionCategorySummary[];
  probes: DnsProtectionProbeResult[];
  recommendations: DnsProtectionRecommendation[];
}

export type SimulatedNetworkType = 'cellular_5g' | 'home_wifi' | 'public_wifi';

export interface WifiAutomationSettings {
  autoPauseOnHomeWifi: boolean;
  autoSyncPiHoleOnReturn: boolean;
  detectHomeByPiHoleLan: boolean;
  trustedSsids: string[];
  simulatedNetwork: SimulatedNetworkType;
  overrideForceShieldOnHomeWifi: boolean;
}

export type StatsRange = 'today' | '7d' | '30d';

export interface HourlyStatBucket {
  label: string;
  allowed: number;
  blocked: number;
}

export interface TopTrackerItem {
  domain: string;
  count: number;
  sharePercent: number;
}

export type TemporaryAllowDurationMinutes = 15 | 60 | 240;

export interface TemporaryAllowRule {
  id: string;
  host: string;
  durationMinutes: number;
  createdAtMs: number;
  expiresAtMs: number;
}

export interface NoisyAppDomainItem {
  domain: string;
  count: number;
}

export interface NoisyAppStat {
  packageName: string;
  appName: string;
  category: AppCategory;
  bypassed: boolean;
  blockedCount: number;
  allowedCount: number;
  sharePercent: number;
  barPercent: number;
  hourlyBuckets: HourlyStatBucket[];
  topBlockedDomains: NoisyAppDomainItem[];
}

export interface ProtectionStatsSummary {
  range: StatsRange;
  totalBlocked: number;
  totalAllowed: number;
  blockRatePercent: number;
  savedMegabytes: number;
  avgDohLatencyMs: number;
  peakLabel: string;
  buckets: HourlyStatBucket[];
  topTrackers: TopTrackerItem[];
  noisyApps: NoisyAppStat[];
}

export interface DnsSecurityCheckItem {
  id: string;
  label: string;
  status: 'ok' | 'warn';
  detail: string;
}

export interface DnsSecurityAuditResult {
  score: number;
  dohEndpoint: string;
  estimatedLatencyMs: number;
  ipv6Protected: boolean;
  checks: DnsSecurityCheckItem[];
}

export type PiHoleRemotePauseMinutes = 5 | 15 | 30 | 60;
export type PiHoleRemoteMaintenanceAction = 'gravity' | 'restartdns';

export interface PiHoleRemoteState {
  online: boolean;
  blockingEnabled: boolean;
  pausedUntilMs: number | null;
  pausedDurationMinutes: number | null;
  queriesToday: number;
  blockedPercent: number;
  activeClients: number;
  lastGravityUpdate: string | null;
  lastActionMessage: string | null;
}

export interface BatteryOptimizationSettings {
  ultraSaverEnabled: boolean;
  cacheTtlSeconds: number;
  pauseLogsOnScreenOff: boolean;
  http2ConnectionPool: boolean;
}

export interface HourlyDohReuseBucket {
  label: string;
  reused: number;
  fresh: number;
}

export interface BatteryEfficiencyMetrics {
  estimatedDailyDrainPercent: number;
  cacheHitRatePercent: number;
  radioWakeupsAvoided: number;
  cpuIdlePercent: number;
  dohReusedPercent: number;
  ramFootprintMb: number;
  activeCacheTtlSeconds: number;
  homeWifiSavingsActive: boolean;
  hourlyDohReuse: HourlyDohReuseBucket[];
}

export type UpstreamProtocol = 'doq' | 'doh' | 'dot';
export type CustomDnsProfileProvider = 'none' | 'nextdns' | 'controld';

export interface UpstreamBenchmarkSettings {
  protocol: UpstreamProtocol;
  failoverEnabled: boolean;
  failoverUpstream: UpstreamDnsId;
  customProfileProvider: CustomDnsProfileProvider;
  customProfileId: string;
  lastBenchmarkedAt: string | null;
}

export interface UpstreamBenchmarkEntry {
  id: UpstreamDnsId | 'custom_profile';
  name: string;
  endpoint: string;
  protocol: UpstreamProtocol;
  latencyMs: number;
  recommended: boolean;
  isFailover: boolean;
}

export interface LinkCleanerSettings {
  shareSheetEnabled: boolean;
  cnameCloakingShield: boolean;
  stripAmazonTags: boolean;
  cleanedCount: number;
}

export interface LinkCleanResult {
  originalUrl: string;
  cleanedUrl: string;
  removedParams: string[];
  changed: boolean;
  error?: string;
}

export interface CnameCloakingDetection {
  id: string;
  firstPartyHost: string;
  cloakedTarget: string;
  company: string;
  blocked: boolean;
}

export interface PrivacyReportSettings {
  sundayDigestNotification: boolean;
}

export interface CompanyTrackerBreakdown {
  company: string;
  blockedCount: number;
  sharePercent: number;
  barPercent: number;
  accent: 'blue' | 'ice' | 'coral' | 'emerald';
}

export interface GeoTelemetryRegion {
  id: 'us' | 'cn' | 'eu' | 'other';
  label: string;
  sharePercent: number;
  blockedCount: number;
}

export interface WeeklyPrivacyReport {
  totalBlockedWeek: number;
  weekOverWeekDeltaPercent: number;
  saved5gMegabytes: number;
  savedBatteryMinutes: number;
  companies: CompanyTrackerBreakdown[];
  regions: GeoTelemetryRegion[];
}

export type ExternalVpnAppId = 'none' | 'wireguard' | 'tailscale' | 'proton' | 'mullvad';
export type VpnCoexistenceFallbackMode = 'proxy_pac' | 'private_dns_dot' | 'auto_restore_vpn';

export interface VpnCoexistenceSettings {
  enabled: boolean;
  fallbackMode: VpnCoexistenceFallbackMode;
  privateDnsHostname: string;
  autoRestoreOnDisconnect: boolean;
  simulatedExternalVpn: ExternalVpnAppId;
  recognizedApps: string[];
}

export interface VpnCoexistenceStatus {
  externalVpnActive: boolean;
  activeVpnLabel: string | null;
  effectiveModeLabel: string;
  badgeText: string;
  detailText: string;
}

export type BrokenSiteCategory =
  | 'Login / SSO'
  | 'Pagamento'
  | 'CDN / App'
  | 'Tracker puro';

export interface BrokenSiteCandidate {
  domain: string;
  appName: string;
  probabilityPercent: number;
  category: BrokenSiteCategory;
  recommendedAction: 'try' | 'keep_blocked';
  currentlyAllowed: boolean;
  reason: string;
}

export interface ListOptimizationSettings {
  preferWhitelistOnConflict: boolean;
  compactedIndex: boolean;
  lastCompactedAt: string | null;
}

export interface SourceOverlapMetric {
  id: string;
  name: string;
  entryCount: number;
  uniquePercent: number;
  duplicatePercent: number;
  overlapSummary: string;
}

export interface ListConflictItem {
  host: string;
  detail: string;
}

export interface ListOptimizationReport {
  rawTotalEntries: number;
  uniqueEntries: number;
  duplicatesRemoved: number;
  ramBeforeMb: number;
  ramAfterMb: number;
  activeRamMb: number;
  conflicts: ListConflictItem[];
  sourceOverlaps: SourceOverlapMetric[];
}

export type CosmeticListId = 'fanboy_annoyances' | 'cookie_shield_eu' | 'easylist_it';

export interface CosmeticFilterSettings {
  enabled: boolean;
  hideCookieBanners: boolean;
  collapseAdPlaceholders: boolean;
  blockOpenInAppPopups: boolean;
  blockChatAndAutoplay: boolean;
  activeLists: CosmeticListId[];
  popupsRemovedCount: number;
}

export type ColorOsTelemetryModuleId =
  | 'heytap_analytics'
  | 'app_market_ads'
  | 'global_search_shelf'
  | 'oppo_diagnostics'
  | 'ota_security'
  | 'wallet_volte_5g';

export type ColorOsModuleSafety = 'sicuro' | 'consigliato' | 'protetto';

export interface ColorOsTelemetryModule {
  id: ColorOsTelemetryModuleId;
  label: string;
  description: string;
  safety: ColorOsModuleSafety;
  locked: boolean;
  blocked: boolean;
  domains: string[];
}

export interface ColorOsTelemetrySettings {
  heytap_analytics: boolean;
  app_market_ads: boolean;
  global_search_shelf: boolean;
  oppo_diagnostics: boolean;
}

export type SentinelSdkCategory = 'Ads' | 'Analytics' | 'Profilazione';
export type SentinelAppStatus = 'observing' | 'shielded' | 'trusted' | 'bypassed';

export interface SentinelObservedApp {
  id: string;
  packageName: string;
  appName: string;
  installedLabel: string;
  hoursRemaining: number;
  trackerDomains: string[];
  sdkCategories: SentinelSdkCategory[];
  status: SentinelAppStatus;
}

export interface NewAppSentinelSettings {
  enabled: boolean;
  notifyOnFirstLaunch: boolean;
  autoBlockHighRisk: boolean;
  observedApps: SentinelObservedApp[];
}

export interface DnsLeakDiagnosticSettings {
  chromeDohBypassClosed: boolean;
  braveDohBypassClosed: boolean;
  blockWebRtcCarrierDns: boolean;
  lastRunAt: string | null;
}

export type DnsLeakCheckStatus = 'protected' | 'warning' | 'leak';

export interface DnsLeakCheckRow {
  id: 'ipv4' | 'ipv6' | 'browser_doh' | 'quic_carrier';
  label: string;
  badgeText: string;
  status: DnsLeakCheckStatus;
  detail: string;
  fixActionId?: 'enable_protection' | 'enable_ipv6' | 'close_browser_doh' | 'block_quic';
  fixLabel?: string;
}

export interface DnsLeakDiagnosticReport {
  leakCount: number;
  warningCount: number;
  integrityPercent: number;
  headline: string;
  subtitle: string;
  testedAt: string;
  checks: DnsLeakCheckRow[];
}

export type BurstRetryThreshold = 40 | 60 | 90;
export type BurstAntiLoopPolicy = 'nxdomain_fast' | 'null_zero_ip' | 'throttle_5s';

export interface TrackerBurstAlertSettings {
  enabled: boolean;
  retryThresholdPerMin: BurstRetryThreshold;
  antiLoopPolicy: BurstAntiLoopPolicy;
  autoThrottleBackgroundLoops: boolean;
  mitigatedAppPackages: string[];
}

export interface TrackerBurstEvent {
  id: string;
  packageName: string;
  appName: string;
  domain: string;
  retriesPerMin: number;
  baselineRetriesPerMin: number;
  estimatedBatteryDrainPercentHr: number;
  mitigated: boolean;
  mitigationLabel: string | null;
  sparkline: number[];
}

export interface TrackerBurstSummary {
  activeBurstCount: number;
  peakRetriesPerMin: number;
  estimatedBatterySavedMinutesDay: number;
  events: TrackerBurstEvent[];
}

export type NrdWindowDays = 7 | 14 | 30;
export type AntiPhishingThreatCategory =
  | 'nrd'
  | 'typosquatting'
  | 'homograph'
  | 'phishing_lure'
  | 'shortener'
  | 'safe';

export interface AntiPhishingThreatEvent {
  id: string;
  domain: string;
  category: Exclude<AntiPhishingThreatCategory, 'safe'>;
  impersonatedBrand: string | null;
  domainAgeLabel: string | null;
  riskScore: number;
  reason: string;
  timestampLabel: string;
  sourceChannel: 'DNS-VPN' | 'SMS / Share Sheet' | 'Browser' | 'WhatsApp';
}

export interface AntiPhishingInspectionResult {
  input: string;
  domain: string;
  defangedDomain: string;
  verdict: 'blocked' | 'warning' | 'safe';
  category: AntiPhishingThreatCategory;
  riskScore: number;
  impersonatedBrand: string | null;
  domainAgeLabel: string | null;
  reason: string;
  matchedSignals: string[];
  whitelisted?: boolean;
}

export interface AntiPhishingSettings {
  enabled: boolean;
  blockNrd: boolean;
  nrdWindowDays: NrdWindowDays;
  blockTyposquatting: boolean;
  blockHomographs: boolean;
  warnShorteners: boolean;
  notifyOnBlock: boolean;
  enabledFeedIds: string[];
  customProtectedBrands: string[];
  trustedDomains: string[];
  recentThreats: AntiPhishingThreatEvent[];
}

// 01 — Auto-Guarisci App ("Smart Self-Healing DNS")
export interface SelfHealingAppProfile {
  id: string;
  appName: string;
  packageName: string;
  issueSummary: string;
  essentialDomain: string;
  dependencyRole: 'Auth / 3DS Banca' | 'Login SPID / CIE' | 'Checkout / Pagamenti' | 'CDN Media / DRM';
  keptBlockedTrackers: string[];
}

export interface SelfHealingSession {
  appId: string;
  appName: string;
  packageName: string;
  essentialDomain: string;
  dependencyRole: string;
  keptBlockedCount: number;
  startedAtMs: number;
  expiresAtMs: number;
}

export interface SelfHealingSavedException {
  id: string;
  appName: string;
  packageName: string;
  domain: string;
  savedAt: string;
}

export interface SelfHealingSettings {
  enabled: boolean;
  bypassMinutes: 10 | 15;
  activeSession: SelfHealingSession | null;
  savedExceptions: SelfHealingSavedException[];
}

// 03 — Scudo Pixel Email & Appunti ("Zero-Tracking Guardian")
export interface ClipboardAnalyzedLink {
  rawUrl: string;
  cleanedUrl: string;
  removedParams: string[];
  phishingVerdict: 'safe' | 'warning' | 'blocked';
  phishingReason: string;
  analyzedAt: string;
}

export interface EmailClipboardGuardianSettings {
  blockEmailPixels: boolean;
  autoCleanClipboard: boolean;
  checkClipboardPhishing: boolean;
  blockedPixelsCount: number;
  cleanedLinksCount: number;
  lastAnalyzedLink: ClipboardAnalyzedLink | null;
}

// 04 — Modalità «Zero-Truffe» & Clone QR Cifrato (Famiglia)
export type FamilyPresetId = 'parents_zero_scam' | 'kids_safesearch' | 'standard';

export interface FamilyQrSettings {
  simpleModeEnabled: boolean;
  lockAdvancedSettings: boolean;
  activePreset: FamilyPresetId;
  includeTrustedBanks: boolean;
  includeCustomRules: boolean;
  lastExportedAt: string | null;
}

// 05 — Raggi X Privacy App & Attività Schermo Spento
export type AppFirewallMode = 'shield' | 'wifi_only' | 'offline';
export type AppPrivacyGrade = 'A+' | 'A' | 'B' | 'C' | 'D' | 'F';

export interface AppPrivacyXrayEntry {
  packageName: string;
  appName: string;
  category: AppCategory;
  grade: AppPrivacyGrade;
  trackersPerDay: number;
  nightPings: number;
  companies: string[];
  firewallMode: AppFirewallMode;
}

export interface AppPrivacyXraySettings {
  nightShieldEnabled: boolean;
  perAppFirewall: Record<string, AppFirewallMode>;
}

export interface AdAwayConfig {
  protectionEnabled: boolean;
  engineMode: EngineMode;
  upstreamDns: UpstreamDnsId;
  dnsBlockResponse: DnsBlockResponse;
  sources: HostsSource[];
  blacklist: CustomRule[];
  whitelist: CustomRule[];
  temporaryAllowlist: TemporaryAllowRule[];
  redirections: RedirectRule[];
  apps: ManagedApp[];
  colorOs: ColorOsSettings;
  piHoleSync: PiHoleSyncSettings;
  wifiAutomation: WifiAutomationSettings;
  piHoleRemote: PiHoleRemoteState;
  batteryOptimization: BatteryOptimizationSettings;
  upstreamBenchmark: UpstreamBenchmarkSettings;
  linkCleaner: LinkCleanerSettings;
  privacyReport: PrivacyReportSettings;
  vpnCoexistence: VpnCoexistenceSettings;
  listOptimization: ListOptimizationSettings;
  cosmeticFilter: CosmeticFilterSettings;
  colorOsTelemetry: ColorOsTelemetrySettings;
  newAppSentinel: NewAppSentinelSettings;
  dnsLeakDiagnostic: DnsLeakDiagnosticSettings;
  trackerBurstAlert: TrackerBurstAlertSettings;
  antiPhishing: AntiPhishingSettings;
  selfHealing: SelfHealingSettings;
  emailClipboardGuardian: EmailClipboardGuardianSettings;
  familyQr: FamilyQrSettings;
  appPrivacyXray: AppPrivacyXraySettings;
}

export type FilterVerdict = 'blocked' | 'allowed' | 'redirected' | 'bypassed';

export interface FilterEvaluation {
  domain: string;
  normalizedDomain: string;
  verdict: FilterVerdict;
  reason: string;
  matchedSource?: string;
  resolvedIp: string;
  latencyMs: number;
}

export interface TrafficLogEntry {
  id: string;
  timestamp: string;
  domain: string;
  packageName: string;
  appName: string;
  protocol: 'DNS-UDP' | 'DoH' | 'HTTP-CONNECT' | 'TCP-443';
  verdict: FilterVerdict;
  reason: string;
  resolvedIp: string;
  latencyMs: number;
}

export interface GeneratedProjectFile {
  path: string;
  language: 'kotlin' | 'xml' | 'gradle' | 'markdown' | 'properties' | 'yaml';
  category:
    | 'Build, Risorse e CI'
    | 'Motore VPN / Proxy'
    | 'Compatibilità ColorOS 16'
    | 'Motore Regole, Test e UI';
  description: string;
  content: string;
}

export interface ProjectAuditCheck {
  id: string;
  label: string;
  passed: boolean;
  detail: string;
}

