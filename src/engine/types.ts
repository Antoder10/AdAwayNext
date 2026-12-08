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

export interface AdAwayConfig {
  protectionEnabled: boolean;
  engineMode: EngineMode;
  upstreamDns: UpstreamDnsId;
  dnsBlockResponse: DnsBlockResponse;
  sources: HostsSource[];
  blacklist: CustomRule[];
  whitelist: CustomRule[];
  redirections: RedirectRule[];
  apps: ManagedApp[];
  colorOs: ColorOsSettings;
  piHoleSync: PiHoleSyncSettings;
  wifiAutomation: WifiAutomationSettings;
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

