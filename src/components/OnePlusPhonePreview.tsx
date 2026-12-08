import React, { useEffect, useMemo, useState } from 'react';
import {
  BatteryCharging,
  Check,
  CheckCircle2,
  Download,
  FileText,
  Home,
  KeyRound,
  ListFilter,
  Plus,
  RefreshCw,
  Search,
  Server,
  Settings,
  Shield,
  Smartphone,
  Trash2,
  Upload,
  Wifi
} from 'lucide-react';
import { SAVED_WIFI_NETWORKS, UPSTREAM_DNS_PROVIDERS } from '../engine/defaults';
import {
  getActiveRuleCount,
  isValidDomainPattern,
  isValidIpv4,
  normalizeDomain
} from '../engine/filterEngine';
import { computeProtectionStats, evaluateWifiAutomationState } from '../engine/statsEngine';
import type {
  AdAwayConfig,
  EngineMode,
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
  onQuickAddRule: (list: 'blacklist' | 'whitelist', domain: string) => void;
  onClearLogs: () => void;
  onOpenSettingsTab: (tab: SettingsSubTab) => void;
  onOpenSection: (section: 'overview' | 'lists' | 'apps') => void;
  onUpdateWifiAutomation: (patch: Partial<WifiAutomationSettings>) => void;
  onChangeUpstreamDns: (id: UpstreamDnsId) => void;
  onAddRedirection: (host: string, ip: string) => void;
  onDeleteRedirection: (id: string) => void;
  onExportFullBackup: () => void;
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
  onQuickAddRule,
  onClearLogs,
  onOpenSettingsTab,
  onOpenSection,
  onUpdateWifiAutomation,
  onChangeUpstreamDns,
  onAddRedirection,
  onDeleteRedirection,
  onExportFullBackup
}) => {
  const [activeTab, setActiveTab] = useState<PhoneTab>('shield');
  const [settingsSub, setSettingsSub] = useState<'system' | 'apps'>('system');
  const [logSubTab, setLogSubTab] = useState<'live' | 'stats'>('live');
  const [listsSubTab, setListsSubTab] = useState<'sources' | 'lan'>('sources');
  const [phoneWifiPickerOpen, setPhoneWifiPickerOpen] = useState(false);
  const [updatingLists, setUpdatingLists] = useState(false);

  // Quick LAN DNS Redirect form on phone (Idea 05)
  const [lanHostInput, setLanHostInput] = useState('');
  const [lanIpInput, setLanIpInput] = useState('192.168.1.');

  // Interactive multi-duration pause timer state (Layout 01)
  const [pauseMinutes, setPauseMinutes] = useState<number>(0);
  const [pauseRemainingSec, setPauseRemainingSec] = useState<number>(0);
  const [showCustomPause, setShowCustomPause] = useState<boolean>(false);
  const [customMinutesInput, setCustomMinutesInput] = useState<string>('45');

  // Dedicated Registro DNS tab state (Layout 01)
  const [logSearch, setLogSearch] = useState<string>('');
  const [logFilter, setLogFilter] = useState<'all' | 'blocked' | 'allowed'>('all');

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
      if (q && !entry.domain.toLowerCase().includes(q)) return false;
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
  const phoneStats = useMemo(() => computeProtectionStats(logs, 'today'), [logs]);
  const maxPhoneBucket = useMemo(
    () => Math.max(1, ...phoneStats.buckets.map((b) => b.allowed + b.blocked)),
    [phoneStats]
  );

  const handlePhoneUpdateLists = () => {
    setUpdatingLists(true);
    onSyncSources();
    window.setTimeout(() => setUpdatingLists(false), 450);
  };

  const handlePhoneAddLan = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanHost = normalizeDomain(lanHostInput);
    const cleanIp = lanIpInput.trim();
    if (!isValidDomainPattern(cleanHost) || !isValidIpv4(cleanIp)) return;
    onAddRedirection(cleanHost, cleanIp);
    setLanHostInput('');
    setLanIpInput('192.168.1.');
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
          <span className="font-semibold text-[#0F1C2E] dark:text-[#F1F5F9] truncate">
            OnePlus 15 · ColorOS 16
          </span>
          <span className="font-mono text-[10px] text-[#52698A] dark:text-[#8EB0DF] shrink-0">
            Layout 01 · API 36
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
              <div className="px-3 pb-1.5 text-[10px] font-mono text-[#A3BBE0] text-center truncate">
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
          ) : (
            <>
              {/* Material 3 Expressive Top App Bar */}
              <div className="px-4 pt-1.5 pb-2.5 flex items-center justify-between shrink-0">
                <span className="font-display text-[17px] font-semibold tracking-tight text-white">
                  NextShield
                </span>

                <button
                  type="button"
                  role="switch"
                  aria-checked={config.protectionEnabled}
                  aria-label="Attiva o disattiva protezione su smartphone"
                  onClick={onToggleProtection}
                  className={`relative w-12 h-7 rounded-full p-1 transition-colors cursor-pointer ${
                    config.protectionEnabled ? 'bg-[#3B82F6]' : 'bg-[#1E3764]'
                  }`}
                >
                  <span
                    className={`block w-5 h-5 rounded-full transition-transform ${
                      config.protectionEnabled
                        ? 'translate-x-5 bg-[#C7DDFE]'
                        : 'translate-x-0 bg-[#93B4E2]'
                    }`}
                  />
                </button>
              </div>

              {/* Scrollable Material 3 Screen Body */}
              <div className="flex-1 overflow-y-auto px-3.5 pb-3 space-y-2.5">
                {/* TAB 1: SCUDO (Layout 01 — Card Stato + 3 KPI + Pausa Multi-durata + Status) */}
                {activeTab === 'shield' && (
                  <>
                    <div className="rounded-[22px] bg-[#142646] p-3.5 space-y-3">
                      <h2 className="font-display text-[14.5px] font-semibold text-white">
                        {!config.protectionEnabled
                          ? 'Protezione Spenta'
                          : wifiState.isPausedByHomeWifi
                            ? 'In pausa su Casa (Pi-hole)'
                            : pauseRemainingSec > 0
                              ? 'Protezione in Pausa'
                              : 'Protezione DNS Attiva'}
                      </h2>

                      {wifiState.isPausedByHomeWifi && (
                        <div
                          data-testid="phone-home-wifi-banner"
                          className="rounded-[14px] bg-[#0E1B33] p-2.5 flex items-center justify-between gap-2"
                        >
                          <div className="flex items-center gap-1.5 min-w-0">
                            <Home className="w-3.5 h-3.5 text-[#C7DDFE] shrink-0" aria-hidden="true" />
                            <span className="text-[9.5px] text-[#A3BBE0] truncate">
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
                            <span className="text-[9.5px] text-[#93C5FD] truncate">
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

                      <div className="grid grid-cols-2 p-1 rounded-full bg-[#0E1B33]">
                        <button
                          type="button"
                          onClick={() => onChangeEngineMode('vpn')}
                          className={`py-1.5 px-2 text-[10px] font-semibold rounded-full truncate cursor-pointer ${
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
                          className={`py-1.5 px-2 text-[10px] font-semibold rounded-full truncate cursor-pointer ${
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

                    {/* Pausa protezione — Timer multi-durata (Layout 01) */}
                    <div className="rounded-[22px] bg-[#142646] p-3.5 space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="font-display text-[13px] font-semibold text-white">
                          Pausa protezione
                        </h3>
                        {pauseRemainingSec > 0 && (
                          <button
                            type="button"
                            onClick={() => {
                              setPauseMinutes(0);
                              setPauseRemainingSec(0);
                            }}
                            className="px-2 py-0.5 rounded-full bg-[#C7DDFE] text-[#0B1528] text-[9.5px] font-mono font-bold cursor-pointer"
                          >
                            Riprendi {formatCountdown(pauseRemainingSec)}
                          </button>
                        )}
                      </div>

                      <div className="grid grid-cols-5 gap-1">
                        {pausePresets.map((preset) => {
                          const active = pauseRemainingSec > 0 && pauseMinutes === preset.mins;
                          return (
                            <button
                              key={preset.mins}
                              type="button"
                              onClick={() => startPause(preset.mins)}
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
                            onClick={() => startPause(Number(customMinutesInput) || 15)}
                            className="ml-auto px-2.5 py-1 rounded-full bg-[#C7DDFE] text-[#0B1528] text-[10px] font-semibold cursor-pointer"
                          >
                            Avvia
                          </button>
                        </div>
                      )}

                      {pauseRemainingSec > 0 && (
                        <div className="space-y-1">
                          <div className="h-1.5 rounded-full bg-[#0E1B33] overflow-hidden">
                            <div
                              className="h-full bg-[#3B82F6] transition-all"
                              style={{
                                width: `${Math.min(
                                  100,
                                  Math.round((pauseRemainingSec / Math.max(1, pauseMinutes * 60)) * 100)
                                )}%`
                              }}
                            />
                          </div>
                          <p className="text-[9.5px] text-[#A3BBE0]">
                            Ripresa automatica tra {formatCountdown(pauseRemainingSec)}
                          </p>
                        </div>
                      )}
                    </div>

                    {/* Compact Pi-hole / Auto-Update strip + Split Tunnel */}
                    <div className="rounded-[16px] bg-[#142646] px-3 py-2 text-[9.5px] text-[#A3BBE0] truncate">
                      Pi-hole {config.piHoleSync.enabled ? 'sincronizzato' : 'manuale'} · Auto-update
                      liste attivo
                    </div>

                    <div className="rounded-[22px] bg-[#142646] p-3 space-y-2">
                      <button
                        type="button"
                        onClick={() => {
                          setSettingsSub('apps');
                          setActiveTab('settings');
                          onOpenSection('apps');
                        }}
                        className="w-full rounded-[14px] bg-[#1E3764] hover:bg-[#254378] px-3 py-2 flex items-center justify-between gap-2 text-left cursor-pointer"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <Smartphone
                            className="w-3.5 h-3.5 text-[#93C5FD] shrink-0"
                            aria-hidden="true"
                          />
                          <span className="text-[10.5px] font-medium text-white truncate">
                            {bypassedCount} app escluse
                          </span>
                        </div>
                        <span className="text-[9.5px] text-[#C7DDFE] font-medium shrink-0">
                          Gestisci
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setSettingsSub('system');
                          setActiveTab('settings');
                          onOpenSettingsTab('coloros');
                        }}
                        className="w-full rounded-[14px] bg-[#1E3764] hover:bg-[#254378] px-3 py-2 flex items-center justify-between gap-2 text-left cursor-pointer"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <BatteryCharging
                            className="w-3.5 h-3.5 text-[#93C5FD] shrink-0"
                            aria-hidden="true"
                          />
                          <span className="text-[10.5px] font-medium text-white truncate">
                            {config.colorOs.alwaysOnWatchdog
                              ? 'Watchdog batteria attivo'
                              : 'Watchdog disattivato'}
                          </span>
                        </div>
                        <CheckCircle2
                          className="w-3.5 h-3.5 text-[#93C5FD] shrink-0"
                          aria-hidden="true"
                        />
                      </button>
                    </div>
                  </>
                )}

                {/* TAB 2: REGISTRO DNS & STATISTICHE (Idea 01) */}
                {activeTab === 'log' && (
                  <>
                    <div className="flex items-center justify-between gap-2 px-0.5">
                      <h2 className="font-display text-[14px] font-semibold text-white">
                        {logSubTab === 'live' ? 'Registro DNS' : 'Statistiche'}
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
                                <span className="text-[9.5px] font-mono text-white truncate">
                                  {tracker.domain}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => onQuickAddRule('whitelist', tracker.domain)}
                                  className="px-1.5 py-0.5 rounded-full bg-[#C7DDFE] text-[#0B1528] text-[8.5px] font-semibold shrink-0 cursor-pointer"
                                >
                                  Consenti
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
                      </div>
                    ) : (
                      <>
                        <div className="relative">
                          <Search
                            className="w-3.5 h-3.5 text-[#8EA9D4] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                            aria-hidden="true"
                          />
                          <input
                            type="text"
                            value={logSearch}
                            onChange={(e) => setLogSearch(e.target.value)}
                            placeholder="Cerca dominio..."
                            aria-label="Cerca dominio nel registro DNS"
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
                              return (
                                <div
                                  key={entry.id}
                                  className="rounded-[18px] bg-[#142646] px-3 py-2.5 flex items-center justify-between gap-2"
                                >
                                  <div className="min-w-0">
                                    <p className="text-[10.5px] font-medium text-white truncate">
                                      {entry.domain}
                                    </p>
                                    <p
                                      className={`text-[9.5px] font-mono ${
                                        isBlocked ? 'text-[#FDA4AF]' : 'text-[#6EE7B7]'
                                      }`}
                                    >
                                      {entry.timestamp} · {isBlocked ? 'Bloccato' : 'Consentito'}
                                    </p>
                                  </div>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      onQuickAddRule(
                                        isBlocked ? 'whitelist' : 'blacklist',
                                        entry.domain
                                      )
                                    }
                                    className={`px-2.5 py-1 rounded-full text-[9.5px] font-semibold shrink-0 cursor-pointer ${
                                      isBlocked
                                        ? 'bg-[#C7DDFE] text-[#0B1528]'
                                        : 'bg-[#FB7185] text-[#0B1528]'
                                    }`}
                                  >
                                    {isBlocked ? 'Consenti' : 'Blocca'}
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

                {/* TAB 3: LISTE & REDIRECT LAN (Idea 05) */}
                {activeTab === 'lists' && (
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
                        onClick={() => setListsSubTab('lan')}
                        className={`py-1 rounded-full text-[9.5px] font-semibold cursor-pointer ${
                          listsSubTab === 'lan'
                            ? 'bg-[#C7DDFE] text-[#0B1528]'
                            : 'text-[#A3BBE0] hover:text-white'
                        }`}
                      >
                        LAN &amp; Wildcard ({config.redirections.length})
                      </button>
                    </div>

                    {listsSubTab === 'lan' ? (
                      <>
                        <div className="rounded-[22px] bg-[#142646] p-3.5 space-y-2.5">
                          <h2 className="font-display text-[13px] font-semibold text-white">
                            Redirect DNS LAN
                          </h2>
                          <form onSubmit={handlePhoneAddLan} className="space-y-1.5">
                            <input
                              type="text"
                              value={lanHostInput}
                              onChange={(e) => setLanHostInput(e.target.value)}
                              placeholder="nas.casa"
                              aria-label="Dominio LAN locale"
                              className="w-full px-3 py-1.5 rounded-full bg-[#0E1B33] text-[10px] font-mono text-white placeholder-[#8EA9D4] focus:outline-none focus:ring-1 focus:ring-[#3B82F6]"
                            />
                            <div className="flex items-center gap-1.5">
                              <input
                                type="text"
                                value={lanIpInput}
                                onChange={(e) => setLanIpInput(e.target.value)}
                                placeholder="192.168.1.50"
                                aria-label="Indirizzo IP LAN"
                                className="flex-1 min-w-0 px-3 py-1.5 rounded-full bg-[#0E1B33] text-[10px] font-mono text-white placeholder-[#8EA9D4] focus:outline-none focus:ring-1 focus:ring-[#3B82F6]"
                              />
                              <button
                                type="submit"
                                aria-label="Aggiungi redirect LAN"
                                className="p-1.5 rounded-full bg-[#C7DDFE] text-[#0B1528] cursor-pointer shrink-0"
                              >
                                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                              </button>
                            </div>
                          </form>

                          <div className="space-y-1.5 pt-1">
                            {config.redirections.map((rd) => (
                              <div
                                key={rd.id}
                                className="rounded-[14px] bg-[#1E3764] px-2.5 py-2 flex items-center justify-between gap-2"
                              >
                                <div className="min-w-0">
                                  <p className="text-[10px] font-mono text-white truncate">
                                    {rd.host}
                                  </p>
                                  <p className="text-[9px] font-mono text-[#93C5FD]">→ {rd.ip}</p>
                                </div>
                                <button
                                  type="button"
                                  onClick={() => onDeleteRedirection(rd.id)}
                                  aria-label={`Rimuovi ${rd.host}`}
                                  className="p-1 text-[#A3BBE0] hover:text-[#FB7185] cursor-pointer shrink-0"
                                >
                                  <Trash2 className="w-3 h-3" aria-hidden="true" />
                                </button>
                              </div>
                            ))}
                          </div>
                        </div>

                        <div className="rounded-[22px] bg-[#142646] p-3.5 space-y-2">
                          <div className="flex items-center justify-between">
                            <span className="text-[11px] font-semibold text-white">
                              Regole Wildcard
                            </span>
                            <span className="text-[9.5px] font-mono text-[#93C5FD]">
                              {config.blacklist.filter((r) => r.host.startsWith('*.')).length} attive
                            </span>
                          </div>
                          {config.blacklist
                            .filter((r) => r.host.startsWith('*.'))
                            .slice(0, 4)
                            .map((rule) => (
                              <div
                                key={rule.id}
                                className="rounded-[14px] bg-[#1E3764] px-2.5 py-1.5 flex items-center justify-between gap-2"
                              >
                                <span className="text-[10px] font-mono text-[#FDA4AF] truncate">
                                  {rule.host}
                                </span>
                                <span className="text-[8.5px] font-mono text-[#A3BBE0]">BLOCK</span>
                              </div>
                            ))}
                        </div>
                      </>
                    ) : (
                      <>
                        <div className="rounded-[24px] bg-[#142646] p-4 space-y-3">
                          <div className="flex items-center justify-between gap-2">
                            <h2 className="font-display text-[13px] font-semibold text-white truncate">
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
                                <p className="text-[10.5px] font-medium text-white truncate">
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

                {/* TAB 4: IMPOSTAZIONI (Sistema & Pi-hole | App Split Tunnel) */}
                {activeTab === 'settings' && (
                  <>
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
                        App ({bypassedCount})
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
                              <p className="text-[10.5px] font-medium text-white truncate">
                                {app.appName}
                              </p>
                              <p className="text-[9.5px] font-mono text-[#A3BBE0] truncate">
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
                              <h2 className="font-display text-[13px] font-semibold text-white truncate">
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
                            <p className="font-mono text-white truncate">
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
                        </div>

                        {/* Card 1B: Automazione Wi-Fi di Casa (Idea 03 — Multi-Select Salvate) */}
                        <div className="rounded-[24px] bg-[#142646] p-4 space-y-2.5">
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-1.5 min-w-0">
                              <Home
                                className="w-3.5 h-3.5 text-[#93C5FD] shrink-0"
                                aria-hidden="true"
                              />
                              <h3 className="font-display text-[12.5px] font-semibold text-white truncate">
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
                            <span className="truncate">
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
                                    <span className="text-[10px] font-mono text-white truncate">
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

                        {/* Card 3: DNS Upstream (DoH) — Full-width vertical list (never clipped) */}
                        <div
                          data-testid="phone-dns-upstream-card"
                          className="rounded-[24px] bg-[#142646] p-4 space-y-2"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-display text-[13px] font-semibold text-white">
                              DNS Upstream (DoH)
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
                                    <p className="text-[9px] font-mono text-[#A3BBE0] truncate">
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

              {/* Material 3 Expressive 4-Tab Bottom Navigation Bar (Layout 01: Scudo · Registro · Liste · Impostazioni) */}
              <div className="px-2 pt-2 pb-2 bg-[#0E1B33] grid grid-cols-4 gap-0.5 shrink-0">
                {(
                  [
                    { id: 'shield', label: 'Scudo', icon: Shield },
                    { id: 'log', label: 'Registro', icon: FileText },
                    { id: 'lists', label: 'Liste', icon: ListFilter },
                    { id: 'settings', label: 'Impostazioni', icon: Settings }
                  ] as const
                ).map((item) => {
                  const Icon = item.icon;
                  const active = activeTab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      data-testid={`phone-tab-${item.id}`}
                      onClick={() => {
                        setActiveTab(item.id);
                        if (item.id === 'shield' || item.id === 'log') onOpenSection('overview');
                        else if (item.id === 'lists') onOpenSection('lists');
                        else onOpenSettingsTab('pihole');
                      }}
                      className="flex flex-col items-center gap-0.5 py-0.5 cursor-pointer"
                    >
                      <span
                        className={`w-11 h-6 rounded-full inline-flex items-center justify-center transition-colors ${
                          active ? 'bg-[#C7DDFE] text-[#0B1528]' : 'text-[#8EA9D4]'
                        }`}
                      >
                        <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                      </span>
                      <span
                        className={`text-[9px] leading-tight whitespace-nowrap ${
                          active ? 'text-white font-semibold' : 'text-[#8EA9D4]'
                        }`}
                      >
                        {item.label}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Gesture Bar */}
              <div className="h-2.5 bg-[#0E1B33] flex items-center justify-center shrink-0">
                <span className="w-20 h-1 rounded-full bg-[#93C5FD]/30" aria-hidden="true" />
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
