import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  Ban,
  BatteryCharging,
  CheckCircle2,
  Clock,
  CornerUpRight,
  Filter,
  Globe,
  Pause,
  Play,
  Plus,
  Search,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Trash2,
  Waypoints,
  Wifi,
  X
} from 'lucide-react';
import { UPSTREAM_DNS_PROVIDERS } from '../engine/defaults';
import {
  evaluateDomain,
  formatRemainingDuration,
  getActiveRuleCount,
  getActiveTemporaryAllows,
  isValidDomainPattern,
  normalizeDomain
} from '../engine/filterEngine';
import { computeWeeklyPrivacyReport } from '../engine/nextGenShieldEngine';
import { runDnsProtectionSuite } from '../engine/protectionTestEngine';
import { computeBatteryEfficiencyMetrics } from '../engine/remoteAndBatteryEngine';
import {
  evaluateObservedApps,
  evaluateTrackerBursts,
  runDnsLeakDiagnostic
} from '../engine/sentinelLeakBurstEngine';
import { computeProtectionStats, evaluateWifiAutomationState } from '../engine/statsEngine';
import { AiOemShieldCard } from './AiOemShieldCard';
import { AntiPhishingShieldCard } from './AntiPhishingShieldCard';
import { BankingVaultCard } from './BankingVaultCard';
import { BrokenSiteDebuggerCard } from './BrokenSiteDebuggerCard';
import { CaptivePortalPassCard } from './CaptivePortalPassCard';
import { CnameCloakingRadarCard } from './CnameCloakingRadarCard';
import { CookieAnnoyanceShieldCard } from './CookieAnnoyanceShieldCard';
import { DnsLeakDiagnosticCard } from './DnsLeakDiagnosticCard';
import { EmailClipboardGuardianCard } from './EmailClipboardGuardianCard';
import { QuickUnblock5mCard } from './QuickUnblock5mCard';
import { SelfHealingCard } from './SelfHealingCard';
import { SleepGuardCard } from './SleepGuardCard';
import { TrackerBurstAlertCard } from './TrackerBurstAlertCard';
import { VideoPrerollShieldCard } from './VideoPrerollShieldCard';
import type {
  AdAwayConfig,
  AiOemCategoryId,
  AntiPhishingInspectionResult,
  AntiPhishingSettings,
  BankingVaultAppId,
  BatteryOptimizationSettings,
  CookieShieldModuleId,
  DnsLeakCheckRow,
  DnsProtectionCategoryId,
  EmailClipboardGuardianSettings,
  EngineMode,
  FilterEvaluation,
  FilterVerdict,
  PrivacyReportSettings,
  SimulatedNetworkType,
  StatsRange,
  TemporaryAllowDurationMinutes,
  TrackerBurstAlertSettings,
  TrafficLogEntry,
  VideoShieldModuleId,
  WifiAutomationSettings
} from '../engine/types';

export type OverviewSubTab = 'live' | 'diagnostics' | 'stats' | 'battery';

interface OverviewViewProps {
  config: AdAwayConfig;
  logs: TrafficLogEntry[];
  initialTab?: OverviewSubTab;
  onToggleProtection: () => void;
  onChangeEngineMode: (mode: EngineMode) => void;
  onTogglePiHoleAutoSync: () => void;
  onUpdateWifiAutomation: (patch: Partial<WifiAutomationSettings>) => void;
  onSimulatePacket: () => void;
  onClearLogs: () => void;
  onQuickAddRule: (list: 'blacklist' | 'whitelist', domain: string) => void;
  onAddTemporaryAllow: (domain: string, durationMinutes: TemporaryAllowDurationMinutes) => void;
  onRemoveTemporaryAllow: (domain: string) => void;
  onToggleSource: (sourceId: string) => void;
  onToggleAppBypass: (packageName: string) => void;
  onToggleUltraBatterySaver: () => void;
  onUpdateBatteryOptimization: (patch: Partial<BatteryOptimizationSettings>) => void;
  onToggleSleepGuard: (enabled: boolean) => void;
  onToggleSleepGuardDomain: (domain: string) => void;
  onUpdatePrivacyReport: (patch: Partial<PrivacyReportSettings>) => void;
  onApplyDnsLeakFix: (
    fixActionId: NonNullable<DnsLeakCheckRow['fixActionId']> | 'enable_doh_canary'
  ) => void;
  onRerunDnsLeakDiagnostic: () => void;
  onUpdateTrackerBurstAlert: (patch: Partial<TrackerBurstAlertSettings>) => void;
  onMitigateAppBurst: (packageName: string, appName: string) => void;
  onMitigateAllBursts: () => void;
  onUpdateAntiPhishing: (patch: Partial<AntiPhishingSettings>) => void;
  onSimulatePhishingThreat: () => void;
  onTrustPhishingDomain: (domain: string) => void;
  onRemoveTrustedPhishingDomain: (domain: string) => void;
  onAddCustomProtectedBrand: (domain: string) => void;
  onRemoveCustomProtectedBrand: (domain: string) => void;
  onRecordInspectedPhishingThreat: (result: AntiPhishingInspectionResult) => void;
  onDismissPhishingThreat: (threatId: string) => void;
  onStartSelfHealing: (appId: string) => void;
  onConfirmSelfHealing: () => void;
  onCancelSelfHealing: () => void;
  onRemoveSelfHealingException: (id: string, domain: string) => void;
  onUpdateEmailGuardian: (patch: Partial<EmailClipboardGuardianSettings>) => void;
  onAnalyzeClipboardUrl: (rawUrl: string) => void;
  onSimulateEmailPixelBlock: () => void;
  onToggleCnameRadar: (enabled: boolean) => void;
  onToggleCnameRadarException: (firstPartyHost: string) => void;
  onSimulateCnameRadarDetection: () => void;
  onToggleCookieShieldMaster: (enabled: boolean) => void;
  onToggleCookieBankingSafeMode: (enabled: boolean) => void;
  onToggleCookieShieldModule: (moduleId: CookieShieldModuleId) => void;
  onSimulateCookieBannerBlock: () => void;
  onStartCaptivePortalPass: (presetId: string) => void;
  onEndCaptivePortalPass: () => void;
  onChangeCaptivePortalDuration: (seconds: 60 | 90 | 180) => void;
  onToggleCaptivePortalAutoDetect: (enabled: boolean) => void;
  onToggleCaptivePortalLanScan: (enabled: boolean) => void;
  onToggleVideoShieldMaster: (enabled: boolean) => void;
  onToggleVideoZeroBlackScreen: (enabled: boolean) => void;
  onToggleVideoShieldModule: (moduleId: VideoShieldModuleId) => void;
  onSimulateVideoAdBlock: () => void;
  onToggleBankingVaultMaster: (enabled: boolean) => void;
  onToggleBankingVaultApp: (appId: BankingVaultAppId) => void;
  onIsolateAllBankingApps: () => void;
  onToggleBankingVaultNrd: () => void;
  onSimulateBankingTrackerBlock: () => void;
  onToggleAiOemMaster: (enabled: boolean) => void;
  onToggleAiOemCategory: (categoryId: AiOemCategoryId) => void;
  onToggleAiOemExplicitChats: () => void;
  onSimulateAiOemBlock: () => void;
  onNotify: (msg: string) => void;
  onNavigateSection: (
    section:
      | 'lists'
      | 'apps'
      | 'apps-xray'
      | 'apps-sentinel'
      | 'ai'
      | 'ai-repair'
      | 'settings-pihole'
      | 'settings-dns-privacy'
      | 'settings-family-qr'
      | 'settings-import'
      | 'settings-coloros'
  ) => void;
}

const EXAMPLE_TEST_DOMAINS = [
  'ads.doubleclick.net',
  'poste-consegna-pacco.xyz',
  'adx.ads.oppomobile.com',
  'ota.oneplus.com',
  'local.nas.home'
];

export const OverviewView: React.FC<OverviewViewProps> = ({
  config,
  logs,
  initialTab = 'live',
  onToggleProtection,
  onChangeEngineMode,
  onUpdateWifiAutomation,
  onSimulatePacket,
  onClearLogs,
  onQuickAddRule,
  onAddTemporaryAllow,
  onRemoveTemporaryAllow,
  onToggleSource,
  onToggleAppBypass,
  onTogglePiHoleAutoSync,
  onToggleUltraBatterySaver,
  onUpdateBatteryOptimization,
  onToggleSleepGuard,
  onToggleSleepGuardDomain,
  onUpdatePrivacyReport,
  onApplyDnsLeakFix,
  onRerunDnsLeakDiagnostic,
  onUpdateTrackerBurstAlert,
  onMitigateAppBurst,
  onMitigateAllBursts,
  onUpdateAntiPhishing,
  onSimulatePhishingThreat,
  onTrustPhishingDomain,
  onRemoveTrustedPhishingDomain,
  onAddCustomProtectedBrand,
  onRemoveCustomProtectedBrand,
  onRecordInspectedPhishingThreat,
  onDismissPhishingThreat,
  onStartSelfHealing,
  onConfirmSelfHealing,
  onCancelSelfHealing,
  onRemoveSelfHealingException,
  onUpdateEmailGuardian,
  onAnalyzeClipboardUrl,
  onSimulateEmailPixelBlock,
  onToggleCnameRadar,
  onToggleCnameRadarException,
  onSimulateCnameRadarDetection,
  onToggleCookieShieldMaster,
  onToggleCookieBankingSafeMode,
  onToggleCookieShieldModule,
  onSimulateCookieBannerBlock,
  onStartCaptivePortalPass,
  onEndCaptivePortalPass,
  onChangeCaptivePortalDuration,
  onToggleCaptivePortalAutoDetect,
  onToggleCaptivePortalLanScan,
  onToggleVideoShieldMaster,
  onToggleVideoZeroBlackScreen,
  onToggleVideoShieldModule,
  onSimulateVideoAdBlock,
  onToggleBankingVaultMaster,
  onToggleBankingVaultApp,
  onIsolateAllBankingApps,
  onToggleBankingVaultNrd,
  onSimulateBankingTrackerBlock,
  onToggleAiOemMaster,
  onToggleAiOemCategory,
  onToggleAiOemExplicitChats,
  onSimulateAiOemBlock,
  onNotify,
  onNavigateSection
}) => {
  const [activeSubTab, setActiveSubTab] = useState<OverviewSubTab>(initialTab);
  const [testInput, setTestInput] = useState('');
  const [testError, setTestError] = useState<string | null>(null);
  const [testResult, setTestResult] = useState<FilterEvaluation | null>(null);
  const [logSearch, setLogSearch] = useState('');
  const [verdictFilter, setVerdictFilter] = useState<'all' | FilterVerdict>('all');
  const [statsRange, setStatsRange] = useState<StatsRange>('today');
  const [selectedNoisyAppPkg, setSelectedNoisyAppPkg] = useState<string>('com.instagram.android');
  const [timedPickerDomain, setTimedPickerDomain] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [suiteRunTick, setSuiteRunTick] = useState<number>(0);
  const [suiteRunning, setSuiteRunning] = useState<boolean>(false);
  const [probeCategoryFilter, setProbeCategoryFilter] = useState<'all' | DnsProtectionCategoryId>('all');
  const [showPauseSelector, setShowPauseSelector] = useState<boolean>(false);
  const [showPiHoleQuick, setShowPiHoleQuick] = useState<boolean>(false);
  const trafficLogRef = useRef<HTMLElement | null>(null);

  const protectionSuite = useMemo(() => {
    void suiteRunTick;
    return runDnsProtectionSuite(config);
  }, [config, suiteRunTick]);

  const filteredProbes = useMemo(() => {
    if (probeCategoryFilter === 'all') return protectionSuite.probes;
    return protectionSuite.probes.filter((p) => p.category === probeCategoryFilter);
  }, [protectionSuite.probes, probeCategoryFilter]);

  const batteryMetrics = useMemo(
    () => computeBatteryEfficiencyMetrics(config, logs),
    [config, logs]
  );

  const handleRunProtectionSuite = () => {
    setSuiteRunning(true);
    window.setTimeout(() => {
      setSuiteRunTick((t) => t + 1);
      setSuiteRunning(false);
    }, 280);
  };

  useEffect(() => {
    if (config.temporaryAllowlist.length === 0) return;
    setNowMs(Date.now());
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [config.temporaryAllowlist.length]);

  const activeTempAllows = useMemo(
    () => getActiveTemporaryAllows(config, nowMs),
    [config, nowMs]
  );

  const provider =
    UPSTREAM_DNS_PROVIDERS.find((p) => p.id === config.upstreamDns) ?? UPSTREAM_DNS_PROVIDERS[0];

  const activeRules = useMemo(() => getActiveRuleCount(config), [config]);
  const bypassedCount = useMemo(
    () => config.apps.filter((app) => app.bypassed).length,
    [config.apps]
  );

  const blockedInLog = useMemo(
    () => logs.filter((entry) => entry.verdict === 'blocked').length,
    [logs]
  );

  const stats = useMemo(
    () => computeProtectionStats(logs, statsRange, config),
    [logs, statsRange, config]
  );
  const weeklyReport = useMemo(
    () => computeWeeklyPrivacyReport(config, logs),
    [config, logs]
  );
  const wifiState = useMemo(() => evaluateWifiAutomationState(config), [config]);
  const maxBucketTotal = useMemo(
    () => Math.max(1, ...stats.buckets.map((b) => b.allowed + b.blocked)),
    [stats.buckets]
  );

  const selectedNoisyApp = useMemo(
    () =>
      stats.noisyApps.find((app) => app.packageName === selectedNoisyAppPkg) ??
      stats.noisyApps[0] ??
      null,
    [stats.noisyApps, selectedNoisyAppPkg]
  );

  const maxNoisyAppBucket = useMemo(() => {
    if (!selectedNoisyApp) return 1;
    return Math.max(
      1,
      ...selectedNoisyApp.hourlyBuckets.map((b) => b.allowed + b.blocked)
    );
  }, [selectedNoisyApp]);

  const totalNoisyAppBlocks = useMemo(
    () => stats.noisyApps.reduce((sum, app) => sum + app.blockedCount, 0),
    [stats.noisyApps]
  );

  const sentinelObservingCount = useMemo(
    () => evaluateObservedApps(config).filter((a) => a.status === 'observing').length,
    [config]
  );
  const leakReportSummary = useMemo(() => runDnsLeakDiagnostic(config), [config]);
  const leakIssuesTotal = leakReportSummary.leakCount + leakReportSummary.warningCount;
  const burstSummary = useMemo(() => evaluateTrackerBursts(config), [config]);

  const handleFilterLogByApp = (appName: string) => {
    setLogSearch(appName);
    setVerdictFilter('all');
    setActiveSubTab('live');
    window.setTimeout(() => {
      trafficLogRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 60);
  };

  const filteredLogs = useMemo(() => {
    const query = logSearch.trim().toLowerCase();
    return logs.filter((entry) => {
      if (verdictFilter !== 'all' && entry.verdict !== verdictFilter) return false;
      if (!query) return true;
      return (
        entry.domain.toLowerCase().includes(query) ||
        entry.appName.toLowerCase().includes(query) ||
        entry.packageName.toLowerCase().includes(query)
      );
    });
  }, [logs, logSearch, verdictFilter]);

  const runDomainTest = (rawValue: string) => {
    const clean = normalizeDomain(rawValue);
    if (!clean) {
      setTestError('Inserisci un dominio da verificare (es. ads.doubleclick.net).');
      setTestResult(null);
      return;
    }
    if (!isValidDomainPattern(clean)) {
      setTestError('Formato dominio non valido. Usa un nome host completo come esempio.com.');
      setTestResult(null);
      return;
    }
    setTestError(null);
    setTestResult(evaluateDomain(clean, config));
  };

  const handleTestSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    runDomainTest(testInput);
  };

  const renderVerdictLabel = (verdict: FilterVerdict) => {
    switch (verdict) {
      case 'blocked':
        return (
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#2563EB] dark:text-[#93C5FD]">
            <Ban className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            Bloccato
          </span>
        );
      case 'redirected':
        return (
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#D97706] dark:text-[#FCD34D]">
            <CornerUpRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            Reindirizzato
          </span>
        );
      case 'bypassed':
        return (
          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#52698A] dark:text-[#A3BBE0]">
            <Waypoints className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            Bypass App
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#15803D] dark:text-[#6EE7B7]">
            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            Consentito
          </span>
        );
    }
  };

  return (
    <div className="space-y-6">
      {/* Stile 03 (One UI 7 / Google Home) × Nordic Sapphire Dark — Control Grid + Weekly Capsule Chart */}
      <section
        aria-label="Stato protezione senza root"
        data-testid="style3-overview-hero"
        className="space-y-4"
      >
        {/* Top Clean Header Row */}
        <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#93B4E2]">
              <span>OnePlus 15 · Android 16 (API 36)</span>
              <span aria-hidden="true">·</span>
              <span>ColorOS 16</span>
            </div>
            <div className="mt-1 flex flex-wrap items-center gap-3">
              <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-[#F1F5F9]">
                NextShield
              </h1>
              <span
                className={`inline-flex items-center gap-1.5 text-sm font-semibold ${
                  !config.protectionEnabled
                    ? 'text-[#93B4E2]'
                    : wifiState.isPausedByHomeWifi
                      ? 'text-[#F59E0B]'
                      : 'text-[#34D399]'
                }`}
              >
                <span
                  className={`w-2 h-2 rounded-full ${
                    !config.protectionEnabled
                      ? 'bg-[#64748B]'
                      : wifiState.isPausedByHomeWifi
                        ? 'bg-[#F59E0B]'
                        : 'bg-[#10B981]'
                  }`}
                  aria-hidden="true"
                />
                {!config.protectionEnabled
                  ? 'Scudo spento'
                  : wifiState.isPausedByHomeWifi
                    ? `In pausa su ${wifiState.networkLabel} (Pi-hole)`
                    : 'Scudo attivo'}
              </span>
            </div>
          </div>

          {/* Compact Engine Mode Switcher */}
          <div
            role="group"
            aria-label="Modalità di filtraggio senza root"
            className="inline-flex p-1 rounded-full bg-[#142646] border border-[#1E3764] self-start sm:self-auto"
          >
            <button
              type="button"
              onClick={() => onChangeEngineMode('vpn')}
              aria-pressed={config.engineMode === 'vpn'}
              className={`px-3.5 py-1.5 text-xs font-semibold rounded-full whitespace-nowrap transition-colors cursor-pointer ${
                config.engineMode === 'vpn'
                  ? 'bg-[#C7DDFE] text-[#0B1528]'
                  : 'text-[#A3BBE0] hover:text-white'
              }`}
            >
              VPN Locale (API 36)
            </button>
            <button
              type="button"
              onClick={() => onChangeEngineMode('proxy')}
              aria-pressed={config.engineMode === 'proxy'}
              className={`px-3.5 py-1.5 text-xs font-semibold rounded-full whitespace-nowrap transition-colors cursor-pointer ${
                config.engineMode === 'proxy'
                  ? 'bg-[#C7DDFE] text-[#0B1528]'
                  : 'text-[#A3BBE0] hover:text-white'
              }`}
            >
              Proxy :{config.colorOs.proxyPort}
            </button>
          </div>
        </div>

        {/* Main 12-Col Layout: 7-Col 2x2 Tactile Squircle Tiles + 5-Col Weekly Capsule Chart */}
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
          {/* 2x2 Tactile Squircle Control Tiles */}
          <div className="xl:col-span-7 flex flex-col gap-3.5">
            <div
              data-testid="overview-style3-tile-grid"
              className="grid grid-cols-1 sm:grid-cols-2 auto-rows-fr gap-3.5 flex-1"
            >
            {/* Tile 1: VPN Locale (Vibrant Cobalt Active Tile) */}
            <div
              data-testid="tile-vpn-locale"
              className={`rounded-[24px] p-5 flex flex-col justify-between h-full min-h-[152px] w-full transition-colors border ${
                config.protectionEnabled
                  ? 'bg-[#2563EB] border-[#3B82F6] text-white'
                  : 'bg-[#142646] border-[#1E3764] text-[#F1F5F9]'
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <span
                  className={`w-10 h-10 rounded-2xl inline-flex items-center justify-center ${
                    config.protectionEnabled
                      ? 'bg-white/20 text-white'
                      : 'bg-[#1E3764] text-[#93B4E2]'
                  }`}
                >
                  <ShieldCheck className="w-5 h-5" aria-hidden="true" />
                </span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={config.protectionEnabled}
                  aria-label={
                    config.protectionEnabled ? 'Sospendi protezione DNS' : 'Attiva protezione DNS'
                  }
                  onClick={onToggleProtection}
                  className={`relative w-12 h-7 rounded-full p-1 transition-colors cursor-pointer ${
                    config.protectionEnabled ? 'bg-white/25' : 'bg-[#0E1B33] border border-[#243E6B]'
                  }`}
                >
                  <span
                    className={`block w-5 h-5 rounded-full transition-transform ${
                      config.protectionEnabled
                        ? 'translate-x-5 bg-white'
                        : 'translate-x-0 bg-[#93B4E2]'
                    }`}
                  />
                </button>
              </div>
              <div className="mt-4">
                <p className="text-base font-semibold tracking-tight">
                  {config.engineMode === 'vpn' ? 'VPN Locale' : `Proxy :${config.colorOs.proxyPort}`}
                </p>
                <p
                  className={`mt-0.5 text-xs ${
                    config.protectionEnabled ? 'text-[#DBEAFE]' : 'text-[#93B4E2]'
                  }`}
                >
                  {config.protectionEnabled
                    ? `Attiva · ${provider.name} (${stats.avgDohLatencyMs} ms)`
                    : 'Tocca lo switch per riattivare'}
                </p>
              </div>
            </div>

            {/* Tile 2: Pi-hole Casa (Switch ON/OFF esplicito + Opzioni LAN) */}
            <div
              data-testid="tile-pihole-casa"
              onClick={() => {
                setShowPauseSelector(false);
                setShowPiHoleQuick((prev) => !prev);
              }}
              className={`rounded-[24px] p-5 flex flex-col justify-between h-full min-h-[152px] w-full text-left transition-colors cursor-pointer border ${
                config.piHoleSync.enabled
                  ? 'bg-[#C7DDFE] border-[#DBEAFE] text-[#0B1528] hover:bg-[#D5E6FE]'
                  : 'bg-[#142646] border-[#1E3764] text-[#F1F5F9] hover:bg-[#192F57]'
              }`}
            >
              <div className="flex items-start justify-between gap-3 w-full">
                <span
                  className={`w-10 h-10 rounded-2xl inline-flex items-center justify-center ${
                    config.piHoleSync.enabled
                      ? 'bg-[#0B1528]/12 text-[#1D4ED8]'
                      : 'bg-[#1E3764] text-[#93C5FD]'
                  }`}
                >
                  <Wifi className="w-5 h-5" aria-hidden="true" />
                </span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={config.piHoleSync.enabled}
                  aria-label="Attiva o disattiva modalità Pi-hole Casa"
                  data-testid="switch-pihole-casa"
                  onClick={(e) => {
                    e.stopPropagation();
                    onTogglePiHoleAutoSync();
                  }}
                  className={`relative w-12 h-7 rounded-full p-1 transition-colors cursor-pointer shrink-0 ${
                    config.piHoleSync.enabled ? 'bg-[#1D63ED]' : 'bg-[#0B1528]'
                  }`}
                >
                  <span
                    className={`block w-5 h-5 rounded-full transition-transform ${
                      config.piHoleSync.enabled
                        ? 'translate-x-5 bg-white'
                        : 'translate-x-0 bg-[#93B4E2]'
                    }`}
                  />
                </button>
              </div>
              <div className="mt-4">
                <p className="text-base font-semibold tracking-tight">Pi-hole Casa</p>
                <p
                  className={`mt-0.5 text-xs ${
                    config.piHoleSync.enabled ? 'text-[#1E3A5F]' : 'text-[#93B4E2]'
                  }`}
                >
                  {config.piHoleSync.enabled
                    ? wifiState.isPausedByHomeWifi
                      ? 'Attivo · Wi-Fi casa · Opzioni LAN ›'
                      : 'Attivo · Auto-sync · Opzioni LAN ›'
                    : 'Spento · Tocca switch · Opzioni LAN ›'}
                </p>
              </div>
            </div>

            {/* Tile 3: Pausa protezione — cambia completamente colore (ambra pieno) quando in pausa */}
            <button
              type="button"
              data-testid="tile-pausa-5m"
              onClick={() => {
                setShowPiHoleQuick(false);
                setShowPauseSelector((prev) => !prev);
              }}
              className={`rounded-[24px] p-5 border text-left flex flex-col justify-between h-full min-h-[152px] w-full transition-colors cursor-pointer ${
                activeTempAllows.length > 0
                  ? 'bg-[#F59E0B] hover:bg-[#FBBF24] border-[#FCD34D] text-[#0B1528]'
                  : showPauseSelector
                    ? 'bg-[#142646] hover:bg-[#192F57] border-[#F59E0B] text-[#F1F5F9]'
                    : 'bg-[#142646] hover:bg-[#192F57] border-[#1E3764] text-[#F1F5F9]'
              }`}
            >
              <div className="flex items-start justify-between gap-3 w-full">
                <span
                  className={`w-10 h-10 rounded-2xl inline-flex items-center justify-center ${
                    activeTempAllows.length > 0
                      ? 'bg-[#0B1528]/15 text-[#0B1528]'
                      : 'bg-[#F59E0B]/15 text-[#F59E0B]'
                  }`}
                >
                  <Pause className="w-5 h-5" aria-hidden="true" />
                </span>
                <span
                  className={`text-[11px] font-mono font-semibold px-2.5 py-0.5 rounded-full ${
                    activeTempAllows.length > 0
                      ? 'bg-[#0B1528] text-[#FCD34D]'
                      : 'bg-[#F59E0B]/20 text-[#FCD34D]'
                  }`}
                >
                  {activeTempAllows.length > 0
                    ? formatRemainingDuration(activeTempAllows[0].expiresAtMs, nowMs)
                    : 'Timer'}
                </span>
              </div>
              <div className="mt-4">
                <p
                  className={`text-base font-semibold tracking-tight ${
                    activeTempAllows.length > 0 ? 'text-[#0B1528]' : 'text-[#F1F5F9]'
                  }`}
                >
                  {activeTempAllows.length > 0 ? 'In pausa' : 'Pausa protezione'}
                </p>
                <p
                  className={`mt-0.5 text-xs ${
                    activeTempAllows.length > 0 ? 'text-[#142646]' : 'text-[#93B4E2]'
                  }`}
                >
                  {activeTempAllows.length > 0
                    ? `${activeTempAllows.length} sblocco temporaneo attivo · Tocca per gestire`
                    : 'Scegli durata (5m · 15m · 30m · 1h)'}
                </p>
              </div>
            </button>

            {/* Tile 4: Ripara App AI (Sparkle Ice-Blue Tile) */}
            <button
              type="button"
              data-testid="tile-ripara-ai"
              onClick={() => onNavigateSection('ai-repair')}
              className="rounded-[24px] p-5 bg-[#142646] hover:bg-[#192F57] border border-[#1E3764] text-left flex flex-col justify-between h-full min-h-[152px] w-full transition-colors cursor-pointer"
            >
              <div className="flex items-start justify-between gap-3 w-full">
                <span className="w-10 h-10 rounded-2xl bg-[#3B82F6]/20 text-[#C7DDFE] inline-flex items-center justify-center">
                  <Sparkles className="w-5 h-5" aria-hidden="true" />
                </span>
                <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-[#1E3764] text-[#93C5FD]">
                  AI Diff 15s
                </span>
              </div>
              <div className="mt-4">
                <p className="text-base font-semibold tracking-tight text-[#F1F5F9]">
                  Ripara App AI
                </p>
                <p className="mt-0.5 text-xs text-[#93B4E2]">
                  Trova il dominio bloccato che ferma un’app
                </p>
              </div>
            </button>
            </div>

            {showPauseSelector && (
              <div
                data-testid="overview-pause-selector"
                className="rounded-[20px] bg-[#0E1B33] border border-[#F59E0B]/40 p-4 flex flex-wrap items-center justify-between gap-3"
              >
                <div className="space-y-0.5">
                  <p className="text-xs font-semibold text-white">Selettore Pausa protezione</p>
                  <p className="text-[11px] text-[#93B4E2]">
                    Sblocca temporaneamente l’ultimo dominio bloccato o sospendi lo scudo:
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  {([5, 15, 60, 240] as const).map((mins) => (
                    <button
                      key={mins}
                      type="button"
                      onClick={() => {
                        const latestBlocked = logs.find((entry) => entry.verdict === 'blocked');
                        if (latestBlocked) {
                          onAddTemporaryAllow(latestBlocked.domain, mins);
                        } else {
                          onToggleProtection();
                        }
                        setShowPauseSelector(false);
                      }}
                      className="px-3 py-1.5 rounded-full bg-[#142646] hover:bg-[#C7DDFE] hover:text-[#0B1528] border border-[#243E6B] text-xs font-semibold text-[#E2ECFA] transition-colors cursor-pointer"
                    >
                      {mins >= 60 ? `${mins / 60}h` : `${mins}m`}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => setShowPauseSelector(false)}
                    className="px-2.5 py-1.5 rounded-full text-xs text-[#93B4E2] hover:text-white cursor-pointer"
                  >
                    Chiudi
                  </button>
                </div>
              </div>
            )}

            {showPiHoleQuick && (
              <div
                data-testid="overview-pihole-quick"
                className="rounded-[20px] bg-[#0E1B33] border border-[#93C5FD]/40 p-4 flex flex-wrap items-center justify-between gap-3"
              >
                <div className="space-y-0.5">
                  <p className="text-xs font-semibold text-white">Pi-hole Casa &amp; Wi-Fi LAN</p>
                  <p className="text-[11px] text-[#93B4E2]">
                    Sul Wi-Fi di casa NextShield passa il controllo al tuo Pi-hole LAN e sincronizza le regole.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      onUpdateWifiAutomation({
                        simulatedNetwork:
                          config.wifiAutomation.simulatedNetwork === 'home_wifi'
                            ? 'cellular_5g'
                            : 'home_wifi',
                        overrideForceShieldOnHomeWifi: false
                      });
                    }}
                    className="px-3 py-1.5 rounded-full bg-[#1E3764] hover:bg-[#27467C] text-xs font-semibold text-[#C7DDFE] cursor-pointer"
                  >
                    {config.wifiAutomation.simulatedNetwork === 'home_wifi'
                      ? 'Simula rete 5G'
                      : 'Simula Wi-Fi Casa'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowPiHoleQuick(false);
                      onNavigateSection('settings-pihole');
                    }}
                    className="px-3 py-1.5 rounded-full bg-[#3B82F6] hover:bg-[#2563EB] text-xs font-semibold text-white cursor-pointer"
                  >
                    Apri configurazione Pi-hole
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* 5-Col Weekly Rounded Capsule Bar Chart Card (Blocchi questa settimana) */}
          <div
            data-testid="weekly-capsule-chart-card"
            className="xl:col-span-5 rounded-[24px] bg-[#142646] border border-[#1E3764] p-5 flex flex-col justify-between gap-4"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-medium text-[#93B4E2]">Blocchi questa settimana</p>
                <p className="mt-1 text-3xl font-bold font-mono tabular-nums text-white tracking-tight">
                  {weeklyReport.totalBlockedWeek.toLocaleString('it-IT')}
                </p>
              </div>
              <span className="px-2.5 py-1 rounded-full bg-[#10B981]/15 text-[#34D399] text-xs font-semibold whitespace-nowrap">
                {stats.blockRatePercent}% bloccati
              </span>
            </div>

            {/* 7 Vertical Rounded Capsule Bars */}
            <div className="grid grid-cols-7 gap-2 items-end h-32 pt-2">
              {[
                { day: 'Lun', pct: 46, active: false },
                { day: 'Mar', pct: 64, active: false },
                { day: 'Mer', pct: 52, active: false },
                { day: 'Gio', pct: 84, active: false },
                { day: 'Ven', pct: 70, active: false },
                { day: 'Sab', pct: 98, active: true },
                { day: 'Dom', pct: 58, active: false }
              ].map((bar) => (
                <div key={bar.day} className="flex flex-col items-center gap-2 h-full justify-end">
                  <div className="w-full max-w-[26px] h-full rounded-full bg-[#0E1B33] flex items-end p-0.5">
                    <div
                      className={`w-full rounded-full transition-all ${
                        bar.active
                          ? 'bg-gradient-to-t from-[#2563EB] to-[#60A5FA]'
                          : 'bg-[#234176]'
                      }`}
                      style={{ height: `${bar.pct}%` }}
                    />
                  </div>
                  <span
                    className={`text-[11px] font-medium ${
                      bar.active ? 'text-[#C7DDFE] font-semibold' : 'text-[#93B4E2]'
                    }`}
                  >
                    {bar.day}
                  </span>
                </div>
              ))}
            </div>

            {/* Compact Engine Metrics Row */}
            <div className="grid grid-cols-3 gap-2 pt-3 border-t border-[#1E3764]">
              <div>
                <p className="text-[11px] text-[#93B4E2]">Regole</p>
                <p className="text-sm font-bold font-mono tabular-nums text-white">
                  {activeRules.toLocaleString('it-IT')}
                </p>
              </div>
              <div>
                <p className="text-[11px] text-[#93B4E2]">Cache RAM</p>
                <p className="text-sm font-bold font-mono tabular-nums text-[#34D399]">0,4 ms</p>
              </div>
              <div>
                <p className="text-[11px] text-[#93B4E2]">Nel registro</p>
                <p className="text-sm font-bold font-mono tabular-nums text-[#93C5FD]">
                  {blockedInLog}/{logs.length}
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Automazione Wi-Fi Casa (Pi-hole) Live Network Switcher */}
        <div
          data-testid="home-wifi-automation-bar"
          className="rounded-[22px] bg-[#142646] border border-[#1E3764] p-4 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3"
        >
          <div className="flex items-start gap-3 min-w-0">
            <span className="w-9 h-9 rounded-full bg-[#1E3764] text-[#93C5FD] inline-flex items-center justify-center shrink-0">
              <Wifi className="w-4 h-4" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <p className="text-xs font-semibold text-white">
                Automazione Wi-Fi di Casa (Pi-hole) · {wifiState.networkLabel}
              </p>
              <p className="text-[11px] text-[#A3BBE0] mt-0.5">{wifiState.statusDetail}</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <div
              role="group"
              aria-label="Simula rete attiva su OnePlus 15"
              className="inline-flex p-1 rounded-full bg-[#0E1B33] gap-1"
            >
              {(
                [
                  { id: 'cellular_5g', label: '5G' },
                  { id: 'home_wifi', label: config.wifiAutomation.trustedSsids[0] ?? 'Wi-Fi Casa' },
                  { id: 'public_wifi', label: 'Wi-Fi Esterno' }
                ] as { id: SimulatedNetworkType; label: string }[]
              ).map((net) => (
                <button
                  key={net.id}
                  type="button"
                  onClick={() =>
                    onUpdateWifiAutomation({
                      simulatedNetwork: net.id,
                      overrideForceShieldOnHomeWifi: false
                    })
                  }
                  className={`px-3 py-1 text-[11px] font-semibold rounded-full whitespace-nowrap cursor-pointer ${
                    config.wifiAutomation.simulatedNetwork === net.id
                      ? 'bg-[#C7DDFE] text-[#0B1528]'
                      : 'text-[#A3BBE0] hover:text-white'
                  }`}
                >
                  {net.label}
                </button>
              ))}
            </div>

            {wifiState.isPausedByHomeWifi && (
              <button
                type="button"
                onClick={() => onUpdateWifiAutomation({ overrideForceShieldOnHomeWifi: true })}
                className="px-3.5 py-1.5 text-[11px] font-semibold rounded-full bg-[#3B82F6] hover:bg-[#2563EB] text-white whitespace-nowrap cursor-pointer"
              >
                Forza Scudo comunque
              </button>
            )}
          </div>
        </div>
      </section>

      {/* Thematic Sub-Tab Bar: Keeps Panoramica organized instead of a long stacked wall */}
      <div
        role="tablist"
        aria-label="Sezioni della Panoramica"
        data-testid="overview-subtabs"
        className="inline-flex flex-wrap p-1.5 rounded-full bg-[#E3ECF9] dark:bg-[#142646] gap-1"
      >
        {(
          [
            { id: 'live', label: 'Live & Registro', badge: null },
            {
              id: 'diagnostics',
              label: 'Diagnostica & Sicurezza',
              badge: leakIssuesTotal > 0 ? `${leakIssuesTotal}` : null
            },
            { id: 'stats', label: 'Statistiche & Privacy', badge: null },
            {
              id: 'battery',
              label: 'Batteria & Loop',
              badge: burstSummary.activeBurstCount > 0 ? `${burstSummary.activeBurstCount}` : null
            }
          ] as { id: OverviewSubTab; label: string; badge: string | null }[]
        ).map((tab) => {
          const active = activeSubTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              data-testid={`overview-tab-${tab.id}`}
              aria-selected={active}
              onClick={() => setActiveSubTab(tab.id)}
              className={`inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-full whitespace-nowrap transition-colors cursor-pointer ${
                active
                  ? 'bg-[#C7DDFE] text-[#0B1528]'
                  : 'text-[#4B6384] dark:text-[#A3BBE0] hover:text-[#0F1C2E] dark:hover:text-white'
              }`}
            >
              <span>{tab.label}</span>
              {tab.badge && (
                <span
                  className={`px-1.5 py-0.5 rounded-full text-[10px] font-mono font-bold leading-none ${
                    active
                      ? 'bg-[#0B1528] text-[#C7DDFE]'
                      : 'bg-[#FB7185] text-[#0B1528]'
                  }`}
                >
                  {tab.badge}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Quick Health Overview Strip + Quick Unblock 5m (only on Live & Registro tab) */}
      {activeSubTab === 'live' && (
        <>
        <section
          aria-label="Stato rapido moduli NextShield"
          data-testid="overview-quick-hub"
          className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3"
        >
          <button
            type="button"
            onClick={() => setActiveSubTab('diagnostics')}
            className="rounded-[22px] bg-white dark:bg-[#142646] hover:ring-1 hover:ring-[#3B82F6] p-4 text-left space-y-1 transition-all cursor-pointer"
          >
            <p className="text-[11px] font-semibold text-[#52698A] dark:text-[#93C5FD]">
              Anti-Phishing &amp; Diagnostica
            </p>
            <p className="text-sm font-bold text-[#0F1C2E] dark:text-white">
              {config.antiPhishing.recentThreats.length} truffe bloccate · DNS {protectionSuite.score}%
            </p>
            <p className="text-[11px] text-[#52698A] dark:text-[#A3BBE0]">
              NRD {config.antiPhishing.nrdWindowDays}g, Leak IPv6 &amp; Sito Rotto →
            </p>
          </button>

          <button
            type="button"
            onClick={() => setActiveSubTab('stats')}
            className="rounded-[22px] bg-white dark:bg-[#142646] hover:ring-1 hover:ring-[#3B82F6] p-4 text-left space-y-1 transition-all cursor-pointer"
          >
            <p className="text-[11px] font-semibold text-[#52698A] dark:text-[#93C5FD]">
              Statistiche &amp; Privacy
            </p>
            <p className="text-sm font-bold text-[#0F1C2E] dark:text-white">
              {stats.totalBlocked.toLocaleString('it-IT')} bloccati · {weeklyReport.weekOverWeekDeltaPercent}%
            </p>
            <p className="text-[11px] text-[#52698A] dark:text-[#A3BBE0]">
              Top tracker, app rumorose &amp; mappa →
            </p>
          </button>

          <button
            type="button"
            onClick={() => setActiveSubTab('battery')}
            className="rounded-[22px] bg-white dark:bg-[#142646] hover:ring-1 hover:ring-[#3B82F6] p-4 text-left space-y-1 transition-all cursor-pointer"
          >
            <p className="text-[11px] font-semibold text-[#52698A] dark:text-[#93C5FD]">
              Batteria &amp; Loop
            </p>
            <p className="text-sm font-bold text-[#0F1C2E] dark:text-white">
              {batteryMetrics.estimatedDailyDrainPercent.toFixed(1).replace('.', ',')}%/g ·{' '}
              {burstSummary.activeBurstCount > 0
                ? `${burstSummary.activeBurstCount} loop`
                : '0 loop'}
            </p>
            <p className="text-[11px] text-[#52698A] dark:text-[#A3BBE0]">
              Ultra-Risparmio &amp; Burst Alert →
            </p>
          </button>

          <button
            type="button"
            data-testid="quick-hub-sentinel-btn"
            onClick={() => onNavigateSection('apps-sentinel')}
            className="rounded-[22px] bg-white dark:bg-[#142646] hover:ring-1 hover:ring-[#3B82F6] p-4 text-left space-y-1 transition-all cursor-pointer"
          >
            <p className="text-[11px] font-semibold text-[#52698A] dark:text-[#93C5FD]">
              Sentinel Nuove App (24h)
            </p>
            <p className="text-sm font-bold text-[#0F1C2E] dark:text-white">
              {sentinelObservingCount > 0
                ? `${sentinelObservingCount} app da verificare`
                : 'Tutte verificate'}
            </p>
            <p className="text-[11px] text-[#52698A] dark:text-[#A3BBE0]">
              Apri App &amp; Sentinel →
            </p>
          </button>
        </section>

        <QuickUnblock5mCard
          config={config}
          logs={logs}
          onUnblock5m={(domain) => onAddTemporaryAllow(domain, 5)}
          onRevokeUnblock={onRemoveTemporaryAllow}
        />

        <CaptivePortalPassCard
          config={config}
          onStartPass={onStartCaptivePortalPass}
          onEndPass={onEndCaptivePortalPass}
          onChangeDuration={onChangeCaptivePortalDuration}
          onToggleAutoDetect={onToggleCaptivePortalAutoDetect}
          onToggleLanScanShield={onToggleCaptivePortalLanScan}
        />
        </>
      )}

      {/* TAB: STATISTICHE & PRIVACY (Part 1: Statistiche + App più rumorose) */}
      {activeSubTab === 'stats' && (
        <>
      {/* Idea 01: Statistiche & Top Tracker Dashboard (Nordic Sapphire) */}
      <section
        aria-label="Statistiche traffico DNS e Top Tracker bloccati"
        data-testid="stats-top-trackers-section"
        className="rounded-[26px] bg-white dark:bg-[#142646] p-6 space-y-5"
      >
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="w-9 h-9 rounded-full bg-[#E3ECF9] dark:bg-[#1E3764] text-[#2563EB] dark:text-[#93C5FD] inline-flex items-center justify-center shrink-0">
              <Activity className="w-4 h-4" aria-hidden="true" />
            </span>
            <div>
              <h2 className="text-base font-semibold text-[#0F1C2E] dark:text-[#F1F5F9]">
                Statistiche &amp; Top Tracker Bloccati
              </h2>
              <p className="text-xs text-[#52698A] dark:text-[#A3BBE0]">
                Andamento orario Consentiti vs Bloccati · Picco attività alle {stats.peakLabel}
              </p>
            </div>
          </div>

          <div
            role="group"
            aria-label="Intervallo statistiche"
            className="inline-flex p-1 rounded-full bg-[#EEF4FC] dark:bg-[#0E1B33] gap-1 self-start sm:self-auto"
          >
            {(
              [
                { id: 'today', label: 'Oggi' },
                { id: '7d', label: '7 giorni' },
                { id: '30d', label: '30 giorni' }
              ] as { id: StatsRange; label: string }[]
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setStatsRange(opt.id)}
                className={`px-3.5 py-1 text-xs font-semibold rounded-full whitespace-nowrap cursor-pointer ${
                  statsRange === opt.id
                    ? 'bg-[#C7DDFE] text-[#0B1528]'
                    : 'text-[#52698A] dark:text-[#A3BBE0] hover:text-[#0F1C2E] dark:hover:text-white'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* 3 Impact KPI Chips */}
        <div className="grid grid-cols-3 gap-3">
          <div className="rounded-[18px] bg-[#EEF4FC] dark:bg-[#1E3764] p-3.5 text-center">
            <p className="font-mono text-lg sm:text-xl font-bold tabular-nums text-[#0F1C2E] dark:text-white">
              {stats.blockRatePercent.toFixed(1).replace('.', ',')}%
            </p>
            <p className="text-[11px] text-[#52698A] dark:text-[#A3BBE0] mt-0.5">% Blocco</p>
          </div>
          <div className="rounded-[18px] bg-[#EEF4FC] dark:bg-[#1E3764] p-3.5 text-center">
            <p className="font-mono text-lg sm:text-xl font-bold tabular-nums text-[#0F1C2E] dark:text-white">
              {stats.savedMegabytes.toFixed(1).replace('.', ',')} MB
            </p>
            <p className="text-[11px] text-[#52698A] dark:text-[#A3BBE0] mt-0.5">Risparmiati</p>
          </div>
          <div className="rounded-[18px] bg-[#EEF4FC] dark:bg-[#1E3764] p-3.5 text-center">
            <p className="font-mono text-lg sm:text-xl font-bold tabular-nums text-[#2563EB] dark:text-[#93C5FD]">
              {stats.totalBlocked.toLocaleString('it-IT')}
            </p>
            <p className="text-[11px] text-[#52698A] dark:text-[#A3BBE0] mt-0.5">Tracker fermati</p>
          </div>
        </div>

        {/* Hourly Bar Chart + Top Trackers Split */}
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
          <div className="xl:col-span-6 rounded-[20px] bg-[#EEF4FC] dark:bg-[#0E1B33] p-4 flex flex-col justify-between gap-3">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-[#0F1C2E] dark:text-white">
                Query per fascia oraria
              </span>
              <div className="flex items-center gap-3 text-[11px] text-[#52698A] dark:text-[#A3BBE0]">
                <span className="inline-flex items-center gap-1">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#3B82F6] inline-block" />
                  Consentiti
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#FB7185] inline-block" />
                  Bloccati
                </span>
              </div>
            </div>

            <div className="h-36 flex items-end gap-1.5 pt-2">
              {stats.buckets.map((bucket) => {
                const total = bucket.allowed + bucket.blocked;
                const totalPct = Math.max(12, Math.round((total / maxBucketTotal) * 100));
                const blockedPct = total > 0 ? Math.round((bucket.blocked / total) * 100) : 0;
                return (
                  <div
                    key={bucket.label}
                    title={`${bucket.label}:00 — ${bucket.allowed} consentiti, ${bucket.blocked} bloccati`}
                    className="flex-1 h-full flex flex-col items-center justify-end gap-1.5"
                  >
                    <div
                      className="w-full rounded-t-md bg-[#3B82F6] overflow-hidden flex flex-col justify-end transition-all"
                      style={{ height: `${totalPct}%` }}
                    >
                      <div
                        className="w-full bg-[#FB7185]"
                        style={{ height: `${blockedPct}%` }}
                      />
                    </div>
                    <span className="font-mono text-[10px] text-[#52698A] dark:text-[#8CA8D4]">
                      {bucket.label}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="xl:col-span-6 rounded-[20px] bg-[#EEF4FC] dark:bg-[#0E1B33] p-4 space-y-2.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-[#0F1C2E] dark:text-white">
                Top Tracker Bloccati
              </span>
              <span className="text-[11px] text-[#52698A] dark:text-[#A3BBE0]">
                Sblocco rapido 1-tap
              </span>
            </div>

            <div className="space-y-2">
              {stats.topTrackers.slice(0, 5).map((tracker, index) => (
                <div
                  key={tracker.domain}
                  className="rounded-[14px] bg-white dark:bg-[#142646] px-3 py-2 space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-mono text-xs font-medium text-[#0F1C2E] dark:text-white break-all leading-snug">
                        {index + 1}. {tracker.domain}
                      </p>
                      <p className="text-[10.5px] font-mono text-[#E11D48] dark:text-[#FDA4AF]">
                        {tracker.count.toLocaleString('it-IT')} blocchi
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => onAddTemporaryAllow(tracker.domain, 15)}
                        title={`Consenti ${tracker.domain} per 15 minuti`}
                        className="px-2 py-1 rounded-full bg-[#EEF4FC] dark:bg-[#1E3764] hover:bg-[#DCE8F8] dark:hover:bg-[#27467C] text-[#2563EB] dark:text-[#93C5FD] text-[10.5px] font-semibold cursor-pointer whitespace-nowrap"
                      >
                        15m
                      </button>
                      <button
                        type="button"
                        onClick={() => onQuickAddRule('whitelist', tracker.domain)}
                        className="px-2.5 py-1 rounded-full bg-[#C7DDFE] hover:bg-[#B2D1FD] text-[#0B1528] text-[11px] font-semibold cursor-pointer whitespace-nowrap"
                      >
                        Consenti
                      </button>
                    </div>
                  </div>
                  <div className="h-1.5 rounded-full bg-[#E3ECF9] dark:bg-[#0B1528] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[#FB7185]"
                      style={{ width: `${tracker.sharePercent}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Idea 04: Classifica "App più rumorose" (Tracker per App + Drill-Down) */}
      <section
        aria-label="Classifica App più rumorose"
        data-testid="noisy-apps-section"
        className="rounded-[26px] bg-white dark:bg-[#142646] p-6 space-y-5"
      >
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="w-9 h-9 rounded-full bg-[#E3ECF9] dark:bg-[#1E3764] text-[#2563EB] dark:text-[#93C5FD] inline-flex items-center justify-center shrink-0">
              <Smartphone className="w-4 h-4" aria-hidden="true" />
            </span>
            <div>
              <h2 className="text-base font-semibold text-[#0F1C2E] dark:text-[#F1F5F9]">
                App più rumorose (Tracker per App)
              </h2>
              <p className="text-xs text-[#52698A] dark:text-[#A3BBE0]">
                {totalNoisyAppBlocks.toLocaleString('it-IT')} tracker bloccati da{' '}
                {stats.noisyApps.length} app · Seleziona un’app per vedere i domini e filtrarla
              </p>
            </div>
          </div>

          <div
            role="group"
            aria-label="Intervallo classifica app rumorose"
            className="inline-flex p-1 rounded-full bg-[#EEF4FC] dark:bg-[#0E1B33] gap-1 self-start sm:self-auto"
          >
            {(
              [
                { id: 'today', label: 'Oggi' },
                { id: '7d', label: '7g' },
                { id: '30d', label: '30g' }
              ] as { id: StatsRange; label: string }[]
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setStatsRange(opt.id)}
                className={`px-3 py-1 text-xs font-semibold rounded-full whitespace-nowrap cursor-pointer ${
                  statsRange === opt.id
                    ? 'bg-[#C7DDFE] text-[#0B1528]'
                    : 'text-[#52698A] dark:text-[#A3BBE0] hover:text-[#0F1C2E] dark:hover:text-white'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
          {/* Left: Ranked Noisy Apps List */}
          <div className="xl:col-span-6 rounded-[20px] bg-[#EEF4FC] dark:bg-[#0E1B33] p-4 space-y-2">
            {stats.noisyApps.map((app, index) => {
              const isSelected = selectedNoisyApp?.packageName === app.packageName;
              return (
                <button
                  key={app.packageName}
                  type="button"
                  data-testid={`noisy-app-row-${app.packageName}`}
                  onClick={() => setSelectedNoisyAppPkg(app.packageName)}
                  className={`w-full text-left rounded-[14px] px-3.5 py-2.5 space-y-1.5 transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-[#DCEAFE] dark:bg-[#1D3560] ring-1 ring-[#3B82F6]'
                      : 'bg-white dark:bg-[#142646] hover:bg-[#F5F9FF] dark:hover:bg-[#192F56]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-[#0F1C2E] dark:text-white break-words leading-snug">
                        {index + 1}. {app.appName}
                      </p>
                      <p className="text-[11px] text-[#52698A] dark:text-[#A3BBE0] break-words leading-snug">
                        {app.category}
                        {app.bypassed ? ' · Split Tunnel attivo' : ''}
                      </p>
                    </div>
                    <div className="text-right font-mono tabular-nums shrink-0">
                      <p className="text-xs font-bold text-[#E11D48] dark:text-[#FDA4AF]">
                        {app.blockedCount.toLocaleString('it-IT')}
                      </p>
                      <p className="text-[10.5px] text-[#52698A] dark:text-[#8CA8D4]">
                        {app.sharePercent}%
                      </p>
                    </div>
                  </div>
                  <div className="h-1.5 rounded-full bg-[#E3ECF9] dark:bg-[#0B1528] overflow-hidden flex">
                    <div
                      className="h-full bg-[#FB7185]"
                      style={{ width: `${Math.max(12, Math.round(app.barPercent * 0.55))}%` }}
                    />
                    <div
                      className="h-full bg-[#3B82F6]"
                      style={{ width: `${Math.max(8, Math.round(app.barPercent * 0.45))}%` }}
                    />
                  </div>
                </button>
              );
            })}
          </div>

          {/* Right: Selected App Detail Drill-down */}
          {selectedNoisyApp && (
            <div
              data-testid="noisy-app-detail"
              className="xl:col-span-6 rounded-[20px] bg-[#EEF4FC] dark:bg-[#0E1B33] p-4 flex flex-col justify-between gap-4"
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h3 className="text-sm font-semibold text-[#0F1C2E] dark:text-white break-words leading-snug">
                      Dettaglio {selectedNoisyApp.appName}
                    </h3>
                    <p className="text-[11px] font-mono text-[#52698A] dark:text-[#8CA8D4] break-all leading-snug">
                      {selectedNoisyApp.packageName} ·{' '}
                      {selectedNoisyApp.blockedCount.toLocaleString('it-IT')} bloccati (
                      {selectedNoisyApp.sharePercent}%)
                    </p>
                  </div>
                  <span className="text-[11px] font-semibold text-[#2563EB] dark:text-[#93C5FD] shrink-0">
                    {selectedNoisyApp.bypassed ? 'Bypass attivo' : 'Protetta'}
                  </span>
                </div>

                {/* App Hourly Mini Chart */}
                <div className="rounded-[14px] bg-white dark:bg-[#142646] p-3">
                  <div className="h-24 flex items-end gap-1">
                    {selectedNoisyApp.hourlyBuckets.map((bucket) => {
                      const total = bucket.allowed + bucket.blocked;
                      const heightPct = Math.max(14, Math.round((total / maxNoisyAppBucket) * 100));
                      const blockedPct =
                        total > 0 ? Math.round((bucket.blocked / total) * 100) : 0;
                      return (
                        <div
                          key={bucket.label}
                          title={`${bucket.label}:00 — ${bucket.blocked} bloccati, ${bucket.allowed} consentiti`}
                          className="flex-1 h-full flex flex-col items-center justify-end gap-1"
                        >
                          <div
                            className="w-full rounded-t bg-[#3B82F6] overflow-hidden flex flex-col justify-end"
                            style={{ height: `${heightPct}%` }}
                          >
                            <div
                              className="w-full bg-[#FB7185]"
                              style={{ height: `${blockedPct}%` }}
                            />
                          </div>
                          <span className="font-mono text-[9px] text-[#52698A] dark:text-[#8CA8D4]">
                            {bucket.label}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Top Blocked Domains for this App */}
                <div className="space-y-1.5">
                  <p className="text-[11px] font-semibold text-[#52698A] dark:text-[#A3BBE0]">
                    Top domini bloccati per {selectedNoisyApp.appName}
                  </p>
                  {selectedNoisyApp.topBlockedDomains.slice(0, 4).map((item) => (
                    <div
                      key={item.domain}
                      className="rounded-[12px] bg-white dark:bg-[#142646] px-3 py-2 flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <p className="font-mono text-xs text-[#0F1C2E] dark:text-white break-all leading-snug">
                          {item.domain}
                        </p>
                        <p className="text-[10px] font-mono text-[#E11D48] dark:text-[#FDA4AF]">
                          {item.count.toLocaleString('it-IT')} blocchi
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => onAddTemporaryAllow(item.domain, 15)}
                        className="px-2.5 py-1 rounded-full bg-[#EEF4FC] dark:bg-[#1E3764] hover:bg-[#DCE8F8] dark:hover:bg-[#27467C] text-[#2563EB] dark:text-[#93C5FD] text-[10.5px] font-semibold shrink-0 cursor-pointer whitespace-nowrap"
                      >
                        Consenti 15m
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              {/* 2 Action Buttons matching Idea 04 Mockup */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                <button
                  type="button"
                  data-testid="noisy-app-filter-log-btn"
                  onClick={() => handleFilterLogByApp(selectedNoisyApp.appName)}
                  className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-full bg-[#3B82F6] hover:bg-[#2563EB] text-white text-xs font-semibold whitespace-nowrap cursor-pointer"
                >
                  <Filter className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>Filtra nel Registro DNS</span>
                </button>
                <button
                  type="button"
                  data-testid="noisy-app-split-tunnel-btn"
                  onClick={() => onToggleAppBypass(selectedNoisyApp.packageName)}
                  className={`inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-full text-xs font-semibold whitespace-nowrap cursor-pointer ${
                    selectedNoisyApp.bypassed
                      ? 'bg-[#C7DDFE] text-[#0B1528] hover:bg-[#B2D1FD]'
                      : 'bg-white dark:bg-[#142646] text-[#0F1C2E] dark:text-[#F1F5F9] border border-[#C6D4E8] dark:border-[#2A4370] hover:bg-[#E1ECFA] dark:hover:bg-[#1E3764]'
                  }`}
                >
                  <Waypoints className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>
                    {selectedNoisyApp.bypassed
                      ? 'Ripristina protezione'
                      : 'Escludi con Split Tunnel'}
                  </span>
                </button>
              </div>
            </div>
          )}
        </div>
      </section>
        </>
      )}

      {/* TAB: DIAGNOSTICA & SICUREZZA (Cassaforte Bancaria + Scudo AI & OEM + Auto-Guarisci App + Pixel Email + Anti-Phishing + Test DNS + Leak IPv6) */}
      {activeSubTab === 'diagnostics' && (
        <>
      {/* Wave 6 Proposta 02: Cassaforte App Bancarie (Isolamento Zero-Terze-Parti) */}
      <BankingVaultCard
        config={config}
        onToggleMaster={onToggleBankingVaultMaster}
        onToggleApp={onToggleBankingVaultApp}
        onIsolateAll={onIsolateAllBankingApps}
        onToggleNrdGuard={onToggleBankingVaultNrd}
        onSimulateBlock={onSimulateBankingTrackerBlock}
      />

      {/* Wave 6 Proposta 03: Scudo Telemetria AI & OEM (ColorOS · Scraper · Tastiera) */}
      <AiOemShieldCard
        config={config}
        onToggleMaster={onToggleAiOemMaster}
        onToggleCategory={onToggleAiOemCategory}
        onToggleExplicitAiChats={onToggleAiOemExplicitChats}
        onSimulateBlock={onSimulateAiOemBlock}
      />

      <SelfHealingCard
        config={config}
        onStartSelfHealing={onStartSelfHealing}
        onConfirmSelfHealing={onConfirmSelfHealing}
        onCancelSelfHealing={onCancelSelfHealing}
        onRemoveSavedException={onRemoveSelfHealingException}
      />

      <EmailClipboardGuardianCard
        config={config}
        onUpdateGuardian={onUpdateEmailGuardian}
        onAnalyzeClipboardUrl={onAnalyzeClipboardUrl}
        onSimulateEmailPixelBlock={onSimulateEmailPixelBlock}
        onNotify={onNotify}
      />

      <AntiPhishingShieldCard
        settings={config.antiPhishing}
        onUpdateSettings={onUpdateAntiPhishing}
        onSimulateThreat={onSimulatePhishingThreat}
        onTrustDomain={onTrustPhishingDomain}
        onRemoveTrustedDomain={onRemoveTrustedPhishingDomain}
        onAddCustomBrand={onAddCustomProtectedBrand}
        onRemoveCustomBrand={onRemoveCustomProtectedBrand}
        onRecordInspectedThreat={onRecordInspectedPhishingThreat}
        onDismissThreat={onDismissPhishingThreat}
      />

      {/* Idea 03: Test Protezione DNS Integrato (0-100%) */}
      <section
        aria-label="Test Protezione DNS Integrato"
        data-testid="dns-protection-test-section"
        className="rounded-[26px] bg-white dark:bg-[#142646] p-6 space-y-5"
      >
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="w-9 h-9 rounded-full bg-[#E3ECF9] dark:bg-[#1E3764] text-[#2563EB] dark:text-[#93C5FD] inline-flex items-center justify-center shrink-0">
              <ShieldCheck className="w-4 h-4" aria-hidden="true" />
            </span>
            <div>
              <h2 className="text-base font-semibold text-[#0F1C2E] dark:text-[#F1F5F9]">
                Test Protezione DNS Integrato (0–100%)
              </h2>
              <p className="text-xs text-[#52698A] dark:text-[#A3BBE0]">
                {protectionSuite.blockedCount} su {protectionSuite.totalCount} sonde bloccate ·
                Ultimo controllo {protectionSuite.testedAt}
              </p>
            </div>
          </div>

          <button
            type="button"
            data-testid="run-dns-protection-test-btn"
            onClick={handleRunProtectionSuite}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-full bg-[#3B82F6] hover:bg-[#2563EB] text-white text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
          >
            <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{suiteRunning ? 'Analisi sonde...' : 'Avvia test completo'}</span>
          </button>
        </div>

        <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
          {/* Left: Score Ring + 4 Category Bars + 1-Tap Recommendations */}
          <div className="xl:col-span-5 rounded-[20px] bg-[#EEF4FC] dark:bg-[#0E1B33] p-4 space-y-4">
            <div className="flex items-center gap-4">
              <div className="relative w-24 h-24 shrink-0 flex items-center justify-center">
                <svg className="w-24 h-24 -rotate-90" viewBox="0 0 96 96" aria-hidden="true">
                  <circle
                    cx="48"
                    cy="48"
                    r="40"
                    fill="none"
                    strokeWidth="8"
                    className="stroke-[#D7E4F8] dark:stroke-[#1E3764]"
                  />
                  <circle
                    cx="48"
                    cy="48"
                    r="40"
                    fill="none"
                    strokeWidth="8"
                    strokeLinecap="round"
                    strokeDasharray={251.2}
                    strokeDashoffset={251.2 * (1 - protectionSuite.score / 100)}
                    className={
                      protectionSuite.score >= 95
                        ? 'stroke-[#10B981] transition-all duration-300'
                        : protectionSuite.score >= 70
                          ? 'stroke-[#3B82F6] transition-all duration-300'
                          : 'stroke-[#FB7185] transition-all duration-300'
                    }
                  />
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center">
                  <span
                    data-testid="dns-protection-score"
                    className="font-mono text-xl font-bold tabular-nums text-[#0F1C2E] dark:text-white"
                  >
                    {protectionSuite.score}%
                  </span>
                  <span className="text-[10px] text-[#52698A] dark:text-[#8CA8D4]">
                    {protectionSuite.blockedCount}/{protectionSuite.totalCount}
                  </span>
                </div>
              </div>

              <div className="min-w-0 space-y-1">
                <p className="text-sm font-semibold text-[#0F1C2E] dark:text-white">
                  {protectionSuite.score === 100
                    ? 'Copertura DNS completa'
                    : protectionSuite.score >= 85
                      ? 'Protezione molto alta'
                      : 'Copertura migliorabile'}
                </p>
                <p className="text-xs text-[#52698A] dark:text-[#A3BBE0] leading-relaxed">
                  Valutazione diretta sul motore locale NextShield senza siti esterni né script del
                  browser.
                </p>
              </div>
            </div>

            <div className="space-y-2.5">
              {protectionSuite.categories.map((cat) => (
                <div key={cat.id} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-[#0F1C2E] dark:text-[#F1F5F9]">
                      {cat.label}
                    </span>
                    <span className="font-mono tabular-nums text-[#4B6384] dark:text-[#C7DDFE]">
                      {cat.blockedCount}/{cat.totalCount} ({cat.percent}%)
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-[#DCE6F5] dark:bg-[#142646] overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${
                        cat.percent === 100
                          ? 'bg-[#10B981]'
                          : cat.percent >= 70
                            ? 'bg-[#3B82F6]'
                            : 'bg-[#FB7185]'
                      }`}
                      style={{ width: `${cat.percent}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>

            {protectionSuite.recommendations.length > 0 && (
              <div className="space-y-2 pt-1">
                {protectionSuite.recommendations.map((rec) => (
                  <div
                    key={rec.id}
                    data-testid={`dns-test-rec-${rec.id}`}
                    className="rounded-[16px] bg-white dark:bg-[#142646] border border-[#C6D4E8] dark:border-[#2A4370] p-3 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-[#0F1C2E] dark:text-white">
                        {rec.title}
                      </p>
                      <p className="text-[11px] text-[#52698A] dark:text-[#A3BBE0] mt-0.5">
                        {rec.detail}
                      </p>
                    </div>
                    <button
                      type="button"
                      data-testid={`dns-test-rec-btn-${rec.id}`}
                      onClick={() => {
                        if (rec.actionType === 'enable_source' && rec.sourceId) {
                          onToggleSource(rec.sourceId);
                        } else if (rec.actionType === 'enable_protection') {
                          onToggleProtection();
                        } else if (rec.actionType === 'block_domain' && rec.domain) {
                          onQuickAddRule('blacklist', rec.domain);
                        }
                      }}
                      className="px-3 py-1.5 rounded-full bg-[#C7DDFE] hover:bg-[#B2D1FD] text-[#0B1528] text-[11px] font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      {rec.ctaLabel}
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Right: Probe Breakdown List */}
          <div className="xl:col-span-7 rounded-[20px] bg-[#EEF4FC] dark:bg-[#0E1B33] p-4 flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-semibold text-[#0F1C2E] dark:text-white">
                Dettaglio Sonde DNS ({filteredProbes.length})
              </p>
              <div className="inline-flex flex-wrap gap-1">
                {(
                  [
                    { id: 'all', label: 'Tutte' },
                    { id: 'ads', label: 'Annunci' },
                    { id: 'trackers', label: 'SDK' },
                    { id: 'coloros', label: 'ColorOS' },
                    { id: 'malware', label: 'Malware' }
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setProbeCategoryFilter(tab.id)}
                    className={`px-2.5 py-1 rounded-full text-[11px] font-semibold cursor-pointer ${
                      probeCategoryFilter === tab.id
                        ? 'bg-[#C7DDFE] text-[#0B1528]'
                        : 'bg-white dark:bg-[#142646] text-[#52698A] dark:text-[#A3BBE0]'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-72 overflow-y-auto pr-0.5">
              {filteredProbes.map((probe) => (
                <div
                  key={probe.domain}
                  className="rounded-[14px] bg-white dark:bg-[#142646] px-3 py-2 flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <p className="font-mono text-[11.5px] font-medium text-[#0F1C2E] dark:text-white break-all leading-snug">
                      {probe.domain}
                    </p>
                    <p className="text-[10.5px] text-[#52698A] dark:text-[#A3BBE0] break-words leading-snug">
                      {probe.label} · {probe.blocked ? `Bloccato ${probe.latencyMs}ms` : 'Non bloccato'}
                    </p>
                  </div>
                  {probe.blocked ? (
                    <span className="inline-flex items-center gap-1 text-[10.5px] font-semibold text-[#047857] dark:text-[#6EE7B7] shrink-0">
                      <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                      OK
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onQuickAddRule('blacklist', probe.domain)}
                      className="px-2.5 py-1 rounded-full bg-[#FB7185] hover:bg-[#F43F5E] text-[#0B1528] text-[10.5px] font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      Blocca
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Proposta 02: Test Leak DNS, IPv6 & Bypass Browser (Chrome / Brave) */}
      <DnsLeakDiagnosticCard
        config={config}
        onApplyFix={onApplyDnsLeakFix}
        onRerunDiagnostic={onRerunDnsLeakDiagnostic}
      />

      {/* Radar CNAME Cloaking (Smaschera Tracker Nascosti) */}
      <CnameCloakingRadarCard
        config={config}
        onToggleRadar={onToggleCnameRadar}
        onToggleException={onToggleCnameRadarException}
        onSimulateDetection={onSimulateCnameRadarDetection}
      />

      {/* Wave 4 Proposta 01: Scudo Banner Cookie & Popup Web (CMP Blocker) */}
      <CookieAnnoyanceShieldCard
        config={config}
        onToggleMaster={onToggleCookieShieldMaster}
        onToggleBankingSafeMode={onToggleCookieBankingSafeMode}
        onToggleModule={onToggleCookieShieldModule}
        onSimulateBlock={onSimulateCookieBannerBlock}
      />

      {/* Wave 4 Proposta 04: Scudo Video & Pre-Roll Web (Zero Schermo Nero) */}
      <VideoPrerollShieldCard
        config={config}
        onToggleMaster={onToggleVideoShieldMaster}
        onToggleZeroBlackScreenGuard={onToggleVideoZeroBlackScreen}
        onToggleModule={onToggleVideoShieldModule}
        onSimulateBlock={onSimulateVideoAdBlock}
      />

      {/* Diagnostica "Sito Rotto?" & Diff DNS 15s */}
      <BrokenSiteDebuggerCard
        config={config}
        logs={logs}
        onAddTemporaryAllow={onAddTemporaryAllow}
        onRemoveTemporaryAllow={onRemoveTemporaryAllow}
        onQuickAddRule={onQuickAddRule}
      />
        </>
      )}

      {/* TAB: BATTERIA & LOOP (Sleep-Guard + Monitor Batteria + Tracker Burst Alert + Watchdog ColorOS) */}
      {activeSubTab === 'battery' && (
        <>
      <SleepGuardCard
        config={config}
        onToggleSleepGuard={onToggleSleepGuard}
        onToggleVampireDomain={onToggleSleepGuardDomain}
      />

      {/* Idea 03: Monitor Batteria & Modalità Ultra-Risparmio */}
      <section
        aria-label="Monitor Batteria e Modalità Ultra-Risparmio"
        data-testid="battery-efficiency-card"
        className="rounded-[26px] bg-white dark:bg-[#142646] p-6 space-y-5"
      >
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-full bg-[#D1FAE5] dark:bg-[#0E3335] flex items-center justify-center text-[#047857] dark:text-[#6EE7B7] shrink-0">
              <BatteryCharging className="w-4 h-4" aria-hidden="true" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-[#0F1C2E] dark:text-[#F1F5F9]">
                Monitor Batteria &amp; Efficienza
              </h2>
              <p className="text-xs text-[#52698A] dark:text-[#A3BBE0]">
                Impatto reale su OnePlus 15 · ColorOS 16 · RAM indice ~{batteryMetrics.ramFootprintMb} MB
              </p>
            </div>
          </div>

          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#D1FAE5] dark:bg-[#0E3335] text-[#047857] dark:text-[#6EE7B7] text-xs font-semibold self-start sm:self-auto">
            {batteryMetrics.homeWifiSavingsActive
              ? 'Risparmio Wi-Fi Casa attivo'
              : config.batteryOptimization.ultraSaverEnabled
                ? 'Ultra-Risparmio attivo'
                : 'Profilo bilanciato'}
          </span>
        </div>

        <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
          {/* Left: Circular Drain Gauge + 3 Core Efficiency Metrics */}
          <div className="xl:col-span-6 rounded-[20px] bg-[#EEF4FC] dark:bg-[#0E1B33] p-4 flex flex-col sm:flex-row items-center gap-5">
            <div className="relative w-28 h-28 shrink-0 flex items-center justify-center">
              <svg viewBox="0 0 100 100" className="w-full h-full -rotate-90" aria-hidden="true">
                <circle
                  cx="50"
                  cy="50"
                  r="42"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="9"
                  className="text-[#D5E4FA] dark:text-[#1E3764]"
                />
                <circle
                  cx="50"
                  cy="50"
                  r="42"
                  fill="none"
                  stroke="#34D399"
                  strokeWidth="9"
                  strokeLinecap="round"
                  strokeDasharray={264}
                  strokeDashoffset={
                    264 -
                    (264 * Math.min(96, Math.max(15, 100 - batteryMetrics.estimatedDailyDrainPercent * 10))) /
                      100
                  }
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                <span
                  data-testid="battery-drain-estimate"
                  className="font-mono text-lg font-bold text-[#0F1C2E] dark:text-white leading-none"
                >
                  {batteryMetrics.estimatedDailyDrainPercent.toFixed(1).replace('.', ',')}%
                </span>
                <span className="text-[10px] text-[#52698A] dark:text-[#A3BBE0] mt-1">
                  / giorno
                </span>
              </div>
            </div>

            <div className="flex-1 w-full space-y-2.5">
              <div className="flex items-center justify-between gap-2 rounded-[14px] bg-white dark:bg-[#142646] px-3.5 py-2">
                <span className="text-xs text-[#52698A] dark:text-[#A3BBE0]">Cache DNS Hit</span>
                <span
                  data-testid="battery-cache-hit-rate"
                  className="font-mono text-sm font-bold text-[#047857] dark:text-[#6EE7B7]"
                >
                  {batteryMetrics.cacheHitRatePercent}% · TTL {batteryMetrics.activeCacheTtlSeconds}s
                </span>
              </div>
              <div className="flex items-center justify-between gap-2 rounded-[14px] bg-white dark:bg-[#142646] px-3.5 py-2">
                <span className="text-xs text-[#52698A] dark:text-[#A3BBE0]">Risvegli 5G evitati</span>
                <span
                  data-testid="battery-wakeups-avoided"
                  className="font-mono text-sm font-bold text-[#0F1C2E] dark:text-white"
                >
                  {batteryMetrics.radioWakeupsAvoided.toLocaleString('it-IT')}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2 rounded-[14px] bg-white dark:bg-[#142646] px-3.5 py-2">
                <span className="text-xs text-[#52698A] dark:text-[#A3BBE0]">CPU Idle (tun.read)</span>
                <span className="font-mono text-sm font-bold text-[#047857] dark:text-[#6EE7B7]">
                  {batteryMetrics.cpuIdlePercent.toFixed(1).replace('.', ',')}%
                </span>
              </div>
            </div>
          </div>

          {/* Right: HTTP/2 Connection Reuse Chart + Ultra-Saver Switch */}
          <div className="xl:col-span-6 flex flex-col gap-3">
            <div className="rounded-[20px] bg-[#EEF4FC] dark:bg-[#0E1B33] p-4 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-semibold text-[#0F1C2E] dark:text-white">
                  Connessioni DoH riutilizzate (HTTP/2)
                </p>
                <span className="font-mono text-xs font-bold text-[#2563EB] dark:text-[#93C5FD]">
                  {batteryMetrics.dohReusedPercent}% riuso TLS
                </span>
              </div>
              <div className="grid grid-cols-12 items-end gap-1.5 h-20 pt-2">
                {batteryMetrics.hourlyDohReuse.map((bucket) => {
                  const maxVal = 185;
                  const hPct = Math.max(12, Math.min(100, Math.round((bucket.reused / maxVal) * 100)));
                  return (
                    <div
                      key={bucket.label}
                      title={`${bucket.label}:00 — ${bucket.reused} riutilizzate, ${bucket.fresh} nuove`}
                      className="flex flex-col items-center gap-1 h-full justify-end"
                    >
                      <div
                        className="w-full rounded-t-[4px] bg-[#3B82F6]"
                        style={{ height: `${hPct}%` }}
                      />
                      <span className="text-[9px] font-mono text-[#52698A] dark:text-[#8CA8D4]">
                        {bucket.label}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="rounded-[20px] bg-[#EEF4FC] dark:bg-[#0E1B33] p-4 flex items-center justify-between gap-4">
              <div className="min-w-0">
                <p className="text-sm font-semibold text-[#0F1C2E] dark:text-white">
                  Modalità Ultra-Risparmio
                </p>
                <p className="text-[11.5px] text-[#52698A] dark:text-[#A3BBE0] mt-0.5">
                  Cache DNS 5 min · Pausa log UI a schermo spento · Risparmio modem 5G
                </p>
              </div>
              <button
                type="button"
                role="switch"
                data-testid="ultra-saver-toggle"
                aria-checked={config.batteryOptimization.ultraSaverEnabled}
                aria-label="Attiva o disattiva Modalità Ultra-Risparmio"
                onClick={onToggleUltraBatterySaver}
                className={`relative inline-flex h-8 w-14 shrink-0 items-center rounded-full transition-colors cursor-pointer ${
                  config.batteryOptimization.ultraSaverEnabled
                    ? 'bg-[#3B82F6]'
                    : 'bg-[#CBD5E1] dark:bg-[#233963]'
                }`}
              >
                <span
                  className={`inline-block h-6 w-6 rounded-full bg-white transition-transform ${
                    config.batteryOptimization.ultraSaverEnabled ? 'translate-x-7' : 'translate-x-1'
                  }`}
                />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <button
                type="button"
                role="switch"
                aria-checked={config.batteryOptimization.pauseLogsOnScreenOff}
                onClick={() =>
                  onUpdateBatteryOptimization({
                    pauseLogsOnScreenOff: !config.batteryOptimization.pauseLogsOnScreenOff
                  })
                }
                className="px-3.5 py-2 rounded-[14px] bg-[#EEF4FC] dark:bg-[#0E1B33] flex items-center justify-between gap-2 text-left cursor-pointer"
              >
                <span className="text-[11px] font-medium text-[#0F1C2E] dark:text-[#E2ECFA]">
                  Stop log a schermo spento
                </span>
                <span
                  className={`text-[10.5px] font-semibold ${
                    config.batteryOptimization.pauseLogsOnScreenOff
                      ? 'text-[#047857] dark:text-[#6EE7B7]'
                      : 'text-[#52698A] dark:text-[#8CA8D4]'
                  }`}
                >
                  {config.batteryOptimization.pauseLogsOnScreenOff ? 'ON' : 'OFF'}
                </span>
              </button>
              <button
                type="button"
                role="switch"
                aria-checked={config.batteryOptimization.http2ConnectionPool}
                onClick={() =>
                  onUpdateBatteryOptimization({
                    http2ConnectionPool: !config.batteryOptimization.http2ConnectionPool
                  })
                }
                className="px-3.5 py-2 rounded-[14px] bg-[#EEF4FC] dark:bg-[#0E1B33] flex items-center justify-between gap-2 text-left cursor-pointer"
              >
                <span className="text-[11px] font-medium text-[#0F1C2E] dark:text-[#E2ECFA]">
                  Pool DoH HTTP/2
                </span>
                <span
                  className={`text-[10.5px] font-semibold ${
                    config.batteryOptimization.http2ConnectionPool
                      ? 'text-[#047857] dark:text-[#6EE7B7]'
                      : 'text-[#52698A] dark:text-[#8CA8D4]'
                  }`}
                >
                  {config.batteryOptimization.http2ConnectionPool ? 'ON' : 'OFF'}
                </span>
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Proposta 05: Allarme Picchi & Loop Batteria (Tracker Burst Alert) */}
      <TrackerBurstAlertCard
        config={config}
        onUpdateBurstSettings={onUpdateTrackerBurstAlert}
        onMitigateAppBurst={onMitigateAppBurst}
        onMitigateAllBursts={onMitigateAllBursts}
        onAddTemporaryAllow={onAddTemporaryAllow}
      />
        </>
      )}

      {/* TAB: STATISTICHE & PRIVACY (Part 2: Report Privacy Settimanale & Mappa Tracker) */}
      {activeSubTab === 'stats' && (
      <section
        aria-label="Report Privacy Settimanale e Mappa Geografica Tracker"
        data-testid="weekly-privacy-report-card"
        className="rounded-[26px] bg-white dark:bg-[#142646] p-6 space-y-5"
      >
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="w-9 h-9 rounded-full bg-[#E3ECF9] dark:bg-[#1E3764] text-[#2563EB] dark:text-[#93C5FD] inline-flex items-center justify-center shrink-0">
              <Globe className="w-4 h-4" aria-hidden="true" />
            </span>
            <div>
              <h2 className="text-base font-semibold text-[#0F1C2E] dark:text-[#F1F5F9]">
                Report Privacy Settimanale &amp; Mappa Tracker
              </h2>
              <p className="text-xs text-[#52698A] dark:text-[#A3BBE0]">
                Ultimi 7 giorni ·{' '}
                <span className="font-semibold text-[#047857] dark:text-[#6EE7B7]">
                  {weeklyReport.weekOverWeekDeltaPercent}% tracker
                </span>{' '}
                rispetto alla scorsa settimana
              </p>
            </div>
          </div>

          <button
            type="button"
            role="switch"
            data-testid="sunday-digest-toggle"
            aria-checked={config.privacyReport.sundayDigestNotification}
            onClick={() =>
              onUpdatePrivacyReport({
                sundayDigestNotification: !config.privacyReport.sundayDigestNotification
              })
            }
            className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#EEF4FC] dark:bg-[#0E1B33] text-xs font-medium text-[#0F1C2E] dark:text-[#DCE8FA] self-start sm:self-auto cursor-pointer"
          >
            <span>Notifica domenica</span>
            <span
              className={`font-semibold ${
                config.privacyReport.sundayDigestNotification
                  ? 'text-[#047857] dark:text-[#6EE7B7]'
                  : 'text-[#52698A] dark:text-[#8CA8D4]'
              }`}
            >
              {config.privacyReport.sundayDigestNotification ? 'ON' : 'OFF'}
            </span>
          </button>
        </div>

        {/* 3 Weekly KPI Tiles */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="rounded-[20px] bg-[#EEF4FC] dark:bg-[#0E1B33] px-4 py-3.5 text-center">
            <p
              data-testid="weekly-report-trackers"
              className="font-mono text-2xl font-bold tabular-nums text-[#0F1C2E] dark:text-white"
            >
              {weeklyReport.totalBlockedWeek.toLocaleString('it-IT')}
            </p>
            <p className="text-xs text-[#52698A] dark:text-[#A3BBE0] mt-0.5">Tracker fermati (7g)</p>
          </div>
          <div className="rounded-[20px] bg-[#EEF4FC] dark:bg-[#0E1B33] px-4 py-3.5 text-center">
            <p className="font-mono text-2xl font-bold tabular-nums text-[#2563EB] dark:text-[#93C5FD]">
              {weeklyReport.saved5gMegabytes.toFixed(1).replace('.', ',')} MB
            </p>
            <p className="text-xs text-[#52698A] dark:text-[#A3BBE0] mt-0.5">5G risparmiati</p>
          </div>
          <div className="rounded-[20px] bg-[#EEF4FC] dark:bg-[#0E1B33] px-4 py-3.5 text-center">
            <p className="font-mono text-2xl font-bold tabular-nums text-[#047857] dark:text-[#6EE7B7]">
              +{weeklyReport.savedBatteryMinutes} min
            </p>
            <p className="text-xs text-[#52698A] dark:text-[#A3BBE0] mt-0.5">Batteria stimata</p>
          </div>
        </div>

        <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
          {/* Company Breakdown */}
          <div className="xl:col-span-6 rounded-[20px] bg-[#EEF4FC] dark:bg-[#0E1B33] p-4 space-y-3">
            <p className="text-xs font-semibold text-[#0F1C2E] dark:text-white">
              Reti traccianti bloccate per azienda
            </p>
            <div className="space-y-2.5">
              {weeklyReport.companies.map((item) => {
                const barColor =
                  item.accent === 'coral'
                    ? 'bg-[#FB7185]'
                    : item.accent === 'ice'
                      ? 'bg-[#93C5FD]'
                      : item.accent === 'emerald'
                        ? 'bg-[#6EE7B7]'
                        : 'bg-[#3B82F6]';
                return (
                  <div key={item.company} className="space-y-1">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-medium text-[#0F1C2E] dark:text-[#F1F5F9]">
                        {item.company}
                      </span>
                      <span className="font-mono tabular-nums text-[#52698A] dark:text-[#A3BBE0]">
                        {item.blockedCount.toLocaleString('it-IT')} ({item.sharePercent}%)
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-white dark:bg-[#142646] overflow-hidden">
                      <div
                        className={`h-full rounded-full ${barColor}`}
                        style={{ width: `${item.barPercent}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Minimal Geographic Telemetry Map */}
          <div className="xl:col-span-6 rounded-[20px] bg-[#EEF4FC] dark:bg-[#0E1B33] p-4 space-y-3 flex flex-col justify-between">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-semibold text-[#0F1C2E] dark:text-white">
                Destinazione geografica telemetria bloccata
              </p>
              <button
                type="button"
                onClick={() => onNavigateSection('settings-dns-privacy')}
                className="text-[11px] font-semibold text-[#2563EB] dark:text-[#93C5FD] hover:underline whitespace-nowrap cursor-pointer"
              >
                DoQ &amp; Pulizia Link →
              </button>
            </div>

            <div className="relative rounded-[16px] bg-[#0B1528] p-3 overflow-hidden">
              <svg
                viewBox="0 0 360 140"
                className="w-full h-32"
                role="img"
                aria-label="Mappa sintetica destinazioni geografiche telemetria bloccata"
              >
                {/* Stylized continent silhouettes */}
                <path
                  d="M28,36 L76,26 L104,44 L94,68 L68,78 L52,96 L38,72 Z"
                  fill="#193058"
                />
                <path
                  d="M72,88 L94,86 L106,108 L92,130 L76,120 Z"
                  fill="#193058"
                />
                <path
                  d="M150,28 L206,24 L214,50 L182,58 L156,52 Z"
                  fill="#1D3663"
                />
                <path
                  d="M158,60 L204,60 L214,92 L192,124 L168,108 L154,84 Z"
                  fill="#193058"
                />
                <path
                  d="M214,32 L298,28 L314,58 L286,84 L244,78 L218,62 Z"
                  fill="#1D3663"
                />
                <path
                  d="M278,96 L318,94 L326,118 L296,124 L276,114 Z"
                  fill="#193058"
                />

                {/* USA Pin */}
                <circle cx="68" cy="52" r="14" fill="#3B82F6" fillOpacity="0.25" />
                <circle cx="68" cy="52" r="6" fill="#3B82F6" />
                <text x="68" y="34" textAnchor="middle" fill="#C7DDFE" fontSize="10" fontWeight="700">
                  USA {weeklyReport.regions.find((r) => r.id === 'us')?.sharePercent ?? 54}%
                </text>

                {/* UE Pin */}
                <circle cx="182" cy="42" r="11" fill="#C7DDFE" fillOpacity="0.22" />
                <circle cx="182" cy="42" r="5" fill="#C7DDFE" />
                <text x="182" y="25" textAnchor="middle" fill="#F1F5F9" fontSize="10" fontWeight="700">
                  UE {weeklyReport.regions.find((r) => r.id === 'eu')?.sharePercent ?? 12}%
                </text>

                {/* Cina Pin */}
                <circle cx="272" cy="58" r="13" fill="#FB7185" fillOpacity="0.25" />
                <circle cx="272" cy="58" r="5.5" fill="#FB7185" />
                <text x="272" y="40" textAnchor="middle" fill="#FDA4AF" fontSize="10" fontWeight="700">
                  Cina {weeklyReport.regions.find((r) => r.id === 'cn')?.sharePercent ?? 30}%
                </text>

                {/* Altro Pin */}
                <circle cx="298" cy="108" r="9" fill="#6EE7B7" fillOpacity="0.22" />
                <circle cx="298" cy="108" r="4" fill="#6EE7B7" />
                <text x="298" y="94" textAnchor="middle" fill="#6EE7B7" fontSize="9.5" fontWeight="700">
                  Altro {weeklyReport.regions.find((r) => r.id === 'other')?.sharePercent ?? 4}%
                </text>
              </svg>
            </div>

            <div className="grid grid-cols-4 gap-2 text-center">
              {weeklyReport.regions.map((region) => (
                <div
                  key={region.id}
                  className="rounded-xl bg-white dark:bg-[#142646] px-2 py-1.5"
                >
                  <p className="font-mono text-xs font-bold text-[#0F1C2E] dark:text-white">
                    {region.sharePercent}%
                  </p>
                  <p className="text-[10.5px] text-[#52698A] dark:text-[#A3BBE0]">{region.label}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>
      )}

      {/* Split Tunnel & Watchdog ColorOS 16 inside Batteria & Loop */}
      {activeSubTab === 'battery' && (
      <section
        aria-label="Stato Split Tunnel e ColorOS 16"
        className="rounded-[26px] bg-white dark:bg-[#142646] p-6 space-y-3"
      >
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-base font-semibold text-[#0F1C2E] dark:text-[#F1F5F9]">
            Split Tunnel &amp; ColorOS 16
          </h2>
          <button
            type="button"
            onClick={() => onNavigateSection('settings-coloros')}
            className="text-xs font-semibold text-[#2563EB] dark:text-[#93C5FD] hover:underline cursor-pointer"
          >
            Coesistenza VPN &amp; ColorOS →
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => onNavigateSection('apps')}
            className="rounded-[18px] bg-[#EEF4FC] dark:bg-[#1E3764] hover:bg-[#E1ECFA] dark:hover:bg-[#254378] px-4 py-3.5 flex items-center justify-between gap-3 text-left cursor-pointer"
          >
            <div className="flex items-center gap-3 min-w-0">
              <Smartphone className="w-4 h-4 text-[#2563EB] dark:text-[#93C5FD] shrink-0" aria-hidden="true" />
              <div className="min-w-0">
                <p className="text-sm font-medium text-[#0F1C2E] dark:text-white break-words leading-snug">
                  {bypassedCount} app escluse dal tunnel
                </p>
                <p className="text-xs text-[#52698A] dark:text-[#A3BBE0] break-words leading-snug">
                  OTA ColorOS, Android Auto e app bancarie
                </p>
              </div>
            </div>
            <span className="text-xs font-semibold text-[#2563EB] dark:text-[#C7DDFE] shrink-0">
              Apri
            </span>
          </button>

          <button
            type="button"
            onClick={() => onNavigateSection('settings-coloros')}
            className="rounded-[18px] bg-[#EEF4FC] dark:bg-[#1E3764] hover:bg-[#E1ECFA] dark:hover:bg-[#254378] px-4 py-3.5 flex items-center justify-between gap-3 text-left cursor-pointer"
          >
            <div className="flex items-center gap-3 min-w-0">
              <BatteryCharging className="w-4 h-4 text-[#2563EB] dark:text-[#93C5FD] shrink-0" aria-hidden="true" />
              <div className="min-w-0">
                <p className="text-sm font-medium text-[#0F1C2E] dark:text-white break-words leading-snug">
                  Watchdog batteria e API 36 attivo
                </p>
                <p className="text-xs text-[#52698A] dark:text-[#A3BBE0] break-words leading-snug">
                  Dual-Stack IPv4/IPv6 + FGS specialUse
                </p>
              </div>
            </div>
            <CheckCircle2 className="w-5 h-5 text-[#2563EB] dark:text-[#93C5FD] shrink-0" aria-hidden="true" />
          </button>
        </div>
      </section>
      )}

      {/* TAB: LIVE & REGISTRO (Verifica dominio + Registro traffico filtrato) */}
      {activeSubTab === 'live' && (
        <>
      {/* Domain Verification Tester */}
      <section
        aria-label="Verifica risoluzione dominio"
        className="rounded-[26px] bg-white dark:bg-[#142646] p-6 space-y-4"
      >
        <div>
          <h2 className="text-base font-semibold text-[#0F1C2E] dark:text-[#F1F5F9]">
            Verifica dominio in tempo reale
          </h2>
          <p className="mt-0.5 text-xs text-[#52698A] dark:text-[#A3BBE0]">
            Testa come il motore NextShield risolve qualsiasi host rispetto a whitelist,
            reindirizzamenti e liste importate.
          </p>
        </div>

        <form onSubmit={handleTestSubmit} className="flex flex-col sm:flex-row gap-3" noValidate>
          <div className="flex-1">
            <label htmlFor="domain-tester-input" className="sr-only">
              Dominio da verificare
            </label>
            <input
              id="domain-tester-input"
              type="text"
              value={testInput}
              onChange={(e) => {
                setTestInput(e.target.value);
                if (testError) setTestError(null);
              }}
              placeholder="es. ads.doubleclick.net o adx.ads.oppomobile.com"
              className="w-full px-4 py-2.5 text-sm font-mono bg-[#EEF4FC] dark:bg-[#1E3764] rounded-full text-[#0F1C2E] dark:text-white placeholder:text-[#6B83A6] dark:placeholder:text-[#8CA8D4] focus:outline-none focus:ring-2 focus:ring-[#3B82F6]"
            />
          </div>
          <button
            type="submit"
            className="px-5 py-2.5 text-xs font-semibold rounded-full bg-[#3B82F6] hover:bg-[#2563EB] text-white whitespace-nowrap shrink-0 cursor-pointer"
          >
            Testa dominio
          </button>
        </form>

        <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-[#52698A] dark:text-[#A3BBE0]">
          <span>Esempi:</span>
          {EXAMPLE_TEST_DOMAINS.map((sample) => (
            <button
              key={sample}
              type="button"
              onClick={() => {
                setTestInput(sample);
                runDomainTest(sample);
              }}
              className="font-mono text-[#2563EB] dark:text-[#C7DDFE] hover:underline underline-offset-4 cursor-pointer"
            >
              {sample}
            </button>
          ))}
        </div>

        {testError && (
          <p role="alert" className="text-xs font-medium text-[#DC2626] dark:text-[#FCA5A5]">
            {testError}
          </p>
        )}

        {testResult && (
          <div
            data-testid="domain-test-result"
            className="rounded-[18px] bg-[#EEF4FC] dark:bg-[#1E3764] p-4 flex flex-col md:flex-row md:items-center md:justify-between gap-4"
          >
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-3">
                <span className="font-mono text-sm font-semibold text-[#0F1C2E] dark:text-white">
                  {testResult.normalizedDomain}
                </span>
                {renderVerdictLabel(testResult.verdict)}
                <span className="text-xs font-mono tabular-nums text-[#52698A] dark:text-[#A3BBE0]">
                  → {testResult.resolvedIp} · {testResult.latencyMs} ms
                </span>
              </div>
              <p className="text-xs text-[#52698A] dark:text-[#A3BBE0]">{testResult.reason}</p>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {testResult.verdict === 'blocked' ? (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      onAddTemporaryAllow(testResult.normalizedDomain, 15);
                      const now = Date.now();
                      setTestResult(
                        evaluateDomain(
                          testResult.normalizedDomain,
                          {
                            ...config,
                            temporaryAllowlist: [
                              {
                                id: 'preview-tmp',
                                host: testResult.normalizedDomain,
                                durationMinutes: 15,
                                createdAtMs: now,
                                expiresAtMs: now + 15 * 60_000
                              },
                              ...config.temporaryAllowlist
                            ]
                          },
                          undefined,
                          now
                        )
                      );
                    }}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-full bg-[#3B82F6] text-white cursor-pointer whitespace-nowrap"
                  >
                    <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                    Consenti 15m
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onQuickAddRule('whitelist', testResult.normalizedDomain);
                      setTestResult(
                        evaluateDomain(testResult.normalizedDomain, {
                          ...config,
                          whitelist: [
                            ...config.whitelist,
                            {
                              id: 'preview',
                              host: testResult.normalizedDomain,
                              addedAt: new Date().toISOString().slice(0, 10)
                            }
                          ]
                        })
                      );
                    }}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-full bg-[#C7DDFE] text-[#0B1528] cursor-pointer whitespace-nowrap"
                  >
                    <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                    Consenti sempre
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    onQuickAddRule('blacklist', testResult.normalizedDomain);
                    setTestResult(
                      evaluateDomain(testResult.normalizedDomain, {
                        ...config,
                        blacklist: [
                          ...config.blacklist,
                          {
                            id: 'preview',
                            host: testResult.normalizedDomain,
                            addedAt: new Date().toISOString().slice(0, 10)
                          }
                        ]
                      })
                    );
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-full bg-[#3B82F6] text-white cursor-pointer whitespace-nowrap"
                >
                  <Ban className="w-3.5 h-3.5" aria-hidden="true" />
                  Blocca dominio
                </button>
              )}
            </div>
          </div>
        )}
      </section>

      {/* Live DNS / Proxy Traffic Log + Idea 01 Whitelist a Tempo */}
      <section
        ref={trafficLogRef}
        id="traffic-log-section"
        aria-label="Registro richieste DNS e Proxy"
        className="rounded-[26px] bg-white dark:bg-[#142646] overflow-hidden"
      >
        <div className="p-6 pb-4 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-[#0F1C2E] dark:text-[#F1F5F9]">
                Registro traffico filtrato (OnePlus 15)
              </h2>
              <p className="mt-0.5 text-xs text-[#52698A] dark:text-[#A3BBE0]">
                Valutazione live · Tocca Consenti su un dominio bloccato per sbloccarlo 15m, 1h, 4h o sempre.
              </p>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={onSimulatePacket}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-full bg-[#EEF4FC] dark:bg-[#1E3764] text-[#0F1C2E] dark:text-[#F1F5F9] hover:bg-[#DCE8F8] dark:hover:bg-[#254378] whitespace-nowrap cursor-pointer"
              >
                <Play className="w-3.5 h-3.5" aria-hidden="true" />
                Simula richiesta
              </button>

              <button
                type="button"
                onClick={onClearLogs}
                aria-label="Svuota registro traffico"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-full bg-[#EEF4FC] dark:bg-[#1E3764] text-[#52698A] dark:text-[#A3BBE0] hover:text-[#0F1C2E] dark:hover:text-white whitespace-nowrap cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                Svuota
              </button>
            </div>
          </div>

          {/* Active Temporary Whitelist Countdown Strip (Idea 01) */}
          {activeTempAllows.length > 0 && (
            <div
              data-testid="active-temp-allows-panel"
              className="rounded-[18px] bg-[#EEF4FC] dark:bg-[#0E1B33] p-4 space-y-2.5"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-semibold text-[#0F1C2E] dark:text-white">
                  <Clock className="w-4 h-4 text-[#3B82F6] shrink-0" aria-hidden="true" />
                  <span>Sblocchi a tempo attivi ({activeTempAllows.length})</span>
                </div>
                <span className="text-[11px] text-[#52698A] dark:text-[#8CA8D4]">
                  Ri-blocco automatico a scadenza
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                {activeTempAllows.map((rule) => {
                  const totalMs = Math.max(1000, rule.durationMinutes * 60_000);
                  const remainingMs = Math.max(0, rule.expiresAtMs - nowMs);
                  const progressPct = Math.max(2, Math.min(100, Math.round((remainingMs / totalMs) * 100)));
                  return (
                    <div
                      key={rule.id}
                      data-testid={`temp-allow-card-${rule.host}`}
                      className="rounded-[14px] bg-white dark:bg-[#142646] px-3.5 py-2.5 space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <p className="font-mono text-xs font-semibold text-[#0F1C2E] dark:text-white break-all leading-snug">
                            {rule.host}
                          </p>
                          <p className="font-mono tabular-nums text-[11px] text-[#2563EB] dark:text-[#93C5FD]">
                            {formatRemainingDuration(rule.expiresAtMs, nowMs)} rimanenti
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => onRemoveTemporaryAllow(rule.host)}
                          className="px-3 py-1 rounded-full bg-[#C7DDFE] hover:bg-[#B2D1FD] text-[#0B1528] text-[11px] font-semibold shrink-0 cursor-pointer whitespace-nowrap"
                        >
                          Ri-blocca ora
                        </button>
                      </div>
                      <div className="h-1.5 rounded-full bg-[#E3ECF9] dark:bg-[#0B1528] overflow-hidden">
                        <div
                          className="h-full rounded-full bg-[#3B82F6] transition-all"
                          style={{ width: `${progressPct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Quick Timed Whitelist Action Sheet for Selected Blocked Domain */}
          {timedPickerDomain && (
            <div
              data-testid="timed-allow-picker-bar"
              className="rounded-[18px] bg-[#E3EEFD] dark:bg-[#1E3764] p-4 flex flex-col md:flex-row md:items-center md:justify-between gap-3"
            >
              <div className="min-w-0">
                <p className="text-xs font-semibold text-[#0F1C2E] dark:text-white">
                  Gestisci{' '}
                  <span className="font-mono text-[#2563EB] dark:text-[#C7DDFE]">
                    {timedPickerDomain}
                  </span>
                </p>
                <p className="text-[11px] text-[#52698A] dark:text-[#A3BBE0]">
                  Scegli per quanto tempo consentire il dominio prima del ri-blocco automatico.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {(
                  [
                    { mins: 15, label: 'Consenti 15 min' },
                    { mins: 60, label: 'Consenti 1 ora' },
                    { mins: 240, label: 'Consenti 4 ore' }
                  ] as { mins: TemporaryAllowDurationMinutes; label: string }[]
                ).map((opt) => (
                  <button
                    key={opt.mins}
                    type="button"
                    onClick={() => {
                      onAddTemporaryAllow(timedPickerDomain, opt.mins);
                      setTimedPickerDomain(null);
                    }}
                    className="px-3 py-1.5 rounded-full bg-[#3B82F6] hover:bg-[#2563EB] text-white text-xs font-semibold cursor-pointer whitespace-nowrap"
                  >
                    {opt.label}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => {
                    onQuickAddRule('whitelist', timedPickerDomain);
                    setTimedPickerDomain(null);
                  }}
                  className="px-3 py-1.5 rounded-full bg-[#C7DDFE] hover:bg-[#B2D1FD] text-[#0B1528] text-xs font-semibold cursor-pointer whitespace-nowrap"
                >
                  Consenti sempre
                </button>
                <button
                  type="button"
                  onClick={() => setTimedPickerDomain(null)}
                  aria-label="Chiudi menu sblocco a tempo"
                  className="p-1.5 rounded-full text-[#52698A] dark:text-[#A3BBE0] hover:text-[#0F1C2E] dark:hover:text-white cursor-pointer"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            </div>
          )}

          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div className="relative w-full sm:w-64">
              <Search
                className="w-4 h-4 text-[#6B83A6] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <label htmlFor="traffic-log-search" className="sr-only">
                Cerca nel registro traffico
              </label>
              <input
                id="traffic-log-search"
                type="search"
                value={logSearch}
                onChange={(e) => setLogSearch(e.target.value)}
                placeholder="Filtra dominio o app..."
                className="w-full pl-9 pr-3.5 py-2 text-xs bg-[#EEF4FC] dark:bg-[#1E3764] rounded-full text-[#0F1C2E] dark:text-white placeholder:text-[#6B83A6] dark:placeholder:text-[#8CA8D4] focus:outline-none focus:ring-2 focus:ring-[#3B82F6]"
              />
            </div>

            <div
              role="group"
              aria-label="Filtra per esito"
              className="inline-flex p-1 bg-[#EEF4FC] dark:bg-[#1E3764] rounded-full self-start sm:self-auto"
            >
              {(
                [
                  { id: 'all', label: 'Tutti' },
                  { id: 'blocked', label: 'Bloccati' },
                  { id: 'allowed', label: 'Consentiti' },
                  { id: 'bypassed', label: 'Bypass' }
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setVerdictFilter(tab.id)}
                  className={`px-3 py-1 text-xs font-semibold rounded-full whitespace-nowrap cursor-pointer ${
                    verdictFilter === tab.id
                      ? 'bg-[#C7DDFE] text-[#0B1528]'
                      : 'text-[#52698A] dark:text-[#CFE0F7] hover:text-[#0F1C2E] dark:hover:text-white'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {filteredLogs.length === 0 ? (
          <div className="p-10 text-center space-y-3">
            <p className="text-sm font-medium text-[#0F1C2E] dark:text-[#F1F5F9]">
              Nessuna richiesta corrisponde ai filtri attuali
            </p>
            <button
              type="button"
              onClick={() => {
                setLogSearch('');
                setVerdictFilter('all');
                if (logs.length === 0) onSimulatePacket();
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-full bg-[#3B82F6] text-white cursor-pointer"
            >
              {logs.length === 0 ? 'Genera prima richiesta' : 'Ripristina filtri'}
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="text-xs font-medium text-[#52698A] dark:text-[#A3BBE0] bg-[#EEF4FC] dark:bg-[#10203B]">
                  <th className="py-2.5 pl-6 pr-4 font-medium">Ora</th>
                  <th className="py-2.5 px-4 font-medium">Dominio</th>
                  <th className="py-2.5 px-4 font-medium">App</th>
                  <th className="py-2.5 px-4 font-medium">Esito</th>
                  <th className="py-2.5 px-4 font-medium text-right">Risposta</th>
                  <th className="py-2.5 pl-4 pr-6 font-medium text-right">Azione</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E4ECF8] dark:divide-[#1E3764] text-xs">
                {filteredLogs.map((entry) => (
                  <tr
                    key={entry.id}
                    className="hover:bg-[#F5F9FF] dark:hover:bg-[#1A3059]/60"
                  >
                    <td className="py-3 pl-6 pr-4 font-mono tabular-nums text-[#52698A] dark:text-[#A3BBE0] whitespace-nowrap">
                      {entry.timestamp}
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-mono text-[#0F1C2E] dark:text-white font-medium">
                        {entry.domain}
                      </div>
                      <div className="text-[11px] text-[#52698A] dark:text-[#8CA8D4] mt-0.5">
                        {entry.protocol} · {entry.reason}
                      </div>
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <div className="text-[#0F1C2E] dark:text-[#E2ECF8]">{entry.appName}</div>
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      {renderVerdictLabel(entry.verdict)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-[#334B6E] dark:text-[#CFE0F7] whitespace-nowrap">
                      <div>{entry.resolvedIp}</div>
                      <div className="text-[11px] text-[#52698A] dark:text-[#8CA8D4]">
                        {entry.latencyMs} ms
                      </div>
                    </td>
                    <td className="py-3 pl-4 pr-6 text-right whitespace-nowrap">
                      {entry.verdict === 'blocked' ? (
                        <button
                          type="button"
                          onClick={() => setTimedPickerDomain(entry.domain)}
                          aria-label={`Consenti ${entry.domain}`}
                          className="text-xs font-semibold text-[#2563EB] dark:text-[#93C5FD] hover:underline cursor-pointer"
                        >
                          Consenti ▾
                        </button>
                      ) : entry.verdict === 'allowed' &&
                        activeTempAllows.some(
                          (r) => normalizeDomain(r.host) === normalizeDomain(entry.domain)
                        ) ? (
                        <button
                          type="button"
                          onClick={() => onRemoveTemporaryAllow(entry.domain)}
                          aria-label={`Ri-blocca ${entry.domain}`}
                          className="text-xs font-semibold text-[#E11D48] dark:text-[#FDA4AF] hover:underline cursor-pointer"
                        >
                          Ri-blocca
                        </button>
                      ) : entry.verdict === 'allowed' ? (
                        <button
                          type="button"
                          onClick={() => onQuickAddRule('blacklist', entry.domain)}
                          aria-label={`Blocca ${entry.domain}`}
                          className="text-xs font-semibold text-[#52698A] dark:text-[#A3BBE0] hover:text-[#2563EB] dark:hover:text-white hover:underline cursor-pointer"
                        >
                          Blocca
                        </button>
                      ) : (
                        <span className="text-[#8CA8D4]">—</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
        </>
      )}
    </div>
  );
};
