import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  BatteryCharging,
  Building2,
  Check,
  CheckCircle2,
  Clock,
  Download,
  Home,
  KeyRound,
  Pause,
  RefreshCw,
  Router,
  Search,
  Server,
  Settings,
  Shield,
  Smartphone,
  Sparkles,
  Upload,
  Wand2,
  Wifi
} from 'lucide-react';
import { SAVED_WIFI_NETWORKS, UPSTREAM_DNS_PROVIDERS } from '../engine/defaults';
import {
  formatRemainingDuration,
  getActiveRuleCount,
  getActiveTemporaryAllows,
  normalizeDomain
} from '../engine/filterEngine';
import { computeProtectionStats, evaluateWifiAutomationState } from '../engine/statsEngine';
import { computeWeeklyPrivacyReport } from '../engine/nextGenShieldEngine';
import {
  analyzeListOptimization,
  countBlockedColorOsModules,
  evaluateVpnCoexistence
} from '../engine/powerShieldEngine';
import { runDnsProtectionSuite } from '../engine/protectionTestEngine';
import { computeBatteryEfficiencyMetrics } from '../engine/remoteAndBatteryEngine';
import {
  evaluateObservedApps,
  evaluateTrackerBursts,
  runDnsLeakDiagnostic
} from '../engine/sentinelLeakBurstEngine';
import { defangDomain } from '../engine/antiPhishingEngine';
import {
  computeAppPrivacyXray,
  SELF_HEALING_APP_CATALOG
} from '../engine/nextLevelShieldEngine';
import {
  pushTabHistory,
  resolveSystemBackAction,
  type PhoneBackTab
} from '../engine/backNavigationEngine';
import type {
  AdAwayConfig,
  AntiPhishingSettings,
  AppFirewallMode,
  DnsLeakCheckRow,
  EngineMode,
  PiHoleRemoteMaintenanceAction,
  PiHoleRemotePauseMinutes,
  ProDnsEngineSettings,
  TemporaryAllowDurationMinutes,
  TrafficLogEntry,
  UpstreamDnsId,
  WifiAutomationSettings
} from '../engine/types';
import type { SettingsSubTab } from './SettingsView';

export type PhonePreviewMode = 'live' | 'mockup';
export type PhoneTab = 'shield' | 'log' | 'lists' | 'settings';

interface OnePlusPhonePreviewProps {
  config: AdAwayConfig;
  logs: TrafficLogEntry[];
  previewMode: PhonePreviewMode;
  mockupImageUrl: string;
  mockupLabel: string;
  onChangePreviewMode: (mode: PhonePreviewMode) => void;
  onToggleProtection: () => void;
  onChangeEngineMode: (mode: EngineMode) => void;
  onSyncSources: () => void;
  onToggleSource: (sourceId: string) => void;
  onToggleAppBypass: (packageName: string) => void;
  onTogglePiHoleAutoSync: () => void;
  onSyncFromPiHoleNow: () => void;
  onPushToPiHoleNow: () => void;
  onPausePiHoleRemote: (minutes: PiHoleRemotePauseMinutes) => void;
  onResumePiHoleRemote: () => void;
  onPiHoleRemoteMaintenance: (action: PiHoleRemoteMaintenanceAction) => void;
  onToggleUltraBatterySaver: () => void;
  onQuickAddRule: (list: 'blacklist' | 'whitelist', domain: string) => void;
  onAddTemporaryAllow: (domain: string, durationMinutes: TemporaryAllowDurationMinutes) => void;
  onRemoveTemporaryAllow: (domain: string) => void;
  onClearLogs: () => void;
  onOpenSettingsTab: (tab: SettingsSubTab) => void;
  onOpenSection: (section: 'overview' | 'lists' | 'apps' | 'ai') => void;
  onUpdateWifiAutomation: (patch: Partial<WifiAutomationSettings>) => void;
  onChangeUpstreamDns: (id: UpstreamDnsId) => void;
  onExportFullBackup: () => void;
  onCompactListIndex: () => void;
  onBlockSentinelSdks: (appId: string) => void;
  onApplyDnsLeakFix: (fixActionId: NonNullable<DnsLeakCheckRow['fixActionId']>) => void;
  onMitigateAllBursts: () => void;
  onUpdateAntiPhishing: (patch: Partial<AntiPhishingSettings>) => void;
  onSimulatePhishingThreat: () => void;
  onStartSelfHealing?: (appId: string) => void;
  onDisableSimpleMode?: () => void;
  onSetAppFirewallMode?: (packageName: string, appName: string, mode: AppFirewallMode) => void;
  onUpdateProDns?: (patch: Partial<ProDnsEngineSettings>) => void;
}

function formatCountdown(totalSec: number): string {
  const safe = Math.max(0, totalSec);
  const h = Math.floor(safe / 3600);
  const m = Math.floor((safe % 3600) / 60);
  const s = safe % 60;
  if (h > 0) {
    return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export const OnePlusPhonePreview: React.FC<OnePlusPhonePreviewProps> = ({
  config,
  logs,
  previewMode,
  mockupImageUrl,
  mockupLabel,
  onChangePreviewMode,
  onToggleProtection,
  onChangeEngineMode,
  onSyncSources,
  onToggleSource,
  onToggleAppBypass,
  onTogglePiHoleAutoSync,
  onSyncFromPiHoleNow,
  onPushToPiHoleNow,
  onPausePiHoleRemote,
  onResumePiHoleRemote,
  onPiHoleRemoteMaintenance,
  onToggleUltraBatterySaver,
  onQuickAddRule,
  onAddTemporaryAllow,
  onRemoveTemporaryAllow,
  onClearLogs,
  onOpenSettingsTab,
  onOpenSection,
  onUpdateWifiAutomation,
  onChangeUpstreamDns,
  onExportFullBackup,
  onCompactListIndex,
  onBlockSentinelSdks,
  onApplyDnsLeakFix,
  onMitigateAllBursts,
  onUpdateAntiPhishing,
  onSimulatePhishingThreat,
  onStartSelfHealing,
  onDisableSimpleMode,
  onSetAppFirewallMode,
  onUpdateProDns
}) => {
  const [activeTab, setActiveTab] = useState<PhoneTab>('shield');
  const [settingsSub, setSettingsSub] = useState<'system' | 'apps'>('system');
  const [logSubTab, setLogSubTab] = useState<'live' | 'stats'>('live');
  const [statsMode, setStatsMode] = useState<'domains' | 'apps'>('domains');
  const [phoneSelectedAppPkg, setPhoneSelectedAppPkg] = useState<string | null>(null);
  const [phoneTempSheetDomain, setPhoneTempSheetDomain] = useState<string | null>(null);
  const [phoneDnsTestOpen, setPhoneDnsTestOpen] = useState<boolean>(false);
  const [phonePhishingOpen, setPhonePhishingOpen] = useState<boolean>(true);
  const [shieldHubTab, setShieldHubTab] = useState<'health' | 'diagnostics' | 'battery' | 'apps'>(
    'health'
  );
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [aiOrListsMode, setAiOrListsMode] = useState<'ai' | 'lists'>('ai');
  const [listsSubTab, setListsSubTab] = useState<'sources' | 'wildcard'>('sources');
  const [phoneWifiPickerOpen, setPhoneWifiPickerOpen] = useState(false);
  const [updatingLists, setUpdatingLists] = useState(false);
  const phoneProtectionSuite = useMemo(() => runDnsProtectionSuite(config), [config]);

  // Interactive multi-duration pause timer & quick sheets
  const [pauseMinutes, setPauseMinutes] = useState<number>(0);
  const [pauseRemainingSec, setPauseRemainingSec] = useState<number>(0);
  const [phonePauseSheetOpen, setPhonePauseSheetOpen] = useState<boolean>(false);
  const [phonePiHoleSheetOpen, setPhonePiHoleSheetOpen] = useState<boolean>(false);
  const [phoneAiRepairResult, setPhoneAiRepairResult] = useState<{
    domain: string;
    reason: string;
  } | null>(null);
  const [showCustomPause, setShowCustomPause] = useState<boolean>(false);
  const [customMinutesInput, setCustomMinutesInput] = useState<string>('45');

  // Dedicated Registro DNS tab state (Layout 01)
  const [logSearch, setLogSearch] = useState<string>('');
  const [logFilter, setLogFilter] = useState<'all' | 'blocked' | 'allowed'>('all');

  // Android 16 System Back / Predictive Back stack & 2s exit guard
  const [tabHistory, setTabHistory] = useState<PhoneBackTab[]>([]);
  const [exitArmedUntilMs, setExitArmedUntilMs] = useState<number>(0);
  const [backSnackbar, setBackSnackbar] = useState<string | null>(null);

  useEffect(() => {
    if (!backSnackbar) return;
    const id = window.setTimeout(() => {
      setBackSnackbar(null);
      setExitArmedUntilMs(0);
    }, 2000);
    return () => window.clearTimeout(id);
  }, [backSnackbar]);

  const navigatePhoneTab = (nextTab: PhoneBackTab) => {
    setExitArmedUntilMs(0);
    setBackSnackbar(null);
    setTabHistory((prev) => pushTabHistory(prev, activeTab, nextTab));
    setActiveTab(nextTab);
  };

  const runPhoneAiRepair = () => {
    const blockedEntry = logs.find((entry) => entry.verdict === 'blocked');
    const domain = blockedEntry?.domain ?? 'auth-3ds.nexi.it';
    const appLabel = blockedEntry?.appName ?? 'App recente';
    setPhoneAiRepairResult({
      domain,
      reason: `Host bloccato da ${appLabel} negli ultimi 15s · consigliato sblocco temporaneo 15m.`
    });
  };

  const handlePhoneSystemBack = () => {
    if (phonePauseSheetOpen) {
      setPhonePauseSheetOpen(false);
      return;
    }
    if (phonePiHoleSheetOpen) {
      setPhonePiHoleSheetOpen(false);
      return;
    }
    if (
      activeTab === 'lists' &&
      aiOrListsMode === 'lists' &&
      listsSubTab === 'sources' &&
      phoneTempSheetDomain === null &&
      !phoneWifiPickerOpen
    ) {
      setAiOrListsMode('ai');
      return;
    }
    const now = Date.now();
    const action = resolveSystemBackAction(
      {
        activeTab,
        tabHistory,
        hasTempAllowSheet: phoneTempSheetDomain !== null,
        hasWifiPicker: phoneWifiPickerOpen,
        showCustomPause,
        dnsTestExpanded: phoneDnsTestOpen,
        shieldHubTab,
        logSubTab,
        statsMode,
        selectedAppPkg: phoneSelectedAppPkg,
        logSearch,
        logFilter,
        listsSubTab,
        settingsSub,
        exitArmedUntilMs
      },
      now
    );

    switch (action.type) {
      case 'dismiss_temp_allow_sheet':
        setPhoneTempSheetDomain(null);
        break;
      case 'dismiss_wifi_picker':
        setPhoneWifiPickerOpen(false);
        break;
      case 'dismiss_custom_pause':
        setShowCustomPause(false);
        break;
      case 'collapse_dns_test':
        setPhoneDnsTestOpen(false);
        break;
      case 'reset_shield_hub':
        setShieldHubTab('health');
        break;
      case 'clear_log_search':
        setLogSearch('');
        break;
      case 'reset_log_filter':
        setLogFilter('all');
        break;
      case 'clear_selected_app':
        setPhoneSelectedAppPkg(null);
        break;
      case 'reset_stats_mode':
        setStatsMode('domains');
        break;
      case 'reset_log_subtab':
        setLogSubTab('live');
        break;
      case 'reset_lists_subtab':
        setListsSubTab('sources');
        break;
      case 'reset_settings_sub':
        setSettingsSub('system');
        break;
      case 'pop_tab':
        setTabHistory(action.nextHistory);
        setActiveTab(action.targetTab);
        setExitArmedUntilMs(0);
        setBackSnackbar(null);
        break;
      case 'go_home':
        setActiveTab('shield');
        setExitArmedUntilMs(0);
        setBackSnackbar(null);
        break;
      case 'arm_exit':
        setExitArmedUntilMs(action.armedUntilMs);
        setBackSnackbar(action.message);
        break;
      case 'allow_system_exit':
        setExitArmedUntilMs(0);
        setBackSnackbar('Uscita pulita · Predictive Back');
        break;
    }
  };

  useEffect(() => {
    if (config.temporaryAllowlist.length === 0) return;
    setNowMs(Date.now());
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [config.temporaryAllowlist.length]);

  const activePhoneTempAllows = useMemo(
    () => getActiveTemporaryAllows(config, nowMs),
    [config, nowMs]
  );

  useEffect(() => {
    if (!config.protectionEnabled) {
      setPauseMinutes(0);
      setPauseRemainingSec(0);
      return;
    }
    if (pauseRemainingSec <= 0) return;
    const timer = window.setInterval(() => {
      setPauseRemainingSec((prev) => {
        if (prev <= 1) {
          setPauseMinutes(0);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [config.protectionEnabled, pauseRemainingSec > 0]);

  const startPause = (mins: number) => {
    if (!config.protectionEnabled) return;
    const clamped = Math.max(1, Math.min(1440, mins));
    if (pauseRemainingSec > 0 && pauseMinutes === clamped) {
      setPauseMinutes(0);
      setPauseRemainingSec(0);
      return;
    }
    setPauseMinutes(clamped);
    setPauseRemainingSec(clamped * 60);
    setShowCustomPause(false);
  };

  const activeRuleCount = useMemo(() => getActiveRuleCount(config), [config]);
  const blockedCount = useMemo(
    () => logs.filter((entry) => entry.verdict === 'blocked').length,
    [logs]
  );
  const allowedCount = useMemo(
    () => logs.filter((entry) => entry.verdict !== 'blocked').length,
    [logs]
  );
  const bypassedCount = useMemo(
    () => config.apps.filter((app) => app.bypassed).length,
    [config.apps]
  );
  const enabledSourcesCount = useMemo(
    () => config.sources.filter((s) => s.enabled).length,
    [config.sources]
  );

  const filteredLogs = useMemo(() => {
    const q = logSearch.trim().toLowerCase();
    return logs.filter((entry) => {
      const isBlocked = entry.verdict === 'blocked';
      if (logFilter === 'blocked' && !isBlocked) return false;
      if (logFilter === 'allowed' && isBlocked) return false;
      if (
        q &&
        !entry.domain.toLowerCase().includes(q) &&
        !entry.appName.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [logs, logSearch, logFilter]);

  const latestUpdateStamp = useMemo(() => {
    const enabled = config.sources.filter((s) => s.enabled);
    if (enabled.length === 0) return '—';
    return enabled.map((s) => s.lastUpdated).sort().pop() ?? 'Aggiornato';
  }, [config.sources]);

  const formattedRules = useMemo(() => {
    if (activeRuleCount >= 1_000_000) {
      return `${(activeRuleCount / 1_000_000).toFixed(2).replace('.', ',')}M`;
    }
    if (activeRuleCount >= 1000) {
      return `${Math.round(activeRuleCount / 1000)}k`;
    }
    return String(activeRuleCount);
  }, [activeRuleCount]);

  const wifiState = useMemo(() => evaluateWifiAutomationState(config), [config]);
  const vpnCoexistStatus = useMemo(() => evaluateVpnCoexistence(config), [config]);
  const listOptReport = useMemo(() => analyzeListOptimization(config), [config]);
  const colorOsBlockedCount = useMemo(() => countBlockedColorOsModules(config), [config]);
  const phoneStats = useMemo(() => computeProtectionStats(logs, 'today', config), [logs, config]);
  const maxPhoneBucket = useMemo(
    () => Math.max(1, ...phoneStats.buckets.map((b) => b.allowed + b.blocked)),
    [phoneStats]
  );
  const selectedPhoneNoisyApp = useMemo(
    () => phoneStats.noisyApps.find((a) => a.packageName === phoneSelectedAppPkg) ?? null,
    [phoneStats.noisyApps, phoneSelectedAppPkg]
  );

  const handlePhoneUpdateLists = () => {
    setUpdatingLists(true);
    onSyncSources();
    window.setTimeout(() => setUpdatingLists(false), 450);
  };

  const pausePresets = [
    { mins: 5, label: '5m' },
    { mins: 15, label: '15m' },
    { mins: 30, label: '30m' },
    { mins: 60, label: '1h' }
  ];
  const isCustomPauseActive =
    pauseRemainingSec > 0 && pauseMinutes > 0 && !pausePresets.some((p) => p.mins === pauseMinutes);

  return (
    <div className="flex flex-col items-center w-full" data-testid="oneplus-phone-preview">
      {/* Compact Header & Live/Reference Switch */}
      <div className="w-full max-w-[282px] mb-3 space-y-2">
        <div className="flex items-center justify-between gap-2 text-[11px]">
          <span className="font-semibold text-[#0F1C2E] dark:text-[#F1F5F9] break-words leading-snug">
            OnePlus 15 · ColorOS 16
          </span>
          <span className="font-mono text-[10px] text-[#52698A] dark:text-[#8EB0DF] shrink-0">
            Android 16 · API 36
          </span>
        </div>

        <div
          role="group"
          aria-label="Modalità anteprima smartphone"
          className="grid grid-cols-2 p-1 rounded-full bg-[#DCE6F5] dark:bg-[#142646]"
        >
          <button
            type="button"
            onClick={() => onChangePreviewMode('live')}
            aria-pressed={previewMode === 'live'}
            className={`px-2.5 py-1 text-[11px] font-medium rounded-full transition-colors cursor-pointer ${
              previewMode === 'live'
                ? 'bg-[#C7DDFE] text-[#0B1528] font-semibold'
                : 'text-[#475D7C] dark:text-[#A3BBE0] hover:text-[#0F1C2E] dark:hover:text-white'
            }`}
          >
            App Live
          </button>
          <button
            type="button"
            onClick={() => onChangePreviewMode('mockup')}
            aria-pressed={previewMode === 'mockup'}
            className={`px-2.5 py-1 text-[11px] font-medium rounded-full transition-colors cursor-pointer ${
              previewMode === 'mockup'
                ? 'bg-[#C7DDFE] text-[#0B1528] font-semibold'
                : 'text-[#475D7C] dark:text-[#A3BBE0] hover:text-[#0F1C2E] dark:hover:text-white'
            }`}
          >
            Mockup UI
          </button>
        </div>
      </div>

      {/* OnePlus 15 Hardware Chassis — NextShield Layout 01 Nordic Sapphire */}
      <div className="w-full max-w-[282px] rounded-[38px] bg-[#0B1528] p-[7px] shadow-[0_18px_42px_-18px_rgba(3,9,24,0.75)] ring-1 ring-[#2B4675]/70">
        <div className="rounded-[31px] bg-[#0B1528] text-[#F1F5F9] overflow-hidden flex flex-col h-[572px] relative">
          {/* ColorOS 16 Status Bar + Punch-hole Camera */}
          <div className="relative h-8 px-5 flex items-center justify-between text-[11px] font-mono tabular-nums text-[#DCE8FA] shrink-0 bg-[#0B1528] z-10">
            <span>09:41</span>
            <span
              aria-hidden="true"
              className="w-2.5 h-2.5 rounded-full bg-[#040914] ring-1 ring-[#2B4675]/50"
            />
            <div className="flex items-center gap-1.5">
              {config.protectionEnabled &&
                config.engineMode === 'vpn' &&
                !wifiState.isPausedByHomeWifi && (
                  <KeyRound
                    className="w-3 h-3 text-[#93C5FD]"
                    aria-label="Icona VPN di sistema attiva"
                  />
                )}
              <button
                type="button"
                onClick={() =>
                  onUpdateWifiAutomation({
                    simulatedNetwork:
                      config.wifiAutomation.simulatedNetwork === 'home_wifi'
                        ? 'cellular_5g'
                        : 'home_wifi',
                    overrideForceShieldOnHomeWifi: false
                  })
                }
                title="Cambia rete simulata (5G / Wi-Fi Casa)"
                className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-[#142646] hover:bg-[#1E3764] text-[10px] text-[#DCE8FA] cursor-pointer"
              >
                <Wifi className="w-2.5 h-2.5 text-[#93C5FD]" aria-hidden="true" />
                <span>
                  {config.wifiAutomation.simulatedNetwork === 'home_wifi'
                    ? 'Casa'
                    : config.wifiAutomation.simulatedNetwork === 'public_wifi'
                      ? 'Wi-Fi'
                      : '5G'}
                </span>
              </button>
              <span className="text-[10px] text-[#A3BBE0]">92%</span>
            </div>
          </div>

          {previewMode === 'mockup' ? (
            <div className="flex-1 flex flex-col bg-[#0B1528] overflow-hidden">
              <div className="px-3 pb-1.5 text-[10px] font-mono text-[#A3BBE0] text-center break-all leading-snug">
                {mockupLabel}
              </div>
              <div className="flex-1 overflow-hidden flex items-center justify-center px-1.5 pb-1">
                <img
                  key={mockupImageUrl}
                  src={mockupImageUrl}
                  alt={`Anteprima smartphone ${mockupLabel}`}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-contain bg-[#0B1528] rounded-[22px]"
                />
              </div>
              <div className="h-4 bg-[#0B1528] flex items-center justify-center shrink-0">
                <span className="w-24 h-1 rounded-full bg-[#93C5FD]/35" aria-hidden="true" />
              </div>
            </div>
          ) : config.familyQr.simpleModeEnabled ? (
            /* Modalità Semplice «Zero-Truffe» (Idea 04 — 1-tasto per genitori/familiari) */
            <div
              data-testid="phone-simple-zero-scam-mode"
              className="flex-1 flex flex-col justify-between bg-[#0B1528] px-4 py-4 text-center"
            >
              <div className="space-y-1">
                <span className="inline-block px-2.5 py-0.5 rounded-full bg-[#142646] text-[10px] font-semibold text-[#6EE7B7]">
                  Modalità Semplice «Zero-Truffe»
                </span>
                <p className="text-[11px] text-[#A3BBE0]">
                  {config.familyQr.activePreset === 'parents_zero_scam'
                    ? 'Profilo Genitori'
                    : config.familyQr.activePreset === 'kids_safesearch'
                      ? 'Profilo Bambini'
                      : 'Profilo Standard'}{' '}
                  · Impostazioni protette
                </p>
              </div>

              <div className="flex flex-col items-center gap-4 my-auto">
                <button
                  type="button"
                  data-testid="phone-simple-shield-toggle"
                  onClick={onToggleProtection}
                  aria-label={
                    config.protectionEnabled
                      ? 'Protezione attiva, tocca per sospendere'
                      : 'Protezione spenta, tocca per attivare'
                  }
                  className={`w-36 h-36 rounded-full flex flex-col items-center justify-center gap-1.5 transition-all cursor-pointer shadow-lg ${
                    config.protectionEnabled
                      ? 'bg-[#10B981] text-[#06241B] ring-8 ring-[#10B981]/25'
                      : 'bg-[#1E3764] text-[#C7DDFE] ring-8 ring-[#3B82F6]/20'
                  }`}
                >
                  <Shield className="w-11 h-11" aria-hidden="true" />
                  <span className="text-[13px] font-bold">
                    {config.protectionEnabled ? 'PROTETTO' : 'TOCCA QUI'}
                  </span>
                </button>

                <div className="space-y-1">
                  <h2 className="font-display text-[16px] font-bold text-white">
                    {config.protectionEnabled ? 'Protezione Attiva' : 'Protezione in Pausa'}
                  </h2>
                  <p className="text-[10.5px] text-[#A3BBE0] leading-relaxed px-2">
                    {config.protectionEnabled
                      ? `Truffe SMS, finte banche e pubblicità bloccate automaticamente (${config.antiPhishing.recentThreats.length} fermate).`
                      : 'Tocca il grande scudo al centro per riattivare subito la difesa.'}
                  </p>
                </div>
              </div>

              <div className="space-y-2">
                <div className="rounded-[14px] bg-[#142646] px-3 py-2 text-[9.5px] text-[#93C5FD]">
                  Anti-Phishing NRD 30g · Pixel Email ON · Link Puliti ON
                </div>
                {onDisableSimpleMode && (
                  <button
                    type="button"
                    data-testid="phone-exit-simple-mode-btn"
                    onClick={onDisableSimpleMode}
                    className="w-full py-1.5 rounded-full bg-[#1E3764] hover:bg-[#294A82] text-[10px] font-semibold text-[#C7DDFE] cursor-pointer"
                  >
                    Sblocca modalità avanzata
                  </button>
                )}
              </div>
            </div>
          ) : (
            <>
              {/* Stile 03 One UI 7 / Google Home Top App Bar — Nordic Sapphire Dark */}
              <div className="px-4 pt-1.5 pb-2 flex items-center justify-between shrink-0">
                <div className="min-w-0">
                  <span className="font-display text-[17px] font-bold tracking-tight text-white block leading-tight">
                    {activeTab === 'shield'
                      ? 'NextShield'
                      : activeTab === 'log'
                        ? 'Attività'
                        : activeTab === 'lists'
                          ? aiOrListsMode === 'ai'
                            ? 'AI Studio'
                            : 'Liste & Regole'
                          : 'Impostazioni'}
                  </span>
                  <span
                    className={`text-[10px] font-medium block mt-0.5 break-words leading-snug ${
                      !config.protectionEnabled
                        ? 'text-[#FDA4AF]'
                        : pauseRemainingSec > 0
                          ? 'text-[#FCD34D]'
                          : 'text-[#34D399]'
                    }`}
                  >
                    {activeTab === 'shield'
                      ? !config.protectionEnabled
                        ? 'Scudo spento'
                        : wifiState.isPausedByHomeWifi
                          ? 'Pi-hole Casa · Wi-Fi'
                          : pauseRemainingSec > 0
                            ? `In pausa · ${formatCountdown(pauseRemainingSec)}`
                            : 'Scudo attivo'
                      : activeTab === 'log'
                        ? `${phoneStats.totalBlocked.toLocaleString('it-IT')} tracker bloccati`
                        : activeTab === 'lists'
                          ? aiOrListsMode === 'ai'
                            ? 'Assistente Privacy AI · 5 strumenti'
                            : 'ETag 304 · Sync ×4'
                          : 'OnePlus 15 · Android 16'}
                  </span>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    aria-label="Apri AI Studio"
                    onClick={() => {
                      setAiOrListsMode('ai');
                      navigatePhoneTab('lists');
                      onOpenSection('ai');
                    }}
                    className="w-8 h-8 rounded-full bg-[#142646] hover:bg-[#1E3764] text-[#93C5FD] inline-flex items-center justify-center transition-colors cursor-pointer"
                  >
                    <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    aria-label="Apri Impostazioni smartphone"
                    onClick={() => navigatePhoneTab('settings')}
                    className="w-8 h-8 rounded-full bg-[#142646] hover:bg-[#1E3764] text-[#A3BBE0] hover:text-white inline-flex items-center justify-center transition-colors cursor-pointer"
                  >
                    <Settings className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>

              {/* Scrollable Stile 03 Nordic Sapphire Screen Body */}
              <div className="flex-1 overflow-y-auto px-3.5 pb-3 space-y-2.5">
                {/* TAB 1: HOME (Stile 03 — 2x2 Tactile Squircle Tiles + Weekly Capsule Chart) */}
                {activeTab === 'shield' && (
                  <>
                    {/* 2x2 One UI 7 / Google Home Tactile Squircle Control Grid */}
                    <div
                      data-testid="phone-style3-tile-grid"
                      className="grid grid-cols-2 auto-rows-fr gap-2"
                    >
                      {/* Tile 1: VPN Locale (Vibrant Cobalt Sapphire Active Tile) */}
                      <div
                        data-testid="phone-tile-vpn"
                        className={`rounded-[22px] p-3 flex flex-col justify-between h-full min-h-[112px] w-full transition-colors ${
                          config.protectionEnabled && pauseRemainingSec === 0
                            ? 'bg-[#2563EB] text-white'
                            : 'bg-[#142646] text-[#F1F5F9]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span
                            className={`w-7 h-7 rounded-full inline-flex items-center justify-center ${
                              config.protectionEnabled && pauseRemainingSec === 0
                                ? 'bg-white/20 text-white'
                                : 'bg-[#1E3764] text-[#93C5FD]'
                            }`}
                          >
                            <Shield className="w-3.5 h-3.5" aria-hidden="true" />
                          </span>
                          <button
                            type="button"
                            role="switch"
                            aria-checked={config.protectionEnabled}
                            aria-label="Attiva o disattiva protezione su smartphone"
                            onClick={onToggleProtection}
                            className={`relative w-10 h-5.5 rounded-full p-0.5 transition-colors cursor-pointer ${
                              config.protectionEnabled ? 'bg-[#0B1528]/45' : 'bg-[#0E1B33]'
                            }`}
                          >
                            <span
                              className={`block w-4.5 h-4.5 rounded-full transition-transform ${
                                config.protectionEnabled
                                  ? 'translate-x-4.5 bg-white'
                                  : 'translate-x-0 bg-[#93B4E2]'
                              }`}
                            />
                          </button>
                        </div>
                        <div className="mt-2">
                          <p className="font-display text-[12px] font-bold leading-tight">
                            {config.engineMode === 'vpn' ? 'VPN Locale' : `Proxy :${config.colorOs.proxyPort}`}
                          </p>
                          <p
                            className={`text-[9.5px] mt-0.5 leading-snug break-words ${
                              config.protectionEnabled && pauseRemainingSec === 0
                                ? 'text-[#DCEAFE]'
                                : 'text-[#A3BBE0]'
                            }`}
                          >
                            {!config.protectionEnabled
                              ? 'Disattivata'
                              : pauseRemainingSec > 0
                                ? `Pausa ${formatCountdown(pauseRemainingSec)}`
                                : `Attiva · ${phoneStats.avgDohLatencyMs} ms`}
                          </p>
                        </div>
                      </div>

                      {/* Tile 2: Pi-hole Casa (Switch ON/OFF esplicito + Opzioni LAN) */}
                      <div
                        data-testid="phone-tile-pihole"
                        onClick={() => {
                          setPhonePauseSheetOpen(false);
                          setPhonePiHoleSheetOpen((prev) => !prev);
                        }}
                        className={`rounded-[22px] p-3 flex flex-col justify-between h-full min-h-[112px] w-full text-left transition-colors cursor-pointer ${
                          config.piHoleSync.enabled
                            ? 'bg-[#C7DDFE] text-[#0B1528]'
                            : 'bg-[#142646] text-[#F1F5F9]'
                        } ${phonePiHoleSheetOpen ? 'ring-2 ring-[#3B82F6]' : ''}`}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span
                            className={`w-7 h-7 rounded-full inline-flex items-center justify-center ${
                              config.piHoleSync.enabled
                                ? 'bg-[#93C5FD]/50 text-[#0B1528]'
                                : 'bg-[#1E3764] text-[#93C5FD]'
                            }`}
                          >
                            <Router className="w-3.5 h-3.5" aria-hidden="true" />
                          </span>
                          <button
                            type="button"
                            role="switch"
                            aria-checked={config.piHoleSync.enabled}
                            aria-label="Attiva o disattiva Pi-hole Casa su smartphone"
                            data-testid="phone-switch-pihole"
                            onClick={(e) => {
                              e.stopPropagation();
                              onTogglePiHoleAutoSync();
                            }}
                            className={`relative w-10 h-5.5 rounded-full p-0.5 transition-colors cursor-pointer shrink-0 ${
                              config.piHoleSync.enabled ? 'bg-[#1D63ED]' : 'bg-[#0E1B33]'
                            }`}
                          >
                            <span
                              className={`block w-4.5 h-4.5 rounded-full transition-transform ${
                                config.piHoleSync.enabled
                                  ? 'translate-x-4.5 bg-white'
                                  : 'translate-x-0 bg-[#93B4E2]'
                              }`}
                            />
                          </button>
                        </div>
                        <div className="mt-2">
                          <p className="font-display text-[12px] font-bold leading-tight">
                            Pi-hole Casa
                          </p>
                          <p
                            className={`text-[9.5px] mt-0.5 leading-snug break-words ${
                              config.piHoleSync.enabled
                                ? 'text-[#1E3A68]'
                                : 'text-[#A3BBE0]'
                            }`}
                          >
                            {config.piHoleSync.enabled
                              ? wifiState.isOnHomeWifi
                                ? 'Connesso · Wi-Fi casa'
                                : 'Pronto · Fuori casa'
                              : 'Spento · Opzioni ›'}
                          </p>
                        </div>
                      </div>

                      {/* Tile 3: Pausa protezione — cambia completamente colore quando in pausa */}
                      <button
                        type="button"
                        data-testid="phone-tile-pause5m"
                        onClick={() => {
                          setPhonePiHoleSheetOpen(false);
                          setPhonePauseSheetOpen((prev) => !prev);
                        }}
                        className={`rounded-[22px] p-3 flex flex-col justify-between h-full min-h-[112px] w-full text-left transition-colors cursor-pointer ${
                          pauseRemainingSec > 0
                            ? 'bg-[#F59E0B] hover:bg-[#FBBF24] text-[#0B1528]'
                            : phonePauseSheetOpen
                              ? 'bg-[#1E3764] ring-1 ring-[#F59E0B] text-white'
                              : 'bg-[#142646] hover:bg-[#192F56] text-white'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span
                            className={`w-7 h-7 rounded-full inline-flex items-center justify-center ${
                              pauseRemainingSec > 0
                                ? 'bg-[#0B1528]/15 text-[#0B1528]'
                                : 'bg-[#F59E0B]/20 text-[#FBBF24]'
                            }`}
                          >
                            <Pause className="w-3.5 h-3.5" aria-hidden="true" />
                          </span>
                          <span
                            className={`text-[8.5px] font-mono font-bold px-1.5 py-0.5 rounded-full ${
                              pauseRemainingSec > 0
                                ? 'bg-[#0B1528] text-[#FCD34D]'
                                : 'text-[#FBBF24]'
                            }`}
                          >
                            {pauseRemainingSec > 0 ? formatCountdown(pauseRemainingSec) : 'TIMER'}
                          </span>
                        </div>
                        <div className="mt-2">
                          <p
                            className={`font-display text-[12px] font-bold leading-tight ${
                              pauseRemainingSec > 0 ? 'text-[#0B1528]' : 'text-white'
                            }`}
                          >
                            {pauseRemainingSec > 0 ? 'In pausa' : 'Pausa protezione'}
                          </p>
                          <p
                            className={`text-[9.5px] mt-0.5 leading-snug break-words ${
                              pauseRemainingSec > 0 ? 'text-[#142646]' : 'text-[#A3BBE0]'
                            }`}
                          >
                            {pauseRemainingSec > 0
                              ? 'Tocca per gestire'
                              : 'Scegli durata'}
                          </p>
                        </div>
                      </button>

                      {/* Tile 4: Ripara App AI — apre AI Studio con diagnosi immediata */}
                      <button
                        type="button"
                        data-testid="phone-tile-ai-repair"
                        onClick={() => {
                          setPhonePauseSheetOpen(false);
                          setPhonePiHoleSheetOpen(false);
                          runPhoneAiRepair();
                          setAiOrListsMode('ai');
                          navigatePhoneTab('lists');
                          onOpenSection('ai');
                        }}
                        className="rounded-[22px] p-3 bg-[#142646] hover:bg-[#192F56] flex flex-col justify-between h-full min-h-[112px] w-full text-left transition-colors cursor-pointer"
                      >
                        <div className="flex items-center justify-between gap-1 w-full">
                          <span className="w-7 h-7 rounded-full bg-[#3B82F6]/20 text-[#93C5FD] inline-flex items-center justify-center">
                            <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                          </span>
                          <span className="text-[8.5px] font-bold px-1.5 py-0.5 rounded-full bg-[#1E3764] text-[#93C5FD]">
                            AI 15s
                          </span>
                        </div>
                        <div className="mt-2">
                          <p className="font-display text-[12px] font-bold text-white leading-tight">
                            Ripara App AI
                          </p>
                          <p className="text-[9.5px] text-[#A3BBE0] mt-0.5 leading-snug break-words">
                            Diagnosi 1 tap
                          </p>
                        </div>
                      </button>
                    </div>

                    {/* Selettore Pausa protezione (aperto dal tile Pausa protezione, zero duplicati!) */}
                    {phonePauseSheetOpen && (
                      <div
                        data-testid="phone-pause-selector"
                        className="rounded-[22px] bg-[#142646] border border-[#F59E0B]/40 p-3.5 space-y-2.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <h3 className="font-display text-[12px] font-semibold text-white">
                            Pausa protezione
                          </h3>
                          <button
                            type="button"
                            onClick={() => setPhonePauseSheetOpen(false)}
                            className="text-[9.5px] text-[#A3BBE0] hover:text-white cursor-pointer"
                          >
                            Chiudi
                          </button>
                        </div>

                        {!config.protectionEnabled ? (
                          <div className="space-y-2">
                            <p className="text-[9.5px] text-[#FDA4AF]">
                              Attiva prima la VPN Locale per usare la pausa temporanea.
                            </p>
                            <button
                              type="button"
                              onClick={() => {
                                onToggleProtection();
                                setPhonePauseSheetOpen(false);
                              }}
                              className="w-full py-1.5 rounded-full bg-[#2563EB] text-white text-[10px] font-semibold cursor-pointer"
                            >
                              Attiva VPN ora
                            </button>
                          </div>
                        ) : (
                          <>
                            {pauseRemainingSec > 0 && (
                              <div className="space-y-1.5 rounded-[14px] bg-[#0E1B33] p-2.5">
                                <div className="flex items-center justify-between gap-2">
                                  <span className="text-[9.5px] font-semibold text-[#FCD34D]">
                                    Ripresa tra {formatCountdown(pauseRemainingSec)}
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setPauseMinutes(0);
                                      setPauseRemainingSec(0);
                                      setPhonePauseSheetOpen(false);
                                    }}
                                    className="px-2 py-0.5 rounded-full bg-[#C7DDFE] text-[#0B1528] text-[9px] font-bold cursor-pointer"
                                  >
                                    Riprendi ora
                                  </button>
                                </div>
                                <div className="h-1.5 rounded-full bg-[#142646] overflow-hidden">
                                  <div
                                    className="h-full bg-[#F59E0B] transition-all"
                                    style={{
                                      width: `${Math.min(
                                        100,
                                        Math.round(
                                          (pauseRemainingSec / Math.max(1, pauseMinutes * 60)) * 100
                                        )
                                      )}%`
                                    }}
                                  />
                                </div>
                              </div>
                            )}

                            <div className="grid grid-cols-5 gap-1">
                              {pausePresets.map((preset) => {
                                const active =
                                  pauseRemainingSec > 0 && pauseMinutes === preset.mins;
                                return (
                                  <button
                                    key={preset.mins}
                                    type="button"
                                    onClick={() => {
                                      startPause(preset.mins);
                                      setPhonePauseSheetOpen(false);
                                    }}
                                    className={`h-8 rounded-full text-[10px] font-semibold transition-colors cursor-pointer ${
                                      active
                                        ? 'bg-[#C7DDFE] text-[#0B1528]'
                                        : 'bg-[#0E1B33] border border-[#2D4B82] text-[#F1F5F9] hover:border-[#60A5FA]'
                                    }`}
                                  >
                                    {preset.label}
                                  </button>
                                );
                              })}
                              <button
                                type="button"
                                onClick={() => setShowCustomPause((prev) => !prev)}
                                className={`h-8 rounded-full text-[10px] font-semibold transition-colors cursor-pointer ${
                                  isCustomPauseActive || showCustomPause
                                    ? 'bg-[#C7DDFE] text-[#0B1528]'
                                    : 'bg-[#0E1B33] border border-[#2D4B82] text-[#F1F5F9] hover:border-[#60A5FA]'
                                }`}
                              >
                                {isCustomPauseActive ? `${pauseMinutes}m` : 'Altro'}
                              </button>
                            </div>

                            {showCustomPause && (
                              <div className="flex items-center gap-1.5 pt-0.5">
                                <input
                                  type="number"
                                  min={1}
                                  max={1440}
                                  value={customMinutesInput}
                                  onChange={(e) => setCustomMinutesInput(e.target.value)}
                                  aria-label="Minuti pausa personalizzata"
                                  className="w-16 px-2 py-1 rounded-full bg-[#0E1B33] border border-[#2D4B82] text-[10.5px] font-mono text-white text-center focus:outline-none focus:border-[#3B82F6]"
                                />
                                <span className="text-[10px] text-[#A3BBE0]">min</span>
                                <button
                                  type="button"
                                  onClick={() => {
                                    startPause(Number(customMinutesInput) || 15);
                                    setPhonePauseSheetOpen(false);
                                  }}
                                  className="ml-auto px-2.5 py-1 rounded-full bg-[#C7DDFE] text-[#0B1528] text-[10px] font-semibold cursor-pointer"
                                >
                                  Avvia
                                </button>
                              </div>
                            )}
                          </>
                        )}
                      </div>
                    )}

                    {/* Pannello rapido Pi-hole Casa & Wi-Fi LAN (spiega e gestisce in 1 tap) */}
                    {phonePiHoleSheetOpen && (
                      <div
                        data-testid="phone-pihole-quick-panel"
                        className="rounded-[22px] bg-[#142646] border border-[#93C5FD]/40 p-3.5 space-y-2"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <h3 className="font-display text-[12px] font-semibold text-white">
                            Pi-hole Casa &amp; Wi-Fi LAN
                          </h3>
                          <button
                            type="button"
                            onClick={() => setPhonePiHoleSheetOpen(false)}
                            className="text-[9.5px] text-[#A3BBE0] hover:text-white cursor-pointer"
                          >
                            Chiudi
                          </button>
                        </div>
                        <p className="text-[9.5px] text-[#A3BBE0] leading-relaxed">
                          Sul Wi-Fi di casa mette in pausa lo scudo locale per usare il tuo Pi-hole LAN e sincronizza le regole.
                        </p>
                        <div className="space-y-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              onSyncFromPiHoleNow();
                              setPhonePiHoleSheetOpen(false);
                            }}
                            className="w-full py-1.5 px-3 rounded-full bg-[#3B82F6] hover:bg-[#2563EB] text-white text-[10px] font-semibold cursor-pointer"
                          >
                            Sincronizza regole da Pi-hole ora
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              onUpdateWifiAutomation({
                                simulatedNetwork:
                                  config.wifiAutomation.simulatedNetwork === 'home_wifi'
                                    ? 'cellular_5g'
                                    : 'home_wifi',
                                overrideForceShieldOnHomeWifi: false
                              })
                            }
                            className="w-full py-1.5 px-3 rounded-full bg-[#1E3764] hover:bg-[#27467C] text-[#C7DDFE] text-[10px] font-semibold cursor-pointer"
                          >
                            {wifiState.isOnHomeWifi
                              ? 'Simula uscita su rete 5G'
                              : 'Simula rientro su Wi-Fi Casa'}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setPhonePiHoleSheetOpen(false);
                              setSettingsSub('system');
                              navigatePhoneTab('settings');
                              onOpenSettingsTab('pihole');
                            }}
                            className="w-full py-1.5 px-3 rounded-full bg-[#0E1B33] border border-[#2D4B82] text-[#DCE8FA] text-[10px] font-semibold cursor-pointer"
                          >
                            Apri configurazione Pi-hole
                          </button>
                        </div>
                      </div>
                    )}

                    {/* Weekly Rounded Capsule Bar Chart Card (Blocchi questa settimana) */}
                    <div
                      data-testid="phone-weekly-capsule-chart"
                      className="rounded-[22px] bg-[#142646] p-3.5 space-y-2.5"
                    >
                      <div>
                        <p className="text-[10px] text-[#A3BBE0]">Blocchi questa settimana</p>
                        <p className="font-display text-[20px] font-bold font-mono tabular-nums text-white leading-tight mt-0.5">
                          {(28430 + blockedCount).toLocaleString('it-IT')}
                        </p>
                      </div>
                      <div className="h-[74px] grid grid-cols-7 gap-2 items-end pt-1">
                        {[
                          { day: 'Lun', pct: 58, color: 'bg-[#2563EB]' },
                          { day: 'Mar', pct: 76, color: 'bg-[#C7DDFE]' },
                          { day: 'Mer', pct: 52, color: 'bg-[#34D399]' },
                          { day: 'Gio', pct: 96, color: 'bg-[#3B82F6]', active: true },
                          { day: 'Ven', pct: 68, color: 'bg-[#2563EB]' },
                          { day: 'Sab', pct: 50, color: 'bg-[#C7DDFE]' },
                          { day: 'Dom', pct: 44, color: 'bg-[#34D399]' }
                        ].map((bar) => (
                          <div key={bar.day} className="flex flex-col items-center gap-1 h-full justify-end">
                            <div className="w-3.5 flex-1 rounded-full bg-[#0E1B33] overflow-hidden flex items-end">
                              <div
                                className={`w-full rounded-full ${bar.color}`}
                                style={{ height: `${bar.pct}%` }}
                              />
                            </div>
                            <span
                              className={`text-[8.5px] ${
                                bar.active ? 'text-white font-bold' : 'text-[#8EA9D4]'
                              }`}
                            >
                              {bar.day}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Compact Engine Mode & Active Status Banners */}
                    <div className="rounded-[20px] bg-[#142646] p-3 space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <h2 className="font-display text-[12px] font-semibold text-white">
                          Motore · {formattedRules} regole
                        </h2>
                        <span className="text-[9.5px] font-mono text-[#93C5FD]">
                          {blockedCount} bloccati
                        </span>
                      </div>

                      {wifiState.isPausedByHomeWifi && (
                        <div
                          data-testid="phone-home-wifi-banner"
                          className="rounded-[14px] bg-[#0E1B33] p-2.5 flex items-center justify-between gap-2"
                        >
                          <div className="flex items-center gap-1.5 min-w-0">
                            <Home className="w-3.5 h-3.5 text-[#C7DDFE] shrink-0" aria-hidden="true" />
                            <span className="text-[9.5px] text-[#A3BBE0] break-words leading-snug">
                              {wifiState.activeTrustedSsid} · Pi-hole LAN attivo
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              onUpdateWifiAutomation({ overrideForceShieldOnHomeWifi: true })
                            }
                            className="px-2 py-0.5 rounded-full bg-[#C7DDFE] text-[#0B1528] text-[9px] font-semibold shrink-0 cursor-pointer"
                          >
                            Forza Scudo
                          </button>
                        </div>
                      )}

                      {wifiState.isOnHomeWifi &&
                        config.wifiAutomation.overrideForceShieldOnHomeWifi && (
                          <div className="rounded-[14px] bg-[#0E1B33] px-2.5 py-1.5 flex items-center justify-between gap-2">
                            <span className="text-[9.5px] text-[#93C5FD] break-words leading-snug">
                              Override su {wifiState.activeTrustedSsid}
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                onUpdateWifiAutomation({ overrideForceShieldOnHomeWifi: false })
                              }
                              className="text-[9px] font-semibold text-[#C7DDFE] hover:underline shrink-0 cursor-pointer"
                            >
                              Auto-pausa
                            </button>
                          </div>
                        )}

                      {vpnCoexistStatus.externalVpnActive && (
                        <div
                          data-testid="phone-vpn-coexistence-banner"
                          className="rounded-[14px] bg-[#0E1B33] p-2.5 flex items-center justify-between gap-2 ring-1 ring-[#3B82F6]/40"
                        >
                          <div className="min-w-0">
                            <p className="text-[9.5px] font-semibold text-[#6EE7B7] break-words leading-snug">
                              {vpnCoexistStatus.badgeText}
                            </p>
                            <p className="text-[8.5px] text-[#A3BBE0] break-words leading-snug">
                              {vpnCoexistStatus.effectiveModeLabel}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => onOpenSettingsTab('coloros')}
                            className="px-2 py-0.5 rounded-full bg-[#C7DDFE] text-[#0B1528] text-[8.5px] font-semibold shrink-0 cursor-pointer"
                          >
                            Gestisci
                          </button>
                        </div>
                      )}

                      <div className="grid grid-cols-2 p-1 rounded-full bg-[#0E1B33]">
                        <button
                          type="button"
                          onClick={() => onChangeEngineMode('vpn')}
                          className={`py-1.5 px-2 text-[10px] font-semibold rounded-full cursor-pointer ${
                            config.engineMode === 'vpn'
                              ? 'bg-[#C7DDFE] text-[#0B1528]'
                              : 'text-[#CFE0F7] hover:text-white'
                          }`}
                        >
                          VPN API 36
                        </button>
                        <button
                          type="button"
                          onClick={() => onChangeEngineMode('proxy')}
                          className={`py-1.5 px-2 text-[10px] font-semibold rounded-full cursor-pointer ${
                            config.engineMode === 'proxy'
                              ? 'bg-[#C7DDFE] text-[#0B1528]'
                              : 'text-[#CFE0F7] hover:text-white'
                          }`}
                        >
                          Proxy :{config.colorOs.proxyPort}
                        </button>
                      </div>
                    </div>

                    {/* 3 Standalone Tonal KPI Tiles */}
                    <div className="grid grid-cols-3 gap-2">
                      <div className="rounded-[18px] bg-[#142646] py-2.5 px-1.5 text-center">
                        <p className="font-mono text-[13px] font-bold tabular-nums text-white">
                          {formattedRules}
                        </p>
                        <p className="text-[9.5px] text-[#A3BBE0] mt-0.5">Regole</p>
                      </div>
                      <div className="rounded-[18px] bg-[#142646] py-2.5 px-1.5 text-center">
                        <p className="font-mono text-[13px] font-bold tabular-nums text-white">
                          {blockedCount}
                        </p>
                        <p className="text-[9.5px] text-[#A3BBE0] mt-0.5">Bloccati</p>
                      </div>
                      <div className="rounded-[18px] bg-[#142646] py-2.5 px-1.5 text-center">
                        <p className="font-mono text-[13px] font-bold tabular-nums text-white">
                          {allowedCount}
                        </p>
                        <p className="text-[9.5px] text-[#A3BBE0] mt-0.5">Consentiti</p>
                      </div>
                    </div>

                    {/* Organized 4-pill Hub: Scudi | Diagn. | Batteria | App */}
                    {(() => {
                      const phoneBattery = computeBatteryEfficiencyMetrics(config, logs);
                      const phoneWeekly = computeWeeklyPrivacyReport(config, logs);
                      const sentinelApps = evaluateObservedApps(config);
                      const observingCount = sentinelApps.filter((a) => a.status === 'observing').length;
                      const firstObserving = sentinelApps.find((a) => a.status === 'observing');
                      const leakReport = runDnsLeakDiagnostic(config);
                      const leakTotal = leakReport.leakCount + leakReport.warningCount;
                      const firstFix = leakReport.checks.find((c) => c.fixActionId)?.fixActionId;
                      const burstSummary = evaluateTrackerBursts(config);
                      const topBurst = burstSummary.events.find(
                        (e) =>
                          !e.mitigated &&
                          e.retriesPerMin >= config.trackerBurstAlert.retryThresholdPerMin
                      );

                      return (
                        <div className="space-y-2.5">
                          <div
                            role="tablist"
                            aria-label="Sezioni Scudo telefono"
                            data-testid="phone-shield-hub-tabs"
                            className="grid grid-cols-4 p-0.5 rounded-full bg-[#0E1B33] border border-[#243E70]"
                          >
                            <button
                              type="button"
                              role="tab"
                              aria-selected={shieldHubTab === 'health'}
                              data-testid="phone-hub-health"
                              onClick={() => setShieldHubTab('health')}
                              className={`py-1.5 px-1 rounded-full text-[9.5px] font-semibold flex items-center justify-center gap-0.5 cursor-pointer transition-colors ${
                                shieldHubTab === 'health'
                                  ? 'bg-[#C7DDFE] text-[#0B1528]'
                                  : 'text-[#B8CEF0] hover:text-white'
                              }`}
                            >
                              <span>Scudi</span>
                            </button>
                            <button
                              type="button"
                              role="tab"
                              aria-selected={shieldHubTab === 'diagnostics'}
                              data-testid="phone-hub-diagnostics"
                              onClick={() => setShieldHubTab('diagnostics')}
                              className={`py-1.5 px-1 rounded-full text-[9.5px] font-semibold flex items-center justify-center gap-0.5 cursor-pointer transition-colors ${
                                shieldHubTab === 'diagnostics'
                                  ? 'bg-[#C7DDFE] text-[#0B1528]'
                                  : 'text-[#B8CEF0] hover:text-white'
                              }`}
                            >
                              <span>Diagn.</span>
                              {leakTotal > 0 && (
                                <span className="w-1.5 h-1.5 rounded-full bg-[#F59E0B]" aria-hidden="true" />
                              )}
                            </button>
                            <button
                              type="button"
                              role="tab"
                              aria-selected={shieldHubTab === 'battery'}
                              data-testid="phone-hub-battery"
                              onClick={() => setShieldHubTab('battery')}
                              className={`py-1.5 px-1 rounded-full text-[9.5px] font-semibold flex items-center justify-center gap-0.5 cursor-pointer transition-colors ${
                                shieldHubTab === 'battery'
                                  ? 'bg-[#C7DDFE] text-[#0B1528]'
                                  : 'text-[#B8CEF0] hover:text-white'
                              }`}
                            >
                              <span>Batteria</span>
                              {burstSummary.activeBurstCount > 0 && (
                                <span className="px-1 rounded-full bg-[#F59E0B] text-[#0B1528] text-[8px] font-bold">
                                  {burstSummary.activeBurstCount}
                                </span>
                              )}
                            </button>
                            <button
                              type="button"
                              role="tab"
                              aria-selected={shieldHubTab === 'apps'}
                              data-testid="phone-hub-apps"
                              onClick={() => setShieldHubTab('apps')}
                              className={`py-1.5 px-1 rounded-full text-[9.5px] font-semibold flex items-center justify-center gap-0.5 cursor-pointer transition-colors ${
                                shieldHubTab === 'apps'
                                  ? 'bg-[#C7DDFE] text-[#0B1528]'
                                  : 'text-[#B8CEF0] hover:text-white'
                              }`}
                            >
                              <span>App</span>
                              {observingCount > 0 && (
                                <span className="px-1 rounded-full bg-[#FB7185] text-[#0B1528] text-[8px] font-bold">
                                  {observingCount}
                                </span>
                              )}
                            </button>
                          </div>

                          {shieldHubTab === 'health' && (
                            <div className="space-y-2">
                              {/* Scudo Anti-Phishing & NRD 30g card (Idea 04) */}
                              <div
                                data-testid="phone-anti-phishing-card"
                                className="rounded-[20px] bg-[#142646] p-3 space-y-2 border border-[#3B82F6]/30"
                              >
                                <button
                                  type="button"
                                  onClick={() => setPhonePhishingOpen((prev) => !prev)}
                                  className="w-full flex items-center justify-between gap-2 text-left cursor-pointer"
                                >
                                  <div className="min-w-0">
                                    <p className="text-[11px] font-semibold text-white">
                                      Scudo Anti-Phishing &amp; NRD
                                    </p>
                                    <p className="text-[9.5px] text-[#A3BBE0]">
                                      {config.antiPhishing.enabled
                                        ? `${config.antiPhishing.recentThreats.length} minacce bloccate · NRD < ${config.antiPhishing.nrdWindowDays}g`
                                        : 'Difesa in pausa'}
                                    </p>
                                  </div>
                                  <span
                                    className={`px-2 py-0.5 rounded-full text-[9.5px] font-semibold shrink-0 ${
                                      config.antiPhishing.enabled
                                        ? 'bg-[#3B82F6]/25 text-[#93C5FD]'
                                        : 'bg-[#0E1B33] text-[#94A3B8]'
                                    }`}
                                  >
                                    {config.antiPhishing.enabled ? 'Attivo' : 'Off'}
                                  </span>
                                </button>

                                {phonePhishingOpen && (
                                  <div className="pt-1.5 border-t border-[#1E3764] space-y-2">
                                    {config.antiPhishing.recentThreats[0] && (
                                      <div className="rounded-[14px] bg-[#1F1627] border border-[#FB7185]/60 p-2.5 space-y-1">
                                        <p className="text-[9.5px] font-semibold text-[#FB7185]">
                                          Ultimo Tentativo Bloccato
                                        </p>
                                        <p className="font-mono text-[10px] text-white break-all">
                                          {defangDomain(config.antiPhishing.recentThreats[0].domain)}
                                        </p>
                                        <div className="flex flex-wrap gap-1">
                                          {config.antiPhishing.recentThreats[0].domainAgeLabel && (
                                            <span className="px-1.5 py-0.5 rounded-full bg-[#3A1E2E] text-[8.5px] text-[#FDA4AF]">
                                              {config.antiPhishing.recentThreats[0].domainAgeLabel}
                                            </span>
                                          )}
                                          {config.antiPhishing.recentThreats[0].impersonatedBrand && (
                                            <span className="px-1.5 py-0.5 rounded-full bg-[#3A1E2E] text-[8.5px] text-[#FDA4AF]">
                                              Imita {config.antiPhishing.recentThreats[0].impersonatedBrand}
                                            </span>
                                          )}
                                        </div>
                                      </div>
                                    )}

                                    <div className="grid grid-cols-2 gap-1.5">
                                      <button
                                        type="button"
                                        onClick={() =>
                                          onUpdateAntiPhishing({
                                            blockNrd: !config.antiPhishing.blockNrd
                                          })
                                        }
                                        className={`px-2 py-1.5 rounded-[12px] text-[9.5px] font-semibold text-left cursor-pointer ${
                                          config.antiPhishing.blockNrd
                                            ? 'bg-[#0E1B33] text-[#6EE7B7]'
                                            : 'bg-[#0E1B33] text-[#94A3B8]'
                                        }`}
                                      >
                                        NRD &lt; {config.antiPhishing.nrdWindowDays}g:{' '}
                                        {config.antiPhishing.blockNrd ? 'ON' : 'OFF'}
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() =>
                                          onUpdateAntiPhishing({
                                            blockTyposquatting: !config.antiPhishing.blockTyposquatting
                                          })
                                        }
                                        className={`px-2 py-1.5 rounded-[12px] text-[9.5px] font-semibold text-left cursor-pointer ${
                                          config.antiPhishing.blockTyposquatting
                                            ? 'bg-[#0E1B33] text-[#93C5FD]'
                                            : 'bg-[#0E1B33] text-[#94A3B8]'
                                        }`}
                                      >
                                        Typo: {config.antiPhishing.blockTyposquatting ? 'ON' : 'OFF'}
                                      </button>
                                    </div>

                                    <button
                                      type="button"
                                      onClick={onSimulatePhishingThreat}
                                      className="w-full py-1.5 rounded-full bg-[#3B82F6] hover:bg-[#2563EB] text-white text-[10px] font-semibold cursor-pointer"
                                    >
                                      Testa Blocco Phishing SMS
                                    </button>
                                  </div>
                                )}
                              </div>

                              {/* Auto-Guarisci App + Pixel Email quick tiles (Ideas 01 & 03) */}
                              <div
                                data-testid="phone-self-healing-tile"
                                className="rounded-[18px] bg-[#142646] px-3 py-2.5 flex items-center justify-between gap-2"
                              >
                                <div className="min-w-0">
                                  <p className="text-[11px] font-semibold text-white break-words leading-snug">
                                    Auto-Guarisci App
                                  </p>
                                  <p className="text-[9.5px] text-[#A3BBE0] break-words leading-snug">
                                    {config.selfHealing.activeSession
                                      ? `Attivo: ${config.selfHealing.activeSession.appName} (10m)`
                                      : `Pixel Email: ${config.emailClipboardGuardian.blockedPixelsCount} fermati`}
                                  </p>
                                </div>
                                {onStartSelfHealing && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      onStartSelfHealing(SELF_HEALING_APP_CATALOG[0].id)
                                    }
                                    className="px-2.5 py-1 rounded-full bg-[#3B82F6] text-white text-[9.5px] font-bold shrink-0 cursor-pointer"
                                  >
                                    {config.selfHealing.activeSession ? 'Attivo' : 'Ripara 1-Tap'}
                                  </button>
                                )}
                              </div>
                            </div>
                          )}

                          {shieldHubTab === 'diagnostics' && (
                            <div className="space-y-2">
                              {/* DNS Protection Test expandable card */}
                              <div className="rounded-[20px] bg-[#142646] p-3 space-y-2">
                                <button
                                  type="button"
                                  data-testid="phone-open-dns-test-btn"
                                  onClick={() => setPhoneDnsTestOpen((prev) => !prev)}
                                  className="w-full flex items-center justify-between gap-2 text-left cursor-pointer"
                                >
                                  <div className="min-w-0">
                                    <p className="text-[11px] font-semibold text-white">
                                      Test Protezione DNS
                                    </p>
                                    <p className="text-[9.5px] text-[#A3BBE0]">
                                      {phoneProtectionSuite.blockedCount}/{phoneProtectionSuite.totalCount} sonde bloccate
                                    </p>
                                  </div>
                                  <span className="px-2.5 py-1 rounded-full bg-[#C7DDFE] text-[#0B1528] font-mono text-[10.5px] font-bold shrink-0">
                                    {phoneProtectionSuite.score}%
                                  </span>
                                </button>

                                {phoneDnsTestOpen && (
                                  <div className="pt-1.5 border-t border-[#1E3764] space-y-1.5">
                                    {phoneProtectionSuite.categories.map((cat) => (
                                      <div key={cat.id} className="space-y-0.5">
                                        <div className="flex items-center justify-between text-[9.5px] text-[#C7DDFE]">
                                          <span>{cat.label}</span>
                                          <span className="font-mono">
                                            {cat.blockedCount}/{cat.totalCount}
                                          </span>
                                        </div>
                                        <div className="h-1.5 rounded-full bg-[#0E1B33] overflow-hidden">
                                          <div
                                            className={cat.percent === 100 ? 'h-full bg-[#10B981]' : 'h-full bg-[#3B82F6]'}
                                            style={{ width: `${cat.percent}%` }}
                                          />
                                        </div>
                                      </div>
                                    ))}
                                    {phoneProtectionSuite.recommendations[0] && (
                                      <button
                                        type="button"
                                        onClick={() => {
                                          const rec = phoneProtectionSuite.recommendations[0];
                                          if (rec.actionType === 'enable_source' && rec.sourceId) {
                                            onToggleSource(rec.sourceId);
                                          } else if (rec.actionType === 'enable_protection') {
                                            onToggleProtection();
                                          } else if (rec.actionType === 'block_domain' && rec.domain) {
                                            onQuickAddRule('blacklist', rec.domain);
                                          }
                                        }}
                                        className="w-full mt-1 py-1.5 px-2.5 rounded-full bg-[#3B82F6] text-white text-[9.5px] font-semibold cursor-pointer"
                                      >
                                        {phoneProtectionSuite.recommendations[0].title}
                                      </button>
                                    )}
                                  </div>
                                )}
                              </div>

                              {/* DNS & IPv6 Leak Check Tile */}
                              <div
                                data-testid="phone-leak-tile"
                                className="rounded-[18px] bg-[#142646] px-3 py-2.5 flex items-center justify-between gap-2"
                              >
                                <div className="min-w-0">
                                  <p className="text-[11px] font-semibold text-white break-words leading-snug">
                                    Test Leak DNS &amp; IPv6
                                  </p>
                                  <p
                                    className={`text-[9.5px] break-words leading-snug ${
                                      leakTotal === 0 ? 'text-[#6EE7B7]' : 'text-[#FCD34D]'
                                    }`}
                                  >
                                    {leakReport.headline} · {leakReport.integrityPercent}%
                                  </p>
                                </div>
                                {firstFix ? (
                                  <button
                                    type="button"
                                    onClick={() => onApplyDnsLeakFix(firstFix)}
                                    className="px-2.5 py-1 rounded-full bg-[#C7DDFE] text-[#0B1528] text-[9.5px] font-bold shrink-0 cursor-pointer"
                                  >
                                    Chiudi
                                  </button>
                                ) : (
                                  <span className="text-[9.5px] font-semibold text-[#6EE7B7] shrink-0">
                                    0 Leak
                                  </span>
                                )}
                              </div>

                              {/* Weekly Privacy Report Tile */}
                              <button
                                type="button"
                                data-testid="phone-weekly-report-card"
                                onClick={() => onOpenSection('overview')}
                                className="w-full rounded-[18px] bg-[#142646] hover:bg-[#1A315A] px-3 py-2.5 flex items-center justify-between gap-2 text-left cursor-pointer"
                              >
                                <div className="min-w-0">
                                  <p className="text-[11px] font-semibold text-white">
                                    Report 7g · {phoneWeekly.totalBlockedWeek.toLocaleString('it-IT')} tracker
                                  </p>
                                  <p className="text-[9.5px] text-[#A3BBE0] break-words leading-snug">
                                    {phoneWeekly.saved5gMegabytes.toFixed(0)} MB 5G · +{phoneWeekly.savedBatteryMinutes}m · {config.upstreamBenchmark.protocol.toUpperCase()}
                                  </p>
                                </div>
                                <span className="px-2 py-0.5 rounded-full bg-[#0E3335] text-[#6EE7B7] font-mono text-[9.5px] font-bold shrink-0">
                                  {phoneWeekly.weekOverWeekDeltaPercent}%
                                </span>
                              </button>
                            </div>
                          )}

                          {shieldHubTab === 'battery' && (
                            <div className="space-y-2">
                              {/* Battery Efficiency + Ultra-Saver Card */}
                              <div
                                data-testid="phone-battery-card"
                                className="rounded-[20px] bg-[#142646] p-3 flex items-center justify-between gap-2"
                              >
                                <div className="min-w-0">
                                  <p className="text-[11px] font-semibold text-white">
                                    Batteria · {phoneBattery.estimatedDailyDrainPercent.toFixed(1).replace('.', ',')}%/g
                                  </p>
                                  <p className="text-[9.5px] text-[#6EE7B7]">
                                    Cache Hit {phoneBattery.cacheHitRatePercent}% · TTL {phoneBattery.activeCacheTtlSeconds}s
                                  </p>
                                </div>
                                <button
                                  type="button"
                                  data-testid="phone-ultra-saver-toggle"
                                  onClick={onToggleUltraBatterySaver}
                                  className={`px-2.5 py-1 rounded-full text-[9.5px] font-semibold shrink-0 cursor-pointer ${
                                    config.batteryOptimization.ultraSaverEnabled
                                      ? 'bg-[#34D399] text-[#0B1528]'
                                      : 'bg-[#0E1B33] border border-[#2D4B82] text-[#C7DDFE]'
                                  }`}
                                >
                                  {config.batteryOptimization.ultraSaverEnabled ? 'Ultra ON' : 'Ultra OFF'}
                                </button>
                              </div>

                              {/* Burst Alert Tile */}
                              <div
                                data-testid="phone-burst-tile"
                                className="rounded-[18px] bg-[#142646] px-3 py-2.5 flex items-center justify-between gap-2"
                              >
                                <div className="min-w-0">
                                  <p className="text-[11px] font-semibold text-white break-words leading-snug">
                                    Burst Alert ·{' '}
                                    {topBurst
                                      ? `${topBurst.appName} ${topBurst.retriesPerMin}/m`
                                      : '0 loop attivi'}
                                  </p>
                                  <p className="text-[9.5px] text-[#A3BBE0] break-words leading-snug">
                                    {topBurst
                                      ? `Picco su ${topBurst.domain}`
                                      : `+${burstSummary.estimatedBatterySavedMinutesDay}m batteria salvati`}
                                  </p>
                                </div>
                                {topBurst ? (
                                  <button
                                    type="button"
                                    onClick={onMitigateAllBursts}
                                    className="px-2.5 py-1 rounded-full bg-[#3B82F6] text-white text-[9.5px] font-bold shrink-0 cursor-pointer"
                                  >
                                    Anti-Loop
                                  </button>
                                ) : (
                                  <span className="text-[9.5px] font-semibold text-[#6EE7B7] shrink-0">
                                    Calmo
                                  </span>
                                )}
                              </div>

                              {/* Watchdog ColorOS 16 & Pi-hole Status */}
                              <button
                                type="button"
                                onClick={() => {
                                  setSettingsSub('system');
                                  navigatePhoneTab('settings');
                                  onOpenSettingsTab('coloros');
                                }}
                                className="w-full rounded-[18px] bg-[#142646] hover:bg-[#1A315A] px-3 py-2.5 flex items-center justify-between gap-2 text-left cursor-pointer"
                              >
                                <div className="flex items-center gap-2 min-w-0">
                                  <BatteryCharging
                                    className="w-3.5 h-3.5 text-[#93C5FD] shrink-0"
                                    aria-hidden="true"
                                  />
                                  <div className="min-w-0">
                                    <p className="text-[10.5px] font-medium text-white break-words leading-snug">
                                      {config.colorOs.alwaysOnWatchdog
                                        ? 'Watchdog batteria attivo'
                                        : 'Watchdog disattivato'}
                                    </p>
                                    <p className="text-[9px] text-[#A3BBE0] break-words leading-snug">
                                      Pi-hole {config.piHoleSync.enabled ? 'sincronizzato' : 'manuale'} · Auto-update attivo
                                    </p>
                                  </div>
                                </div>
                                <CheckCircle2
                                  className="w-3.5 h-3.5 text-[#93C5FD] shrink-0"
                                  aria-hidden="true"
                                />
                              </button>
                            </div>
                          )}

                          {shieldHubTab === 'apps' && (
                            <div className="space-y-2">
                              {/* New App Sentinel 24h Tile */}
                              <div
                                data-testid="phone-sentinel-tile"
                                className="rounded-[18px] bg-[#142646] px-3 py-2.5 flex items-center justify-between gap-2"
                              >
                                <div className="min-w-0">
                                  <p className="text-[11px] font-semibold text-white break-words leading-snug">
                                    Sentinel 24h ·{' '}
                                    {firstObserving ? firstObserving.appName : 'Tutto blindato'}
                                  </p>
                                  <p className="text-[9.5px] text-[#A3BBE0] break-words leading-snug">
                                    {firstObserving
                                      ? `${firstObserving.trackerDomains.length} tracker al 1° avvio`
                                      : `${sentinelApps.length} nuove app verificate`}
                                  </p>
                                </div>
                                {firstObserving ? (
                                  <button
                                    type="button"
                                    onClick={() => onBlockSentinelSdks(firstObserving.id)}
                                    className="px-2.5 py-1 rounded-full bg-[#FB7185] text-[#0B1528] text-[9.5px] font-bold shrink-0 cursor-pointer"
                                  >
                                    Blocca SDK
                                  </button>
                                ) : (
                                  <span className="text-[9.5px] font-semibold text-[#6EE7B7] shrink-0">
                                    OK
                                  </span>
                                )}
                              </div>

                              {/* Raggi X Privacy App & Firewall quick summary (Idea 05) */}
                              {(() => {
                                const xray = computeAppPrivacyXray(config);
                                const nextMode = (m: AppFirewallMode): AppFirewallMode =>
                                  m === 'shield' ? 'wifi_only' : m === 'wifi_only' ? 'offline' : 'shield';
                                const modeLabel = (m: AppFirewallMode) =>
                                  m === 'offline' ? 'Offline' : m === 'wifi_only' ? 'Wi-Fi' : 'Scudo';
                                return (
                                  <div
                                    data-testid="phone-privacy-xray-card"
                                    className="rounded-[18px] bg-[#142646] p-3 space-y-2"
                                  >
                                    <div className="flex items-center justify-between gap-1">
                                      <p className="text-[10.5px] font-semibold text-white">
                                        Raggi X Notte (00–06)
                                      </p>
                                      <span className="text-[9.5px] font-mono font-bold text-[#93C5FD]">
                                        {xray.totalNightPingsBlocked} ping
                                      </span>
                                    </div>
                                    <div className="space-y-1.5">
                                      {xray.apps.slice(0, 2).map((app) => (
                                        <div
                                          key={app.packageName}
                                          className="flex items-center justify-between gap-2 rounded-[12px] bg-[#0E1B33] px-2.5 py-1.5"
                                        >
                                          <div className="min-w-0">
                                            <p className="text-[10px] font-semibold text-white break-words leading-snug">
                                              {app.appName} ·{' '}
                                              <span className="text-[#FDA4AF]">Voto {app.grade}</span>
                                            </p>
                                            <p className="text-[8.5px] text-[#A3BBE0] break-words leading-snug">
                                              {app.nightPings} ping notturni
                                            </p>
                                          </div>
                                          {onSetAppFirewallMode && (
                                            <button
                                              type="button"
                                              onClick={() =>
                                                onSetAppFirewallMode(
                                                  app.packageName,
                                                  app.appName,
                                                  nextMode(app.firewallMode)
                                                )
                                              }
                                              className={`px-2 py-0.5 rounded-full text-[9px] font-bold shrink-0 cursor-pointer ${
                                                app.firewallMode === 'offline'
                                                  ? 'bg-[#FB7185] text-[#0B1528]'
                                                  : app.firewallMode === 'wifi_only'
                                                    ? 'bg-[#C7DDFE] text-[#0B1528]'
                                                    : 'bg-[#1E3764] text-[#93C5FD]'
                                              }`}
                                            >
                                              {modeLabel(app.firewallMode)}
                                            </button>
                                          )}
                                        </div>
                                      ))}
                                    </div>
                                  </div>
                                );
                              })()}

                              {/* Split Tunnel Quick Entry */}
                              <button
                                type="button"
                                onClick={() => {
                                  setSettingsSub('apps');
                                  navigatePhoneTab('settings');
                                  onOpenSection('apps');
                                }}
                                className="w-full rounded-[18px] bg-[#142646] hover:bg-[#1A315A] px-3 py-2.5 flex items-center justify-between gap-2 text-left cursor-pointer"
                              >
                                <div className="flex items-center gap-2 min-w-0">
                                  <Smartphone
                                    className="w-3.5 h-3.5 text-[#93C5FD] shrink-0"
                                    aria-hidden="true"
                                  />
                                  <div className="min-w-0">
                                    <p className="text-[11px] font-medium text-white break-words leading-snug">
                                      Split Tunnel · {bypassedCount} escluse
                                    </p>
                                    <p className="text-[9px] text-[#A3BBE0] break-words leading-snug">
                                      OTA ColorOS, Android Auto e banking
                                    </p>
                                  </div>
                                </div>
                                <span className="text-[9.5px] text-[#C7DDFE] font-semibold shrink-0">
                                  Gestisci
                                </span>
                              </button>
                            </div>
                          )}
                        </div>
                      );
                    })()}
                  </>
                )}

                {/* TAB 2: ATTIVITÀ & REGISTRO DNS LIVE (Stile 03 Schermata 02) */}
                {activeTab === 'log' && (
                  <>
                    {/* 2 Squircle KPI Tiles: Cache RAM + Risparmio Dati */}
                    <div className="grid grid-cols-2 gap-2">
                      <div className="rounded-[20px] bg-[#142646] p-3">
                        <p className="text-[9.5px] text-[#A3BBE0]">Cache RAM</p>
                        <p className="font-display text-[16px] font-bold font-mono tabular-nums text-white mt-0.5">
                          0,4 ms
                        </p>
                        <p className="text-[9.5px] font-semibold text-[#34D399] mt-0.5">94% hit</p>
                      </div>
                      <div className="rounded-[20px] bg-[#142646] p-3">
                        <p className="text-[9.5px] text-[#A3BBE0]">Risparmio Dati</p>
                        <p className="font-display text-[16px] font-bold font-mono tabular-nums text-white mt-0.5">
                          {phoneStats.savedMegabytes.toFixed(0)} MB
                        </p>
                        <p className="text-[9.5px] font-semibold text-[#93C5FD] mt-0.5">
                          +18% batteria
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-2 px-0.5">
                      <h2 className="font-display text-[13px] font-semibold text-white">
                        {logSubTab === 'live' ? 'Registro DNS Live' : 'Statistiche'}
                      </h2>
                      {logSubTab === 'live' && logs.length > 0 && (
                        <button
                          type="button"
                          onClick={onClearLogs}
                          className="text-[10px] text-[#A3BBE0] hover:text-white cursor-pointer"
                        >
                          Svuota
                        </button>
                      )}
                    </div>

                    <div className="grid grid-cols-2 p-1 rounded-full bg-[#0E1B33]">
                      <button
                        type="button"
                        data-testid="phone-log-sub-live"
                        onClick={() => setLogSubTab('live')}
                        className={`py-1 rounded-full text-[9.5px] font-semibold cursor-pointer ${
                          logSubTab === 'live'
                            ? 'bg-[#C7DDFE] text-[#0B1528]'
                            : 'text-[#A3BBE0] hover:text-white'
                        }`}
                      >
                        Registro Live
                      </button>
                      <button
                        type="button"
                        data-testid="phone-log-sub-stats"
                        onClick={() => setLogSubTab('stats')}
                        className={`py-1 rounded-full text-[9.5px] font-semibold cursor-pointer ${
                          logSubTab === 'stats'
                            ? 'bg-[#C7DDFE] text-[#0B1528]'
                            : 'text-[#A3BBE0] hover:text-white'
                        }`}
                      >
                        Statistiche
                      </button>
                    </div>

                    {logSubTab === 'stats' ? (
                      <div className="space-y-2.5" data-testid="phone-stats-view">
                        <div className="grid grid-cols-2 p-1 rounded-full bg-[#0E1B33]">
                          <button
                            type="button"
                            onClick={() => {
                              setStatsMode('domains');
                              setPhoneSelectedAppPkg(null);
                            }}
                            className={`py-1 rounded-full text-[9px] font-semibold cursor-pointer ${
                              statsMode === 'domains'
                                ? 'bg-[#1E3764] text-[#C7DDFE]'
                                : 'text-[#8EA9D4] hover:text-white'
                            }`}
                          >
                            Top Domini
                          </button>
                          <button
                            type="button"
                            data-testid="phone-stats-noisy-apps-tab"
                            onClick={() => setStatsMode('apps')}
                            className={`py-1 rounded-full text-[9px] font-semibold cursor-pointer ${
                              statsMode === 'apps'
                                ? 'bg-[#1E3764] text-[#C7DDFE]'
                                : 'text-[#8EA9D4] hover:text-white'
                            }`}
                          >
                            App rumorose
                          </button>
                        </div>

                        {statsMode === 'apps' ? (
                          selectedPhoneNoisyApp ? (
                            <div className="rounded-[20px] bg-[#142646] p-3 space-y-2.5">
                              <button
                                type="button"
                                onClick={() => setPhoneSelectedAppPkg(null)}
                                className="inline-flex items-center gap-1 text-[9.5px] font-semibold text-[#93C5FD] cursor-pointer"
                              >
                                <ArrowLeft className="w-3 h-3" aria-hidden="true" />
                                <span>Tutte le app</span>
                              </button>
                              <div>
                                <p className="text-[11.5px] font-semibold text-white break-words leading-snug">
                                  {selectedPhoneNoisyApp.appName}
                                </p>
                                <p className="text-[9px] font-mono text-[#FDA4AF]">
                                  {selectedPhoneNoisyApp.blockedCount} bloccati (
                                  {selectedPhoneNoisyApp.sharePercent}%)
                                </p>
                              </div>
                              <div className="space-y-1.5">
                                {selectedPhoneNoisyApp.topBlockedDomains.slice(0, 3).map((d) => (
                                  <div
                                    key={d.domain}
                                    className="rounded-[12px] bg-[#0E1B33] px-2.5 py-1.5 flex items-center justify-between gap-1.5"
                                  >
                                    <span className="text-[9px] font-mono text-white break-all leading-snug">
                                      {d.domain}
                                    </span>
                                    <button
                                      type="button"
                                      onClick={() => onAddTemporaryAllow(d.domain, 15)}
                                      className="px-1.5 py-0.5 rounded-full bg-[#3B82F6] text-white text-[8px] font-semibold shrink-0 cursor-pointer"
                                    >
                                      15m
                                    </button>
                                  </div>
                                ))}
                              </div>
                              <div className="space-y-1.5 pt-0.5">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setLogSearch(selectedPhoneNoisyApp.appName);
                                    setLogFilter('all');
                                    setLogSubTab('live');
                                  }}
                                  className="w-full py-1.5 rounded-full bg-[#3B82F6] text-white text-[9.5px] font-semibold cursor-pointer"
                                >
                                  Filtra nel Registro DNS
                                </button>
                                <button
                                  type="button"
                                  onClick={() => onToggleAppBypass(selectedPhoneNoisyApp.packageName)}
                                  className="w-full py-1.5 rounded-full bg-[#0E1B33] border border-[#2D4B82] text-[#C7DDFE] text-[9.5px] font-semibold cursor-pointer"
                                >
                                  {selectedPhoneNoisyApp.bypassed
                                    ? 'Ripristina protezione'
                                    : 'Escludi con Split Tunnel'}
                                </button>
                              </div>
                            </div>
                          ) : (
                            <div className="rounded-[20px] bg-[#142646] p-3 space-y-2">
                              <span className="text-[10.5px] font-semibold text-white block">
                                App più rumorose
                              </span>
                              {phoneStats.noisyApps.slice(0, 5).map((app) => (
                                <button
                                  key={app.packageName}
                                  type="button"
                                  onClick={() => setPhoneSelectedAppPkg(app.packageName)}
                                  className="w-full text-left rounded-[12px] bg-[#0E1B33] hover:bg-[#1A2F57] px-2.5 py-2 space-y-1 cursor-pointer"
                                >
                                  <div className="flex items-center justify-between gap-1.5">
                                    <span className="text-[10px] font-medium text-white break-words leading-snug">
                                      {app.appName}
                                    </span>
                                    <span className="text-[9.5px] font-mono text-[#FDA4AF] shrink-0">
                                      {app.blockedCount} ({app.sharePercent}%)
                                    </span>
                                  </div>
                                  <div className="h-1 rounded-full bg-[#0B1528] overflow-hidden flex">
                                    <div
                                      className="h-full bg-[#FB7185]"
                                      style={{ width: `${Math.round(app.barPercent * 0.55)}%` }}
                                    />
                                    <div
                                      className="h-full bg-[#3B82F6]"
                                      style={{ width: `${Math.round(app.barPercent * 0.45)}%` }}
                                    />
                                  </div>
                                </button>
                              ))}
                            </div>
                          )
                        ) : (
                          <>
                            <div className="grid grid-cols-3 gap-1.5">
                              <div className="rounded-[16px] bg-[#142646] py-2 px-1 text-center">
                                <p className="font-mono text-[12px] font-bold text-[#FB7185] tabular-nums">
                                  {phoneStats.blockRatePercent}%
                                </p>
                                <p className="text-[9px] text-[#A3BBE0]">Blocco</p>
                              </div>
                              <div className="rounded-[16px] bg-[#142646] py-2 px-1 text-center">
                                <p className="font-mono text-[12px] font-bold text-[#93C5FD] tabular-nums">
                                  {phoneStats.savedMegabytes} MB
                                </p>
                                <p className="text-[9px] text-[#A3BBE0]">Risparmio</p>
                              </div>
                              <div className="rounded-[16px] bg-[#142646] py-2 px-1 text-center">
                                <p className="font-mono text-[12px] font-bold text-white tabular-nums">
                                  {phoneStats.avgDohLatencyMs} ms
                                </p>
                                <p className="text-[9px] text-[#A3BBE0]">DoH</p>
                              </div>
                            </div>

                            <div className="rounded-[20px] bg-[#142646] p-3 space-y-2">
                              <div className="flex items-center justify-between">
                                <span className="text-[10.5px] font-semibold text-white">
                                  Attività oraria
                                </span>
                                <span className="text-[9px] font-mono text-[#A3BBE0]">
                                  Picco {phoneStats.peakLabel}
                                </span>
                              </div>
                              <div className="grid grid-cols-12 gap-1 items-end h-20 pt-1">
                                {phoneStats.buckets.map((bucket) => {
                                  const total = bucket.allowed + bucket.blocked;
                                  const barHeight = Math.max(
                                    10,
                                    Math.round((total / maxPhoneBucket) * 100)
                                  );
                                  const blockedPct =
                                    total > 0 ? Math.round((bucket.blocked / total) * 100) : 0;
                                  return (
                                    <div
                                      key={bucket.label}
                                      className="flex flex-col items-center justify-end h-full gap-1"
                                    >
                                      <div
                                        className="w-full rounded-t-[4px] overflow-hidden flex flex-col justify-end bg-[#0E1B33]"
                                        style={{ height: `${barHeight}%` }}
                                      >
                                        <div
                                          className="w-full bg-[#FB7185]"
                                          style={{ height: `${blockedPct}%` }}
                                        />
                                        <div
                                          className="w-full bg-[#3B82F6]"
                                          style={{ height: `${100 - blockedPct}%` }}
                                        />
                                      </div>
                                      <span className="text-[7.5px] font-mono text-[#8EA9D4]">
                                        {bucket.label}
                                      </span>
                                    </div>
                                  );
                                })}
                              </div>
                            </div>

                            <div className="rounded-[20px] bg-[#142646] p-3 space-y-2">
                              <span className="text-[10.5px] font-semibold text-white block">
                                Top Tracker Bloccati
                              </span>
                              {phoneStats.topTrackers.slice(0, 4).map((tracker) => (
                                <div key={tracker.domain} className="space-y-1">
                                  <div className="flex items-center justify-between gap-1.5">
                                    <span className="text-[9.5px] font-mono text-white break-all leading-snug">
                                      {tracker.domain}
                                    </span>
                                    <button
                                      type="button"
                                      onClick={() => onAddTemporaryAllow(tracker.domain, 15)}
                                      className="px-1.5 py-0.5 rounded-full bg-[#C7DDFE] text-[#0B1528] text-[8.5px] font-semibold shrink-0 cursor-pointer"
                                    >
                                      15m
                                    </button>
                                  </div>
                                  <div className="h-1 rounded-full bg-[#0E1B33] overflow-hidden">
                                    <div
                                      className="h-full bg-[#FB7185] rounded-full"
                                      style={{ width: `${tracker.sharePercent}%` }}
                                    />
                                  </div>
                                </div>
                              ))}
                            </div>
                          </>
                        )}
                      </div>
                    ) : (
                      <>
                        {activePhoneTempAllows.length > 0 && (
                          <div className="rounded-[18px] bg-[#142646] p-2.5 space-y-2 border border-[#3B82F6]/40">
                            <div className="flex items-center gap-1.5 text-[9.5px] font-semibold text-[#C7DDFE]">
                              <Clock className="w-3 h-3 text-[#60A5FA] shrink-0" aria-hidden="true" />
                              <span>Sblocchi a tempo ({activePhoneTempAllows.length})</span>
                            </div>
                            {activePhoneTempAllows.slice(0, 3).map((rule) => {
                              const totalMs = Math.max(1000, rule.durationMinutes * 60_000);
                              const pct = Math.max(
                                4,
                                Math.min(100, Math.round(((rule.expiresAtMs - nowMs) / totalMs) * 100))
                              );
                              return (
                                <div key={rule.id} className="rounded-[12px] bg-[#0E1B33] p-2 space-y-1">
                                  <div className="flex items-center justify-between gap-1.5">
                                    <span className="text-[9.5px] font-mono text-white break-all leading-snug">
                                      {rule.host}
                                    </span>
                                    <span className="text-[9px] font-mono tabular-nums text-[#93C5FD] shrink-0">
                                      {formatRemainingDuration(rule.expiresAtMs, nowMs)}
                                    </span>
                                  </div>
                                  <div className="h-1 rounded-full bg-[#0B1528] overflow-hidden">
                                    <div
                                      className="h-full bg-[#3B82F6]"
                                      style={{ width: `${pct}%` }}
                                    />
                                  </div>
                                  <button
                                    type="button"
                                    onClick={() => onRemoveTemporaryAllow(rule.host)}
                                    className="w-full py-1 rounded-full bg-[#C7DDFE] text-[#0B1528] text-[9px] font-semibold cursor-pointer"
                                  >
                                    Ri-blocca ora
                                  </button>
                                </div>
                              );
                            })}
                          </div>
                        )}

                        {phoneTempSheetDomain && (
                          <div className="rounded-[18px] bg-[#1E3764] p-3 space-y-1.5 border border-[#3B82F6]/60">
                            <div className="flex items-center justify-between gap-1">
                              <span className="text-[10px] font-semibold text-white break-words leading-snug">
                                Gestisci {phoneTempSheetDomain}
                              </span>
                              <button
                                type="button"
                                onClick={() => setPhoneTempSheetDomain(null)}
                                className="text-[9px] text-[#A3BBE0] cursor-pointer"
                              >
                                Chiudi
                              </button>
                            </div>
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
                                  onAddTemporaryAllow(phoneTempSheetDomain, opt.mins);
                                  setPhoneTempSheetDomain(null);
                                }}
                                className="w-full py-1.5 rounded-full bg-[#0E1B33] border border-[#3B82F6]/70 text-[#F1F5F9] text-[9.5px] font-semibold cursor-pointer"
                              >
                                {opt.label}
                              </button>
                            ))}
                            <button
                              type="button"
                              onClick={() => {
                                onQuickAddRule('whitelist', phoneTempSheetDomain);
                                setPhoneTempSheetDomain(null);
                              }}
                              className="w-full py-1.5 rounded-full bg-[#C7DDFE] text-[#0B1528] text-[9.5px] font-semibold cursor-pointer"
                            >
                              Consenti sempre
                            </button>
                          </div>
                        )}

                        <div className="relative">
                          <Search
                            className="w-3.5 h-3.5 text-[#8EA9D4] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                            aria-hidden="true"
                          />
                          <input
                            type="text"
                            value={logSearch}
                            onChange={(e) => setLogSearch(e.target.value)}
                            placeholder="Cerca dominio o app..."
                            aria-label="Cerca dominio o app nel registro DNS"
                            className="w-full pl-8 pr-3 py-2 rounded-full bg-[#142646] text-[10.5px] text-white placeholder-[#8EA9D4] focus:outline-none focus:ring-1 focus:ring-[#3B82F6]"
                          />
                        </div>

                        <div className="grid grid-cols-3 p-1 rounded-full bg-[#0E1B33] gap-0.5">
                          {(
                            [
                              { id: 'all', label: 'Tutti' },
                              { id: 'blocked', label: 'Bloccati' },
                              { id: 'allowed', label: 'Consentiti' }
                            ] as const
                          ).map((tab) => (
                            <button
                              key={tab.id}
                              type="button"
                              onClick={() => setLogFilter(tab.id)}
                              className={`py-1 rounded-full text-[9.5px] font-semibold cursor-pointer ${
                                logFilter === tab.id
                                  ? 'bg-[#C7DDFE] text-[#0B1528]'
                                  : 'text-[#A3BBE0] hover:text-white'
                              }`}
                            >
                              {tab.label}
                            </button>
                          ))}
                        </div>

                        {filteredLogs.length === 0 ? (
                          <div className="rounded-[18px] bg-[#142646] p-3.5 text-[10.5px] text-[#A3BBE0]">
                            Nessuna richiesta DNS corrispondente al filtro.
                          </div>
                        ) : (
                          <div className="space-y-2">
                            {filteredLogs.slice(0, 12).map((entry) => {
                              const isBlocked = entry.verdict === 'blocked';
                              const isTempAllowed =
                                !isBlocked &&
                                activePhoneTempAllows.some(
                                  (r) => normalizeDomain(r.host) === normalizeDomain(entry.domain)
                                );
                              return (
                                <div
                                  key={entry.id}
                                  className="rounded-[18px] bg-[#142646] px-3 py-2.5 flex items-center justify-between gap-2"
                                >
                                  <div className="min-w-0">
                                    <p className="text-[10.5px] font-medium text-white break-all leading-snug">
                                      {entry.domain}
                                    </p>
                                    <p
                                      className={`text-[9.5px] font-mono break-words leading-snug ${
                                        isBlocked
                                          ? 'text-[#FDA4AF]'
                                          : isTempAllowed
                                            ? 'text-[#93C5FD]'
                                            : 'text-[#6EE7B7]'
                                      }`}
                                    >
                                      {entry.appName} ·{' '}
                                      {isBlocked
                                        ? 'Bloccato'
                                        : isTempAllowed
                                          ? 'A tempo'
                                          : 'Consentito'}
                                    </p>
                                  </div>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      if (isBlocked) {
                                        setPhoneTempSheetDomain(entry.domain);
                                      } else if (isTempAllowed) {
                                        onRemoveTemporaryAllow(entry.domain);
                                      } else {
                                        onQuickAddRule('blacklist', entry.domain);
                                      }
                                    }}
                                    className={`px-2.5 py-1 rounded-full text-[9.5px] font-semibold shrink-0 cursor-pointer ${
                                      isBlocked
                                        ? 'bg-[#C7DDFE] text-[#0B1528]'
                                        : 'bg-[#FB7185] text-[#0B1528]'
                                    }`}
                                  >
                                    {isBlocked
                                      ? 'Consenti'
                                      : isTempAllowed
                                        ? 'Ri-blocca'
                                        : 'Blocca'}
                                  </button>
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </>
                    )}
                  </>
                )}

                {/* TAB 3: AI STUDIO / LISTE & REGOLE (Separati da switcher pulito) */}
                {activeTab === 'lists' && (
                  <>
                    <div
                      role="tablist"
                      aria-label="Modalità AI Studio o Liste"
                      data-testid="phone-ai-lists-switcher"
                      className="grid grid-cols-2 p-1 rounded-full bg-[#0E1B33] border border-[#243E70]"
                    >
                      <button
                        type="button"
                        role="tab"
                        aria-selected={aiOrListsMode === 'ai'}
                        data-testid="phone-mode-ai"
                        onClick={() => {
                          setAiOrListsMode('ai');
                          onOpenSection('ai');
                        }}
                        className={`py-1 rounded-full text-[9.5px] font-semibold cursor-pointer transition-colors ${
                          aiOrListsMode === 'ai'
                            ? 'bg-[#C7DDFE] text-[#0B1528]'
                            : 'text-[#A3BBE0] hover:text-white'
                        }`}
                      >
                        AI Studio
                      </button>
                      <button
                        type="button"
                        role="tab"
                        aria-selected={aiOrListsMode === 'lists'}
                        data-testid="phone-mode-lists"
                        onClick={() => {
                          setAiOrListsMode('lists');
                          onOpenSection('lists');
                        }}
                        className={`py-1 rounded-full text-[9.5px] font-semibold cursor-pointer transition-colors ${
                          aiOrListsMode === 'lists'
                            ? 'bg-[#C7DDFE] text-[#0B1528]'
                            : 'text-[#A3BBE0] hover:text-white'
                        }`}
                      >
                        Liste ({enabledSourcesCount})
                      </button>
                    </div>

                    {aiOrListsMode === 'ai' ? (
                      <>
                        {/* Featured Cobalt Hero Card: Ripara un'app che non carica */}
                        <div
                          data-testid="phone-ai-hero-card"
                          className="rounded-[22px] bg-gradient-to-br from-[#2563EB] to-[#1D4ED8] p-3.5 space-y-2.5 text-white"
                        >
                          <div className="flex items-center gap-1.5">
                            <Sparkles className="w-4 h-4 text-[#C7DDFE] shrink-0" aria-hidden="true" />
                            <p className="font-display text-[12.5px] font-bold leading-snug">
                              Ripara un’app che non carica
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              runPhoneAiRepair();
                              onOpenSection('ai');
                            }}
                            className="w-full py-2 px-3 rounded-full bg-[#C7DDFE] hover:bg-white text-[#0B1528] text-[10.5px] font-bold cursor-pointer transition-colors"
                          >
                            Analizza e ripara con AI
                          </button>
                        </div>

                        {phoneAiRepairResult && (
                          <div
                            data-testid="phone-ai-repair-result"
                            className="rounded-[18px] bg-[#1E3764] border border-[#60A5FA]/40 p-3 space-y-2"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-[9px] font-bold uppercase text-[#93C5FD]">
                                Diagnosi 15s pronta
                              </span>
                              <button
                                type="button"
                                onClick={() => setPhoneAiRepairResult(null)}
                                className="text-[9px] text-[#A3BBE0] hover:text-white cursor-pointer"
                              >
                                Chiudi
                              </button>
                            </div>
                            <p className="font-mono text-[10px] text-white break-all">
                              {phoneAiRepairResult.domain}
                            </p>
                            <p className="text-[9px] text-[#C7DDFE] leading-relaxed">
                              {phoneAiRepairResult.reason}
                            </p>
                            <button
                              type="button"
                              onClick={() => {
                                onAddTemporaryAllow(phoneAiRepairResult.domain, 15);
                                setPhoneAiRepairResult(null);
                              }}
                              className="w-full py-1.5 px-3 rounded-full bg-[#C7DDFE] hover:bg-white text-[#0B1528] text-[10px] font-bold cursor-pointer"
                            >
                              Sblocca 15m: {phoneAiRepairResult.domain}
                            </button>
                          </div>
                        )}

                        {/* 2x2 AI Studio Squircle Tool Grid */}
                        <div className="grid grid-cols-2 gap-2">
                          <button
                            type="button"
                            onClick={() => onOpenSection('ai')}
                            className="rounded-[20px] bg-[#142646] hover:bg-[#192F56] p-2.5 text-left space-y-1 cursor-pointer"
                          >
                            <span className="w-6 h-6 rounded-[8px] bg-[#10B981]/20 text-[#34D399] inline-flex items-center justify-center">
                              <Shield className="w-3.5 h-3.5" aria-hidden="true" />
                            </span>
                            <p className="text-[10.5px] font-bold text-white leading-tight">
                              Controlla SMS
                            </p>
                            <p className="text-[9px] text-[#A3BBE0]">Anti-phishing</p>
                          </button>

                          <button
                            type="button"
                            onClick={() => onOpenSection('ai')}
                            className="rounded-[20px] bg-[#142646] hover:bg-[#192F56] p-2.5 text-left space-y-1 cursor-pointer"
                          >
                            <p className="text-[10.5px] font-bold text-white leading-tight">
                              Audit Privacy
                            </p>
                            <p className="font-mono text-[14px] font-bold text-[#60A5FA] leading-none">
                              96/100
                            </p>
                            <p className="text-[9px] text-[#A3BBE0]">Report 7 giorni</p>
                          </button>

                          <button
                            type="button"
                            onClick={() => onOpenSection('ai')}
                            className="rounded-[20px] bg-[#142646] hover:bg-[#192F56] p-2.5 text-left space-y-1 cursor-pointer"
                          >
                            <span className="w-6 h-6 rounded-[8px] bg-[#3B82F6]/20 text-[#93C5FD] inline-flex items-center justify-center">
                              <Search className="w-3.5 h-3.5" aria-hidden="true" />
                            </span>
                            <p className="text-[10.5px] font-bold text-white leading-tight">
                              Spiega Dominio
                            </p>
                            <p className="text-[9px] text-[#A3BBE0]">Analisi tracker</p>
                          </button>

                          <button
                            type="button"
                            onClick={() => onOpenSection('ai')}
                            className="rounded-[20px] bg-[#142646] hover:bg-[#192F56] p-2.5 text-left space-y-1 cursor-pointer"
                          >
                            <span className="w-6 h-6 rounded-[8px] bg-[#60A5FA]/20 text-[#93C5FD] inline-flex items-center justify-center">
                              <Wand2 className="w-3.5 h-3.5" aria-hidden="true" />
                            </span>
                            <p className="text-[10.5px] font-bold text-white leading-tight">
                              Regole Smart
                            </p>
                            <p className="text-[9px] text-[#A3BBE0]">In italiano</p>
                          </button>
                        </div>

                        {/* Parallelismo & Cache DNS / AI Compact Card */}
                        <div
                          data-testid="phone-ai-cache-card"
                          className="rounded-[20px] bg-[#142646] p-3 space-y-1.5"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <p className="text-[10.5px] font-semibold text-white">
                              Parallelismo &amp; Cache
                            </p>
                            <span className="px-2 py-0.5 rounded-full bg-[#0E3335] text-[#6EE7B7] font-mono text-[8.5px] font-bold">
                              0,4 ms
                            </span>
                          </div>
                          <p className="text-[9px] text-[#A3BBE0] leading-relaxed">
                            Cache DNS 4.096 host (Serve-Stale) · DoH Racing ×2 · ETag 304 · Cache AI 7g
                          </p>
                        </div>
                      </>
                    ) : (
                      <>
                        <div className="grid grid-cols-2 p-1 rounded-full bg-[#0E1B33]">
                          <button
                            type="button"
                            onClick={() => setListsSubTab('sources')}
                            className={`py-1 rounded-full text-[9.5px] font-semibold cursor-pointer ${
                              listsSubTab === 'sources'
                                ? 'bg-[#C7DDFE] text-[#0B1528]'
                                : 'text-[#A3BBE0] hover:text-white'
                            }`}
                          >
                            Sorgenti ({enabledSourcesCount})
                          </button>
                          <button
                            type="button"
                            onClick={() => setListsSubTab('wildcard')}
                            className={`py-1 rounded-full text-[9.5px] font-semibold cursor-pointer ${
                              listsSubTab === 'wildcard'
                                ? 'bg-[#C7DDFE] text-[#0B1528]'
                                : 'text-[#A3BBE0] hover:text-white'
                            }`}
                          >
                            Wildcard ({config.blacklist.filter((r) => r.host.startsWith('*.')).length})
                          </button>
                        </div>

                        {listsSubTab === 'wildcard' ? (
                      <div className="rounded-[22px] bg-[#142646] p-3.5 space-y-2.5">
                        <div className="flex items-center justify-between">
                          <h2 className="font-display text-[12px] font-semibold text-white">
                            Regole Wildcard
                          </h2>
                          <span className="text-[9.5px] font-mono text-[#93C5FD]">
                            {config.blacklist.filter((r) => r.host.startsWith('*.')).length} attive
                          </span>
                        </div>
                        {config.blacklist
                          .filter((r) => r.host.startsWith('*.'))
                          .slice(0, 6)
                          .map((rule) => (
                            <div
                              key={rule.id}
                              className="rounded-[14px] bg-[#1E3764] px-2.5 py-2 flex items-center justify-between gap-2"
                            >
                              <span className="text-[10px] font-mono text-[#FDA4AF] break-all leading-snug">
                                {rule.host}
                              </span>
                              <span className="text-[8.5px] font-mono text-[#A3BBE0]">BLOCK</span>
                            </div>
                          ))}
                        <button
                          type="button"
                          onClick={() => onOpenSection('lists')}
                          className="w-full py-1.5 rounded-full bg-[#1E3764] hover:bg-[#27467C] text-[10px] font-semibold text-[#C7DDFE] cursor-pointer"
                        >
                          Gestisci wildcard in Liste →
                        </button>
                      </div>
                    ) : (
                      <>
                        <div className="rounded-[24px] bg-[#142646] p-4 space-y-3">
                          <div className="flex items-center justify-between gap-2">
                            <h2 className="font-display text-[13px] font-semibold text-white break-words leading-snug">
                              Aggiornamento Liste
                            </h2>
                            <span className="font-mono text-[10px] text-[#93C5FD] whitespace-nowrap shrink-0">
                              {enabledSourcesCount}/{config.sources.length} attive
                            </span>
                          </div>

                          <button
                            type="button"
                            data-testid="phone-update-lists-btn"
                            onClick={handlePhoneUpdateLists}
                            className="w-full py-2.5 px-3.5 rounded-full bg-[#3B82F6] hover:bg-[#2563EB] text-white text-[11px] font-semibold flex items-center justify-center gap-2 cursor-pointer"
                          >
                            <RefreshCw
                              className={`w-3.5 h-3.5 shrink-0 ${updatingLists ? 'animate-spin' : ''}`}
                              aria-hidden="true"
                            />
                            <span>{updatingLists ? 'Aggiornamento...' : 'Aggiorna liste ora'}</span>
                          </button>

                          <p className="text-[10px] text-[#A3BBE0] leading-relaxed">
                            Ultimo sync:{' '}
                            <span className="font-mono text-[#DCEAFE]">{latestUpdateStamp}</span>
                            {config.piHoleSync.enabled
                              ? ` · Pi-hole Auto-Sync (${config.piHoleSync.intervalHours}h)`
                              : ''}
                          </p>
                        </div>

                        <div
                          data-testid="phone-list-optimizer-card"
                          className="rounded-[20px] bg-[#142646] p-3 flex items-center justify-between gap-2"
                        >
                          <div className="min-w-0">
                            <p className="text-[10.5px] font-semibold text-white break-words leading-snug">
                              Ottimizzatore RAM ·{' '}
                              {config.listOptimization.compactedIndex
                                ? `${listOptReport.ramAfterMb.toFixed(1).replace('.', ',')} MB`
                                : `${listOptReport.ramBeforeMb.toFixed(1).replace('.', ',')} → ${listOptReport.ramAfterMb.toFixed(1).replace('.', ',')} MB`}
                            </p>
                            <p className="text-[9px] text-[#A3BBE0] break-words leading-snug">
                              {listOptReport.duplicatesRemoved.toLocaleString('it-IT')} duplicati ·{' '}
                              {listOptReport.conflicts.length} conflitti
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={onCompactListIndex}
                            className={`px-2.5 py-1 rounded-full text-[9px] font-semibold shrink-0 cursor-pointer ${
                              config.listOptimization.compactedIndex
                                ? 'bg-[#0E3335] text-[#6EE7B7]'
                                : 'bg-[#C7DDFE] text-[#0B1528]'
                            }`}
                          >
                            {config.listOptimization.compactedIndex ? 'Ottimale' : 'Compatta'}
                          </button>
                        </div>

                        <div className="rounded-[24px] bg-[#142646] p-3.5 space-y-2">
                          <div className="flex items-center justify-between px-1">
                            <span className="text-[11px] font-semibold text-white">
                              Sorgenti ({config.sources.length})
                            </span>
                            <span className="text-[10px] font-mono text-[#93C5FD]">
                              {formattedRules} domini
                            </span>
                          </div>
                          {config.sources.map((src) => (
                            <div
                              key={src.id}
                              className="rounded-[16px] bg-[#1E3764] px-3 py-2 flex items-center justify-between gap-2"
                            >
                              <div className="min-w-0">
                                <p className="text-[10.5px] font-medium text-white break-words leading-snug">
                                  {src.label}
                                </p>
                                <p className="text-[9.5px] font-mono text-[#A3BBE0]">
                                  {src.entryCount.toLocaleString('it-IT')} domini
                                </p>
                              </div>
                              <button
                                type="button"
                                onClick={() => onToggleSource(src.id)}
                                aria-label={`Attiva o disattiva ${src.label}`}
                                className={`px-2 py-0.5 rounded-full text-[9.5px] font-semibold shrink-0 cursor-pointer ${
                                  src.enabled
                                    ? 'bg-[#C7DDFE] text-[#0B1528]'
                                    : 'bg-[#142646] text-[#A3BBE0]'
                                }`}
                              >
                                {src.enabled ? 'ON' : 'OFF'}
                              </button>
                            </div>
                          ))}
                        </div>
                      </>
                    )}
                      </>
                    )}
                  </>
                )}

                {/* TAB 4: IMPOSTAZIONI (Stile 03 Schermata 04) */}
                {activeTab === 'settings' && (
                  <>
                    {/* Top 2 Stile 03 Squircle Tiles: Bypass Banche + Liste Hosts */}
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => setSettingsSub('apps')}
                        className="rounded-[22px] bg-[#2563EB] p-3 text-left flex flex-col justify-between min-h-[96px] cursor-pointer"
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className="w-6 h-6 rounded-[8px] bg-white/20 text-white inline-flex items-center justify-center">
                            <Building2 className="w-3.5 h-3.5" aria-hidden="true" />
                          </span>
                          <span className="px-1.5 py-0.5 rounded-full bg-[#0B1528]/40 text-[8.5px] font-bold text-white">
                            ON
                          </span>
                        </div>
                        <div className="mt-1.5">
                          <p className="font-display text-[11px] font-bold text-white leading-tight">
                            Bypass Banche
                          </p>
                          <p className="text-[9px] text-[#DCEAFE] mt-0.5">
                            {bypassedCount} app escluse
                          </p>
                        </div>
                      </button>

                      <button
                        type="button"
                        data-testid="phone-settings-lists-tile"
                        onClick={() => {
                          setAiOrListsMode('lists');
                          navigatePhoneTab('lists');
                          onOpenSection('lists');
                        }}
                        className="rounded-[22px] bg-[#142646] hover:bg-[#192F56] p-3 text-left flex flex-col justify-between min-h-[96px] cursor-pointer"
                      >
                        <span className="w-6 h-6 rounded-full bg-[#10B981]/20 text-[#34D399] inline-flex items-center justify-center">
                          <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                        </span>
                        <div className="mt-1.5">
                          <p className="font-display text-[11px] font-bold text-white leading-tight">
                            Liste Hosts
                          </p>
                          <p className="text-[9px] font-mono text-[#93C5FD] mt-0.5">
                            {formattedRules} · ETag 304
                          </p>
                        </div>
                      </button>
                    </div>

                    <div className="grid grid-cols-2 p-1 rounded-full bg-[#0E1B33]">
                      <button
                        type="button"
                        onClick={() => setSettingsSub('system')}
                        className={`py-1 rounded-full text-[9.5px] font-semibold cursor-pointer ${
                          settingsSub === 'system'
                            ? 'bg-[#C7DDFE] text-[#0B1528]'
                            : 'text-[#A3BBE0] hover:text-white'
                        }`}
                      >
                        Sistema &amp; Pi-hole
                      </button>
                      <button
                        type="button"
                        onClick={() => setSettingsSub('apps')}
                        className={`py-1 rounded-full text-[9.5px] font-semibold cursor-pointer ${
                          settingsSub === 'apps'
                            ? 'bg-[#C7DDFE] text-[#0B1528]'
                            : 'text-[#A3BBE0] hover:text-white'
                        }`}
                      >
                        App &amp; Banche ({bypassedCount})
                      </button>
                    </div>

                    {settingsSub === 'apps' ? (
                      <div className="rounded-[24px] bg-[#142646] p-3.5 space-y-2">
                        <div className="flex items-center justify-between px-1 pb-0.5">
                          <h2 className="font-display text-[13px] font-semibold text-white">
                            Split Tunnel App
                          </h2>
                          <span className="text-[10px] font-mono text-[#93C5FD]">
                            {bypassedCount} bypass
                          </span>
                        </div>
                        {config.apps.map((app) => (
                          <div
                            key={app.packageName}
                            className="rounded-[16px] bg-[#1E3764] px-3 py-2 flex items-center justify-between gap-2"
                          >
                            <div className="min-w-0">
                              <p className="text-[10.5px] font-medium text-white break-words leading-snug">
                                {app.appName}
                              </p>
                              <p className="text-[9.5px] font-mono text-[#A3BBE0] break-all leading-snug">
                                {app.packageName}
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() => onToggleAppBypass(app.packageName)}
                              className={`px-2 py-0.5 rounded-full text-[9.5px] font-semibold shrink-0 cursor-pointer ${
                                app.bypassed
                                  ? 'bg-[#C7DDFE] text-[#0B1528]'
                                  : 'bg-[#142646] text-[#A3BBE0]'
                              }`}
                            >
                              {app.bypassed ? 'Bypass' : 'Filtra'}
                            </button>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <>
                        {/* Card 1: Auto-Sync Pi-hole */}
                        <div className="rounded-[24px] bg-[#142646] p-4 space-y-2.5">
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-1.5 min-w-0">
                              <Server
                                className="w-3.5 h-3.5 text-[#93C5FD] shrink-0"
                                aria-hidden="true"
                              />
                              <h2 className="font-display text-[13px] font-semibold text-white break-words leading-snug">
                                Auto-Sync Pi-hole
                              </h2>
                            </div>
                            <button
                              type="button"
                              role="switch"
                              aria-checked={config.piHoleSync.enabled}
                              aria-label="Attiva o disattiva Auto-Sync Pi-hole su smartphone"
                              onClick={onTogglePiHoleAutoSync}
                              className={`px-2 py-0.5 rounded-full text-[9.5px] font-semibold shrink-0 cursor-pointer ${
                                config.piHoleSync.enabled
                                  ? 'bg-[#C7DDFE] text-[#0B1528]'
                                  : 'bg-[#1E3764] text-[#A3BBE0]'
                              }`}
                            >
                              {config.piHoleSync.enabled ? 'ON' : 'OFF'}
                            </button>
                          </div>

                          <div className="rounded-[14px] bg-[#1E3764] px-3 py-2 text-[10px] space-y-0.5">
                            <p className="font-mono text-white break-all leading-snug">
                              {config.piHoleSync.baseUrl}
                            </p>
                            <p className="text-[#A3BBE0]">
                              API {config.piHoleSync.apiVersion.toUpperCase()} · Ogni{' '}
                              {config.piHoleSync.intervalHours}h
                              {config.piHoleSync.wifiOnly ? ' · Solo Wi-Fi' : ''}
                            </p>
                          </div>

                          <button
                            type="button"
                            data-testid="phone-pihole-sync-btn"
                            onClick={() => {
                              onSyncFromPiHoleNow();
                              onOpenSettingsTab('pihole');
                            }}
                            className="w-full py-2 px-3 rounded-full bg-[#3B82F6] hover:bg-[#2563EB] text-white text-[10.5px] font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
                          >
                            <RefreshCw className="w-3 h-3 shrink-0" aria-hidden="true" />
                            <span>Sincronizza da Pi-hole</span>
                          </button>

                          {config.piHoleSync.twoWayPushEnabled && (
                            <div className="pt-1.5 border-t border-[#1E3764] space-y-1.5">
                              <div className="flex items-center justify-between text-[9.5px]">
                                <span className="text-[#C7DDFE] font-semibold">
                                  Sync Bidirezionale (Push)
                                </span>
                                <span className="font-mono text-[#93C5FD]">
                                  {config.piHoleSync.pendingOutboundChanges.length} pronte
                                </span>
                              </div>
                              <button
                                type="button"
                                data-testid="phone-pihole-push-btn"
                                disabled={config.piHoleSync.pendingOutboundChanges.length === 0}
                                onClick={() => {
                                  onPushToPiHoleNow();
                                  onOpenSettingsTab('pihole');
                                }}
                                className="w-full py-1.5 px-3 rounded-full bg-[#C7DDFE] disabled:opacity-45 text-[#0B1528] text-[10px] font-semibold flex items-center justify-center gap-1.5 cursor-pointer disabled:cursor-not-allowed"
                              >
                                <Upload className="w-3 h-3 shrink-0" aria-hidden="true" />
                                <span>Invia modifiche a Pi-hole</span>
                              </button>
                            </div>
                          )}
                        </div>

                        {/* Card 1A: Controllo Remoto Pi-hole da Tasca (Idea 02) */}
                        <div
                          data-testid="phone-pihole-remote-card"
                          className="rounded-[24px] bg-[#142646] p-4 space-y-2.5"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <h3 className="font-display text-[12.5px] font-semibold text-white break-words leading-snug">
                              Controllo Remoto Pi-hole
                            </h3>
                            <span
                              className={`px-2 py-0.5 rounded-full text-[9px] font-semibold shrink-0 ${
                                config.piHoleRemote.blockingEnabled
                                  ? 'bg-[#0E3335] text-[#6EE7B7]'
                                  : 'bg-[#3A1B2E] text-[#FDA4AF]'
                              }`}
                            >
                              {config.piHoleRemote.blockingEnabled ? 'Online' : 'In pausa'}
                            </span>
                          </div>
                          <div className="grid grid-cols-3 gap-1.5 text-center">
                            <div className="rounded-[12px] bg-[#0E1B33] py-1.5 px-1">
                              <p className="font-mono text-[10.5px] font-bold text-white">
                                {(config.piHoleRemote.queriesToday / 1000).toFixed(1)}k
                              </p>
                              <p className="text-[8.5px] text-[#A3BBE0]">Query</p>
                            </div>
                            <div className="rounded-[12px] bg-[#0E1B33] py-1.5 px-1">
                              <p className="font-mono text-[10.5px] font-bold text-[#93C5FD]">
                                {config.piHoleRemote.blockedPercent.toFixed(1)}%
                              </p>
                              <p className="text-[8.5px] text-[#A3BBE0]">Blocco</p>
                            </div>
                            <div className="rounded-[12px] bg-[#0E1B33] py-1.5 px-1">
                              <p className="font-mono text-[10.5px] font-bold text-white">
                                {config.piHoleRemote.activeClients}
                              </p>
                              <p className="text-[8.5px] text-[#A3BBE0]">Client</p>
                            </div>
                          </div>
                          <div className="grid grid-cols-2 gap-1.5">
                            {config.piHoleRemote.blockingEnabled ? (
                              <button
                                type="button"
                                onClick={() => onPausePiHoleRemote(15)}
                                className="py-1.5 px-2 rounded-full bg-[#FB7185] text-[#0B1528] text-[9.5px] font-bold cursor-pointer"
                              >
                                Pausa 15m
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={onResumePiHoleRemote}
                                className="py-1.5 px-2 rounded-full bg-[#34D399] text-[#0B1528] text-[9.5px] font-bold cursor-pointer"
                              >
                                Riprendi DNS
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => onPiHoleRemoteMaintenance('gravity')}
                              className="py-1.5 px-2 rounded-full bg-[#1E3764] text-[#C7DDFE] text-[9.5px] font-semibold cursor-pointer"
                            >
                              Gravity
                            </button>
                          </div>
                        </div>

                        {/* Card 1B: Automazione Wi-Fi di Casa (Idea 03 — Multi-Select Salvate) */}
                        <div className="rounded-[24px] bg-[#142646] p-4 space-y-2.5">
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-1.5 min-w-0">
                              <Home
                                className="w-3.5 h-3.5 text-[#93C5FD] shrink-0"
                                aria-hidden="true"
                              />
                              <h3 className="font-display text-[12.5px] font-semibold text-white break-words leading-snug">
                                Wi-Fi di Casa (Pi-hole)
                              </h3>
                            </div>
                            <button
                              type="button"
                              role="switch"
                              aria-checked={config.wifiAutomation.autoPauseOnHomeWifi}
                              aria-label="Pausa automatica su Wi-Fi di casa"
                              onClick={() =>
                                onUpdateWifiAutomation({
                                  autoPauseOnHomeWifi: !config.wifiAutomation.autoPauseOnHomeWifi
                                })
                              }
                              className={`px-2 py-0.5 rounded-full text-[9.5px] font-semibold shrink-0 cursor-pointer ${
                                config.wifiAutomation.autoPauseOnHomeWifi
                                  ? 'bg-[#C7DDFE] text-[#0B1528]'
                                  : 'bg-[#1E3764] text-[#A3BBE0]'
                              }`}
                            >
                              {config.wifiAutomation.autoPauseOnHomeWifi ? 'ON' : 'OFF'}
                            </button>
                          </div>

                          <button
                            type="button"
                            data-testid="phone-wifi-picker-toggle"
                            onClick={() => setPhoneWifiPickerOpen((prev) => !prev)}
                            className="w-full py-2 px-3 rounded-full bg-[#1E3764] hover:bg-[#254378] text-[#C7DDFE] text-[10px] font-semibold flex items-center justify-between gap-1.5 cursor-pointer"
                          >
                            <span className="break-words leading-snug">
                              Reti Wi-Fi salvate ({config.wifiAutomation.trustedSsids.length})
                            </span>
                            <span className="text-[9.5px] text-[#93C5FD] shrink-0">
                              {phoneWifiPickerOpen ? 'Chiudi' : 'Seleziona'}
                            </span>
                          </button>

                          {phoneWifiPickerOpen && (
                            <div className="space-y-1.5 pt-1" data-testid="phone-wifi-picker-list">
                              {SAVED_WIFI_NETWORKS.map((net) => {
                                const selected = config.wifiAutomation.trustedSsids.includes(
                                  net.ssid
                                );
                                return (
                                  <button
                                    key={net.ssid}
                                    type="button"
                                    role="checkbox"
                                    aria-checked={selected}
                                    onClick={() => {
                                      const cur = config.wifiAutomation.trustedSsids;
                                      const next = selected
                                        ? cur.filter((s) => s !== net.ssid)
                                        : [...cur, net.ssid];
                                      onUpdateWifiAutomation({ trustedSsids: next });
                                    }}
                                    className={`w-full rounded-[12px] px-2.5 py-1.5 flex items-center justify-between gap-2 text-left cursor-pointer ${
                                      selected ? 'bg-[#234378] ring-1 ring-[#3B82F6]' : 'bg-[#0E1B33]'
                                    }`}
                                  >
                                    <span className="text-[10px] font-mono text-white break-all leading-snug">
                                      {net.ssid}
                                    </span>
                                    <span
                                      aria-hidden="true"
                                      className={`w-3.5 h-3.5 rounded-[4px] flex items-center justify-center shrink-0 ${
                                        selected
                                          ? 'bg-[#C7DDFE] text-[#0B1528]'
                                          : 'border border-[#4F6D9E]'
                                      }`}
                                    >
                                      {selected && <Check className="w-2.5 h-2.5" />}
                                    </span>
                                  </button>
                                );
                              })}
                            </div>
                          )}
                        </div>

                        {/* Card 1.5: Anti-Bypass DNS/DoH & SDK Pubblicitari Mobile (1-tap toggles) */}
                        <div
                          data-testid="phone-anti-bypass-card"
                          className="rounded-[24px] bg-[#142646] p-4 space-y-2.5"
                        >
                          <div className="flex items-center gap-1.5 min-w-0">
                            <Shield
                              className="w-3.5 h-3.5 text-[#93C5FD] shrink-0"
                              aria-hidden="true"
                            />
                            <h3 className="font-display text-[12.5px] font-semibold text-white break-words leading-snug">
                              Anti-Bypass DNS &amp; SDK Mobile
                            </h3>
                          </div>

                          <div className="rounded-[14px] bg-[#0E1B33] px-3 py-2 flex items-center justify-between gap-2">
                            <div className="min-w-0">
                              <p className="text-[10.5px] font-semibold text-white break-words leading-snug">
                                Blocca bypass DNS/DoH app
                              </p>
                              <p className="text-[9px] text-[#A3BBE0] break-words leading-snug">
                                Intercetta 8.8.8.8 / 1.1.1.1 e blocca DoH
                              </p>
                            </div>
                            <button
                              type="button"
                              role="switch"
                              data-testid="phone-switch-dns-bypass"
                              aria-checked={config.proDnsEngine.blockAppDnsBypass}
                              aria-label="Blocca bypass DNS e DoH delle app"
                              onClick={() =>
                                onUpdateProDns?.({
                                  blockAppDnsBypass: !config.proDnsEngine.blockAppDnsBypass
                                })
                              }
                              className={`px-2 py-0.5 rounded-full text-[9.5px] font-semibold shrink-0 cursor-pointer ${
                                config.proDnsEngine.blockAppDnsBypass
                                  ? 'bg-[#C7DDFE] text-[#0B1528]'
                                  : 'bg-[#1E3764] text-[#A3BBE0]'
                              }`}
                            >
                              {config.proDnsEngine.blockAppDnsBypass ? 'ON' : 'OFF'}
                            </button>
                          </div>

                          <div className="rounded-[14px] bg-[#0E1B33] px-3 py-2 flex items-center justify-between gap-2">
                            <div className="min-w-0">
                              <p className="text-[10.5px] font-semibold text-white break-words leading-snug">
                                Scudo SDK Pubblicitari Mobile
                              </p>
                              <p className="text-[9px] text-[#A3BBE0] break-words leading-snug">
                                AdMob, AppLovin, Unity, InMobi, Vungle
                              </p>
                            </div>
                            <button
                              type="button"
                              role="switch"
                              data-testid="phone-switch-mobile-sdks"
                              aria-checked={config.proDnsEngine.blockMobileAdSdks}
                              aria-label="Scudo SDK pubblicitari mobile"
                              onClick={() =>
                                onUpdateProDns?.({
                                  blockMobileAdSdks: !config.proDnsEngine.blockMobileAdSdks
                                })
                              }
                              className={`px-2 py-0.5 rounded-full text-[9.5px] font-semibold shrink-0 cursor-pointer ${
                                config.proDnsEngine.blockMobileAdSdks
                                  ? 'bg-[#C7DDFE] text-[#0B1528]'
                                  : 'bg-[#1E3764] text-[#A3BBE0]'
                              }`}
                            >
                              {config.proDnsEngine.blockMobileAdSdks ? 'ON' : 'OFF'}
                            </button>
                          </div>
                        </div>

                        {/* Card 2: Backup Completo & Importazione (Idea 05) */}
                        <div className="rounded-[24px] bg-[#142646] p-4 space-y-2">
                          <h3 className="font-display text-[13px] font-semibold text-white">
                            Backup &amp; Sicurezza DNS
                          </h3>
                          <button
                            type="button"
                            onClick={onExportFullBackup}
                            className="w-full py-2 px-3 rounded-full bg-[#3B82F6] hover:bg-[#2563EB] text-white text-[10.5px] font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
                          >
                            <Download className="w-3 h-3 shrink-0" aria-hidden="true" />
                            <span>Esporta backup (.json)</span>
                          </button>
                          <button
                            type="button"
                            data-testid="phone-open-import-btn"
                            onClick={() => onOpenSettingsTab('import')}
                            className="w-full py-2 px-3 rounded-full bg-[#C7DDFE] hover:bg-[#B2D1FD] text-[#0B1528] text-[10.5px] font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
                          >
                            <Upload className="w-3 h-3 shrink-0" aria-hidden="true" />
                            <span>Ripristina / Audit DNS</span>
                          </button>
                        </div>

                        {/* Card 2.5: DoQ Benchmark, Pulizia Link & Anti-CNAME (Ideas 02 & 04) */}
                        <div
                          data-testid="phone-doq-link-card"
                          className="rounded-[24px] bg-[#142646] p-4 space-y-2"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <h3 className="font-display text-[13px] font-semibold text-white">
                              DoQ &amp; Pulizia Link
                            </h3>
                            <span className="px-2 py-0.5 rounded-full bg-[#0E3335] text-[#6EE7B7] font-mono text-[9px] font-bold uppercase">
                              {config.upstreamBenchmark.protocol}
                            </span>
                          </div>
                          <p className="text-[10px] text-[#A3BBE0]">
                            Failover: {config.upstreamBenchmark.failoverEnabled ? config.upstreamBenchmark.failoverUpstream : 'OFF'} · Anti-CNAME:{' '}
                            {config.linkCleaner.cnameCloakingShield ? 'ON' : 'OFF'} · {config.linkCleaner.cleanedCount} URL puliti
                          </p>
                          <button
                            type="button"
                            onClick={() => onOpenSettingsTab('dns_privacy')}
                            className="w-full py-2 px-3 rounded-full bg-[#C7DDFE] hover:bg-[#B2D1FD] text-[#0B1528] text-[10.5px] font-semibold cursor-pointer"
                          >
                            Apri Benchmark &amp; Pulizia Link
                          </button>
                        </div>

                        {/* Card 2.6: Coesistenza VPN, Anti-Cookie & ColorOS 16 */}
                        <div
                          data-testid="phone-power-shield-card"
                          className="rounded-[24px] bg-[#142646] p-4 space-y-2"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <h3 className="font-display text-[12.5px] font-semibold text-white">
                              VPN, Cookie &amp; ColorOS 16
                            </h3>
                            <span className="px-2 py-0.5 rounded-full bg-[#0E3335] text-[#6EE7B7] font-mono text-[9px] font-bold shrink-0">
                              {colorOsBlockedCount.blocked}/{colorOsBlockedCount.total}
                            </span>
                          </div>
                          <p className="text-[9.5px] text-[#A3BBE0] leading-relaxed">
                            {vpnCoexistStatus.externalVpnActive
                              ? `${vpnCoexistStatus.activeVpnLabel} · Fallback`
                              : 'WireGuard/Tailscale pronto'}{' '}
                            · Anti-Cookie {config.cosmeticFilter.enabled ? 'ON' : 'OFF'} ·{' '}
                            {colorOsBlockedCount.blocked}/{colorOsBlockedCount.total} ColorOS
                          </p>
                          <button
                            type="button"
                            onClick={() => onOpenSettingsTab('coloros')}
                            className="w-full py-2 px-3 rounded-full bg-[#3B82F6] hover:bg-[#2563EB] text-white text-[10.5px] font-semibold cursor-pointer"
                          >
                            Configura Coesistenza &amp; ColorOS
                          </button>
                        </div>

                        {/* Card 3: DNS Upstream (DoH) — Full-width vertical list (never clipped) */}
                        <div
                          data-testid="phone-dns-upstream-card"
                          className="rounded-[24px] bg-[#142646] p-4 space-y-2"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-display text-[13px] font-semibold text-white">
                              DNS Upstream ({config.upstreamBenchmark.protocol.toUpperCase()})
                            </span>
                            <button
                              type="button"
                              onClick={() => onOpenSettingsTab('coloros')}
                              className="text-[9.5px] text-[#93C5FD] font-semibold cursor-pointer"
                            >
                              ColorOS
                            </button>
                          </div>
                          <div className="space-y-1.5">
                            {UPSTREAM_DNS_PROVIDERS.map((dns) => {
                              const active = config.upstreamDns === dns.id;
                              return (
                                <button
                                  key={dns.id}
                                  type="button"
                                  onClick={() => onChangeUpstreamDns(dns.id)}
                                  className={`w-full rounded-[14px] px-3 py-2 flex items-center justify-between gap-2 text-left cursor-pointer transition-colors ${
                                    active
                                      ? 'bg-[#234378] ring-1 ring-[#3B82F6]'
                                      : 'bg-[#1E3764] hover:bg-[#254378]'
                                  }`}
                                >
                                  <div className="min-w-0">
                                    <p className="text-[10.5px] font-semibold text-white">
                                      {dns.name}
                                    </p>
                                    <p className="text-[9px] font-mono text-[#A3BBE0] break-all leading-snug">
                                      {dns.ipv4}
                                    </p>
                                  </div>
                                  {active && (
                                    <span className="px-2 py-0.5 rounded-full bg-[#C7DDFE] text-[#0B1528] text-[8.5px] font-bold shrink-0">
                                      Attivo
                                    </span>
                                  )}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      </>
                    )}
                  </>
                )}
              </div>

              {/* Android 16 Predictive Back Snackbar */}
              {backSnackbar && (
                <div
                  role="status"
                  aria-live="polite"
                  data-testid="phone-back-snackbar"
                  className="mx-3 mb-1.5 px-3 py-1.5 rounded-[12px] bg-[#1E3764] border border-[#3B82F6]/40 text-[10px] font-medium text-[#F1F5F9] text-center shadow-md shrink-0"
                >
                  {backSnackbar}
                </div>
              )}

              {/* Stile 03 Floating Pill 4-Tab Bottom Navigation Bar (Home · Attività · AI · Impostazioni) */}
              <div className="px-3 pt-1.5 pb-1 bg-[#0B1528] shrink-0">
                <div className="p-1 rounded-full bg-[#142646]/95 border border-[#243B67]/60 grid grid-cols-4 gap-0.5 shadow-lg">
                  {(
                    [
                      { id: 'shield', label: 'Home' },
                      { id: 'log', label: 'Attività' },
                      { id: 'lists', label: 'AI' },
                      { id: 'settings', label: 'Impost.' }
                    ] as const
                  ).map((item) => {
                    const active = activeTab === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        data-testid={`phone-tab-${item.id}`}
                        onClick={() => {
                          navigatePhoneTab(item.id);
                          if (item.id === 'shield' || item.id === 'log') onOpenSection('overview');
                          else if (item.id === 'lists') {
                            onOpenSection(aiOrListsMode === 'lists' ? 'lists' : 'ai');
                          } else onOpenSettingsTab('pihole');
                        }}
                        className={`py-1.5 px-1 rounded-full text-[9.5px] font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                          active
                            ? 'bg-[#C7DDFE] text-[#0B1528]'
                            : 'text-[#8EA9D4] hover:text-white'
                        }`}
                      >
                        {item.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Android 16 Gesture Bar with Interactive Predictive Back Control */}
              <div className="h-5 px-4 bg-[#0B1528] flex items-center justify-between shrink-0">
                <button
                  type="button"
                  data-testid="phone-back-gesture-btn"
                  aria-label="Simula swipe indietro Android"
                  onClick={handlePhoneSystemBack}
                  className="inline-flex items-center gap-1 text-[9px] font-medium text-[#8EA9D4] hover:text-white transition-colors cursor-pointer"
                >
                  <ArrowLeft className="w-3 h-3" aria-hidden="true" />
                  <span>Indietro</span>
                </button>
                <span className="w-20 h-1 rounded-full bg-[#93C5FD]/35" aria-hidden="true" />
                <span className="text-[8.5px] font-mono text-[#64748B] w-11 text-right">
                  {tabHistory.length > 0 ? `${tabHistory.length}↑` : 'Home'}
                </span>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
