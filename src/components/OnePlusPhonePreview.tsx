import React, { useEffect, useMemo, useState } from 'react';
import {
  BatteryCharging,
  CheckCircle2,
  FileText,
  KeyRound,
  ListFilter,
  RefreshCw,
  Search,
  Server,
  Settings,
  Shield,
  Smartphone,
  Upload,
  Wifi
} from 'lucide-react';
import { UPSTREAM_DNS_PROVIDERS } from '../engine/defaults';
import { getActiveRuleCount } from '../engine/filterEngine';
import type { AdAwayConfig, EngineMode, TrafficLogEntry } from '../engine/types';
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
  onOpenSection
}) => {
  const [activeTab, setActiveTab] = useState<PhoneTab>('shield');
  const [settingsSub, setSettingsSub] = useState<'system' | 'apps'>('system');
  const [updatingLists, setUpdatingLists] = useState(false);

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

  const provider =
    UPSTREAM_DNS_PROVIDERS.find((p) => p.id === config.upstreamDns) ?? UPSTREAM_DNS_PROVIDERS[0];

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
              {config.protectionEnabled && config.engineMode === 'vpn' && (
                <KeyRound
                  className="w-3 h-3 text-[#93C5FD]"
                  aria-label="Icona VPN di sistema attiva"
                />
              )}
              <Wifi className="w-3 h-3 text-[#DCE8FA]" aria-hidden="true" />
              <span>5G</span>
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
                          : pauseRemainingSec > 0
                            ? 'Protezione in Pausa'
                            : 'Protezione DNS Attiva'}
                      </h2>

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

                {/* TAB 2: REGISTRO DNS LIVE (Dedicated Tab — Layout 01) */}
                {activeTab === 'log' && (
                  <>
                    <div className="flex items-center justify-between gap-2 px-0.5">
                      <h2 className="font-display text-[14px] font-semibold text-white">
                        Registro DNS
                      </h2>
                      {logs.length > 0 && (
                        <button
                          type="button"
                          onClick={onClearLogs}
                          className="text-[10px] text-[#A3BBE0] hover:text-white cursor-pointer"
                        >
                          Svuota
                        </button>
                      )}
                    </div>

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

                {/* TAB 3: LISTE */}
                {activeTab === 'lists' && (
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
                        Ultimo sync: <span className="font-mono text-[#DCEAFE]">{latestUpdateStamp}</span>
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

                        {/* Card 2: Centro Importazione */}
                        <div className="rounded-[24px] bg-[#142646] p-4 space-y-2.5">
                          <h3 className="font-display text-[13px] font-semibold text-white">
                            Centro Importazione
                          </h3>
                          <button
                            type="button"
                            data-testid="phone-open-import-btn"
                            onClick={() => onOpenSettingsTab('import')}
                            className="w-full py-2 px-3 rounded-full bg-[#C7DDFE] hover:bg-[#B2D1FD] text-[#0B1528] text-[10.5px] font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
                          >
                            <Upload className="w-3 h-3 shrink-0" aria-hidden="true" />
                            <span>Importa AdAway / Pi-hole</span>
                          </button>
                        </div>

                        {/* Card 3: ColorOS 16 & DNS */}
                        <button
                          type="button"
                          onClick={() => onOpenSettingsTab('coloros')}
                          className="w-full rounded-[24px] bg-[#142646] hover:bg-[#192F57] p-4 space-y-2 text-left cursor-pointer"
                        >
                          <div className="flex items-center justify-between">
                            <span className="font-display text-[13px] font-semibold text-white">
                              ColorOS 16 &amp; DNS DoH
                            </span>
                            <span className="text-[10px] text-[#93C5FD] font-semibold">
                              Configura
                            </span>
                          </div>
                          <div className="rounded-[14px] bg-[#1E3764] px-3 py-2 text-[10px] flex justify-between gap-2">
                            <span className="text-[#A3BBE0]">Upstream</span>
                            <span className="font-mono text-white truncate">{provider.name}</span>
                          </div>
                        </button>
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
