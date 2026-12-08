import React, { useMemo, useState } from 'react';
import {
  Activity,
  Ban,
  BatteryCharging,
  CheckCircle2,
  CornerUpRight,
  Play,
  Plus,
  Search,
  Smartphone,
  Trash2,
  Waypoints,
  Wifi
} from 'lucide-react';
import { UPSTREAM_DNS_PROVIDERS } from '../engine/defaults';
import {
  evaluateDomain,
  getActiveRuleCount,
  isValidDomainPattern,
  normalizeDomain
} from '../engine/filterEngine';
import { computeProtectionStats, evaluateWifiAutomationState } from '../engine/statsEngine';
import type {
  AdAwayConfig,
  EngineMode,
  FilterEvaluation,
  FilterVerdict,
  SimulatedNetworkType,
  StatsRange,
  TrafficLogEntry,
  WifiAutomationSettings
} from '../engine/types';

interface OverviewViewProps {
  config: AdAwayConfig;
  logs: TrafficLogEntry[];
  onToggleProtection: () => void;
  onChangeEngineMode: (mode: EngineMode) => void;
  onUpdateWifiAutomation: (patch: Partial<WifiAutomationSettings>) => void;
  onSimulatePacket: () => void;
  onClearLogs: () => void;
  onQuickAddRule: (list: 'blacklist' | 'whitelist', domain: string) => void;
  onNavigateSection: (section: 'lists' | 'apps' | 'settings-pihole' | 'settings-import' | 'settings-coloros') => void;
}

const EXAMPLE_TEST_DOMAINS = [
  'ads.doubleclick.net',
  'adx.ads.oppomobile.com',
  'ota.oneplus.com',
  'local.nas.home'
];

export const OverviewView: React.FC<OverviewViewProps> = ({
  config,
  logs,
  onToggleProtection,
  onChangeEngineMode,
  onUpdateWifiAutomation,
  onSimulatePacket,
  onClearLogs,
  onQuickAddRule,
  onNavigateSection
}) => {
  const [testInput, setTestInput] = useState('');
  const [testError, setTestError] = useState<string | null>(null);
  const [testResult, setTestResult] = useState<FilterEvaluation | null>(null);
  const [logSearch, setLogSearch] = useState('');
  const [verdictFilter, setVerdictFilter] = useState<'all' | FilterVerdict>('all');
  const [statsRange, setStatsRange] = useState<StatsRange>('today');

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

  const stats = useMemo(() => computeProtectionStats(logs, statsRange), [logs, statsRange]);
  const wifiState = useMemo(() => evaluateWifiAutomationState(config), [config]);
  const maxBucketTotal = useMemo(
    () => Math.max(1, ...stats.buckets.map((b) => b.allowed + b.blocked)),
    [stats.buckets]
  );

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
      {/* Material 3 Expressive Tonal Hero Card — Protezione DNS (Clean Home) */}
      <section
        aria-label="Stato protezione senza root"
        className="rounded-[26px] bg-white dark:bg-[#142646] p-6 space-y-6"
      >
        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
          <div className="space-y-1.5 max-w-2xl">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#52698A] dark:text-[#A3BBE0]">
              <span>AdAway Next v7.1</span>
              <span aria-hidden="true">·</span>
              <span>Android 16 (API 36)</span>
              <span aria-hidden="true">·</span>
              <span>OnePlus 15 · ColorOS 16</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-[#0F1C2E] dark:text-[#F1F5F9]">
              {!config.protectionEnabled
                ? 'Protezione DNS Spenta'
                : wifiState.isPausedByHomeWifi
                  ? `In pausa su ${wifiState.networkLabel} (Pi-hole)`
                  : 'Protezione DNS Attiva'}
            </h1>
            <p className="text-sm text-[#4A6285] dark:text-[#A3BBE0] leading-relaxed">
              {wifiState.isPausedByHomeWifi
                ? wifiState.statusDetail
                : config.engineMode === 'vpn'
                  ? `Intercettazione Dual-Stack IPv4/IPv6 tramite VpnService (API 36), cache LRU locale e upstream ${provider.name}.`
                  : `Proxy locale HTTP/HTTPS CONNECT su 127.0.0.1:${config.colorOs.proxyPort} compatibile con VPN esterne su OnePlus 15.`}
            </p>
          </div>

          {/* Material 3 Expressive Master Switch */}
          <div className="flex items-center gap-3 shrink-0 self-start">
            <span className="text-xs font-semibold text-[#334B6E] dark:text-[#C7DDFE]">
              {config.protectionEnabled ? 'Attiva' : 'In pausa'}
            </span>
            <button
              type="button"
              role="switch"
              aria-checked={config.protectionEnabled}
              aria-label={config.protectionEnabled ? 'Sospendi protezione DNS' : 'Attiva protezione DNS'}
              onClick={onToggleProtection}
              className={`relative w-14 h-8 rounded-full p-1 transition-colors cursor-pointer ${
                config.protectionEnabled
                  ? 'bg-[#3B82F6]'
                  : 'bg-[#CBD8EC] dark:bg-[#1E3764]'
              }`}
            >
              <span
                className={`block w-6 h-6 rounded-full transition-transform ${
                  config.protectionEnabled
                    ? 'translate-x-6 bg-[#C7DDFE]'
                    : 'translate-x-0 bg-white dark:bg-[#93B4E2]'
                }`}
              />
            </button>
          </div>
        </div>

        {/* Material 3 Pill Segmented Mode Switcher */}
        <div
          role="group"
          aria-label="Modalità di filtraggio senza root"
          className="grid grid-cols-2 p-1.5 rounded-full bg-[#E6EFFB] dark:bg-[#1E3764] max-w-md"
        >
          <button
            type="button"
            onClick={() => onChangeEngineMode('vpn')}
            aria-pressed={config.engineMode === 'vpn'}
            className={`px-4 py-2 text-xs font-semibold rounded-full whitespace-nowrap cursor-pointer ${
              config.engineMode === 'vpn'
                ? 'bg-[#C7DDFE] text-[#0B1528]'
                : 'text-[#4A6285] dark:text-[#CFE0F7] hover:text-[#0F1C2E] dark:hover:text-white'
            }`}
          >
            VPN Locale (API 36)
          </button>
          <button
            type="button"
            onClick={() => onChangeEngineMode('proxy')}
            aria-pressed={config.engineMode === 'proxy'}
            className={`px-4 py-2 text-xs font-semibold rounded-full whitespace-nowrap cursor-pointer ${
              config.engineMode === 'proxy'
                ? 'bg-[#C7DDFE] text-[#0B1528]'
                : 'text-[#4A6285] dark:text-[#CFE0F7] hover:text-[#0F1C2E] dark:hover:text-white'
            }`}
          >
            Proxy Locale :{config.colorOs.proxyPort}
          </button>
        </div>

        {/* 3 Material 3 Tonal Inner KPI Chips (Stile 02) */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="rounded-[20px] bg-[#EEF4FC] dark:bg-[#1E3764] p-4">
            <p className="text-xs text-[#52698A] dark:text-[#A3BBE0]">Regole attive</p>
            <p className="mt-1 text-2xl font-bold font-mono tabular-nums text-[#0F1C2E] dark:text-white">
              {activeRules.toLocaleString('it-IT')}
            </p>
            <p className="mt-0.5 text-xs text-[#52698A] dark:text-[#A3BBE0]">
              {config.sources.filter((s) => s.enabled).length} sorgenti abilitate
            </p>
          </div>

          <div className="rounded-[20px] bg-[#EEF4FC] dark:bg-[#1E3764] p-4">
            <p className="text-xs text-[#52698A] dark:text-[#A3BBE0]">Bloccati nel registro</p>
            <p className="mt-1 text-2xl font-bold font-mono tabular-nums text-[#2563EB] dark:text-[#93C5FD]">
              {blockedInLog}
            </p>
            <p className="mt-0.5 text-xs text-[#52698A] dark:text-[#A3BBE0]">
              Su {logs.length} query analizzate
            </p>
          </div>

          <div className="rounded-[20px] bg-[#EEF4FC] dark:bg-[#1E3764] p-4">
            <p className="text-xs text-[#52698A] dark:text-[#A3BBE0]">DoH &amp; Risposta</p>
            <p className="mt-1 text-2xl font-bold font-mono tabular-nums text-[#0F1C2E] dark:text-white">
              {stats.avgDohLatencyMs} ms
            </p>
            <p className="mt-0.5 text-xs font-mono text-[#52698A] dark:text-[#A3BBE0] truncate">
              {provider.ipv4} · {config.dnsBlockResponse === 'nxdomain' ? 'NXDOMAIN' : '0.0.0.0 / ::'}
            </p>
          </div>
        </div>

        {/* Idea 03: Automazione Wi-Fi Casa (Pi-hole) Live Network Switcher */}
        <div
          data-testid="home-wifi-automation-bar"
          className="rounded-[20px] bg-[#EEF4FC] dark:bg-[#0E1B33] p-4 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3"
        >
          <div className="flex items-start gap-3 min-w-0">
            <span className="w-9 h-9 rounded-full bg-[#3B82F6]/15 dark:bg-[#1E3764] text-[#2563EB] dark:text-[#93C5FD] inline-flex items-center justify-center shrink-0">
              <Wifi className="w-4 h-4" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <p className="text-xs font-semibold text-[#0F1C2E] dark:text-white">
                Automazione Wi-Fi di Casa (Pi-hole) · {wifiState.networkLabel}
              </p>
              <p className="text-[11px] text-[#52698A] dark:text-[#A3BBE0] mt-0.5">
                {wifiState.statusDetail}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <div
              role="group"
              aria-label="Simula rete attiva su OnePlus 15"
              className="inline-flex p-1 rounded-full bg-white dark:bg-[#142646] gap-1"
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
                      : 'text-[#52698A] dark:text-[#A3BBE0] hover:text-[#0F1C2E] dark:hover:text-white'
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
                      <p className="font-mono text-xs font-medium text-[#0F1C2E] dark:text-white truncate">
                        {index + 1}. {tracker.domain}
                      </p>
                      <p className="text-[10.5px] font-mono text-[#E11D48] dark:text-[#FDA4AF]">
                        {tracker.count.toLocaleString('it-IT')} blocchi
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onQuickAddRule('whitelist', tracker.domain)}
                      className="px-2.5 py-1 rounded-full bg-[#C7DDFE] hover:bg-[#B2D1FD] text-[#0B1528] text-[11px] font-semibold shrink-0 cursor-pointer"
                    >
                      Consenti
                    </button>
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

      {/* Material 3 Tonal Card 2: Split Tunnel & ColorOS 16 Status (Exact Stile 02 Home hierarchy) */}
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
            onClick={() => onNavigateSection('settings-pihole')}
            className="text-xs font-semibold text-[#2563EB] dark:text-[#93C5FD] hover:underline cursor-pointer"
          >
            Auto-Sync Pi-hole &amp; Import →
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
                <p className="text-sm font-medium text-[#0F1C2E] dark:text-white truncate">
                  {bypassedCount} app escluse dal tunnel
                </p>
                <p className="text-xs text-[#52698A] dark:text-[#A3BBE0] truncate">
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
                <p className="text-sm font-medium text-[#0F1C2E] dark:text-white truncate">
                  Watchdog batteria e API 36 attivo
                </p>
                <p className="text-xs text-[#52698A] dark:text-[#A3BBE0] truncate">
                  Dual-Stack IPv4/IPv6 + FGS specialUse
                </p>
              </div>
            </div>
            <CheckCircle2 className="w-5 h-5 text-[#2563EB] dark:text-[#93C5FD] shrink-0" aria-hidden="true" />
          </button>
        </div>
      </section>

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
            Testa come il motore AdAway Next risolve qualsiasi host rispetto a whitelist,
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

            <div className="flex items-center gap-2 shrink-0">
              {testResult.verdict === 'blocked' ? (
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
                  Aggiungi ai Consentiti
                </button>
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

      {/* Live DNS / Proxy Traffic Log */}
      <section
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
                Valutazione live con le sorgenti e le eccezioni configurate.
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
                          onClick={() => onQuickAddRule('whitelist', entry.domain)}
                          aria-label={`Consenti ${entry.domain}`}
                          className="text-xs font-semibold text-[#2563EB] dark:text-[#93C5FD] hover:underline cursor-pointer"
                        >
                          Consenti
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
    </div>
  );
};
