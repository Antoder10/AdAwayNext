import React, { useMemo, useRef, useState } from 'react';
import {
  Check,
  CheckCircle2,
  ChevronDown,
  Download,
  Eye,
  EyeOff,
  FileJson,
  Plus,
  QrCode,
  RefreshCw,
  Search,
  Server,
  Shield,
  ShieldCheck,
  Upload,
  Wifi
} from 'lucide-react';
import { SAVED_WIFI_NETWORKS } from '../engine/defaults';
import { getActiveRuleCount } from '../engine/filterEngine';
import {
  CURATED_IMPORT_CATALOG,
  parseImportPayload,
  previewImportDiff,
  SAMPLE_ADAWAY_JSON,
  SAMPLE_PIHOLE_TEXT,
  type CatalogPreset,
  type ImportMergeStrategy,
  type ParsedImportBundle
} from '../engine/listImporter';
import {
  buildPiHoleEndpoints,
  isValidPiHoleUrl,
  normalizePiHoleBaseUrl
} from '../engine/piholeSync';
import {
  evaluateWifiAutomationState,
  parseFullBackupJson,
  runDnsSecurityAudit
} from '../engine/statsEngine';
import type { PortableFamilyProfile } from '../engine/nextLevelShieldEngine';
import type {
  AdAwayConfig,
  ColorOsSettings,
  ColorOsTelemetrySettings,
  CosmeticFilterSettings,
  DnsBlockResponse,
  DnsSecurityAuditResult,
  ExternalVpnAppId,
  FamilyPresetId,
  FamilyQrSettings,
  LinkCleanerSettings,
  PiHoleApiVersion,
  PiHoleCompanionSettings,
  PiHoleConflictPolicy,
  PiHoleRemoteMaintenanceAction,
  PiHoleRemotePauseMinutes,
  PiHoleSyncIntervalHours,
  PiHoleSyncSettings,
  ProDnsEngineSettings,
  SimulatedNetworkType,
  UpstreamBenchmarkSettings,
  UpstreamDnsId,
  VpnCoexistenceSettings,
  WifiAutomationSettings
} from '../engine/types';
import { ColorOsCompatView } from './ColorOsCompatView';
import { DoqAndPrivacyToolsView } from './DoqAndPrivacyToolsView';
import { FamilyQrZeroScamCard } from './FamilyQrZeroScamCard';
import { PiHoleCompanionCard } from './PiHoleCompanionCard';
import { PiHoleGroupsSyncCard } from './PiHoleGroupsSyncCard';

export type SettingsSubTab = 'pihole' | 'dns_privacy' | 'family_qr' | 'import' | 'coloros';

interface SettingsViewProps {
  config: AdAwayConfig;
  initialTab?: SettingsSubTab;
  onUpdatePiHoleSync: (patch: Partial<PiHoleSyncSettings>) => void;
  onUpdatePiHoleCompanion: (patch: Partial<PiHoleCompanionSettings>) => void;
  onSelectCompanionScenario: (network: SimulatedNetworkType, externalVpn: ExternalVpnAppId) => void;
  onQuickPiHoleCompanionDecision: (domain: string, allow: boolean) => void;
  onRefreshPiHoleCompanionQueries: () => void;
  onSelectPiHoleGroup: (groupId: number) => void;
  onTogglePiHoleGroupAutoSync: (enabled: boolean) => void;
  onSyncPiHoleGroupNow: () => void;
  onUpdateProDns: (patch: Partial<ProDnsEngineSettings>) => void;
  onUpdateWifiAutomation: (patch: Partial<WifiAutomationSettings>) => void;
  onSyncFromPiHoleNow: () => void;
  onPushToPiHoleNow: () => void;
  onRemovePendingPiHoleChange: (idOrHost: string) => void;
  onPausePiHoleRemote: (minutes: PiHoleRemotePauseMinutes) => void;
  onResumePiHoleRemote: () => void;
  onPiHoleRemoteMaintenance: (action: PiHoleRemoteMaintenanceAction) => void;
  onUpdateUpstreamBenchmark: (patch: Partial<UpstreamBenchmarkSettings>) => void;
  onUpdateLinkCleaner: (patch: Partial<LinkCleanerSettings>) => void;
  onToggleCnameHostWhitelist: (host: string, currentlyBlocked: boolean) => void;
  onUpdateVpnCoexistence: (patch: Partial<VpnCoexistenceSettings>) => void;
  onUpdateCosmeticFilter: (patch: Partial<CosmeticFilterSettings>) => void;
  onToggleColorOsTelemetryModule: (key: keyof ColorOsTelemetrySettings) => void;
  onApplyImportBundle: (bundle: ParsedImportBundle, strategy: ImportMergeStrategy) => void;
  onExportFullBackup: () => void;
  onRestoreFullBackup: (restored: AdAwayConfig, summary: string) => void;
  onUpdateColorOs: (patch: Partial<ColorOsSettings>) => void;
  onChangeUpstreamDns: (id: UpstreamDnsId) => void;
  onChangeDnsBlockResponse: (mode: DnsBlockResponse) => void;
  onDownloadPac: () => void;
  onUpdateFamilyQr: (patch: Partial<FamilyQrSettings>) => void;
  onApplyFamilyPreset: (preset: FamilyPresetId) => void;
  onImportDecryptedFamilyProfile: (profile: PortableFamilyProfile) => void;
  onNotify: (msg: string) => void;
}

const INTERVAL_OPTIONS: { value: PiHoleSyncIntervalHours; label: string }[] = [
  { value: 6, label: 'Ogni 6 ore' },
  { value: 12, label: 'Ogni 12 ore' },
  { value: 24, label: 'Ogni 24 ore' },
  { value: 72, label: 'Ogni 3 giorni' }
];

export const SettingsView: React.FC<SettingsViewProps> = ({
  config,
  initialTab = 'pihole',
  onUpdatePiHoleSync,
  onUpdatePiHoleCompanion,
  onSelectCompanionScenario,
  onQuickPiHoleCompanionDecision,
  onRefreshPiHoleCompanionQueries,
  onSelectPiHoleGroup,
  onTogglePiHoleGroupAutoSync,
  onSyncPiHoleGroupNow,
  onUpdateProDns,
  onUpdateWifiAutomation,
  onSyncFromPiHoleNow,
  onPushToPiHoleNow,
  onRemovePendingPiHoleChange,
  onPausePiHoleRemote,
  onResumePiHoleRemote,
  onPiHoleRemoteMaintenance,
  onUpdateUpstreamBenchmark,
  onUpdateLinkCleaner,
  onToggleCnameHostWhitelist,
  onUpdateVpnCoexistence,
  onUpdateCosmeticFilter,
  onToggleColorOsTelemetryModule,
  onApplyImportBundle,
  onExportFullBackup,
  onRestoreFullBackup,
  onUpdateColorOs,
  onChangeUpstreamDns,
  onChangeDnsBlockResponse,
  onDownloadPac,
  onUpdateFamilyQr,
  onApplyFamilyPreset,
  onImportDecryptedFamilyProfile,
  onNotify
}) => {
  const [activeTab, setActiveTab] = useState<SettingsSubTab>(initialTab);
  const [showToken, setShowToken] = useState(false);
  const [urlError, setUrlError] = useState<string | null>(null);
  const [isPiHoleSyncing, setIsPiHoleSyncing] = useState(false);
  const [remotePauseSelection, setRemotePauseSelection] = useState<PiHoleRemotePauseMinutes>(15);
  const [newSsidInput, setNewSsidInput] = useState('');
  const [wifiPickerOpen, setWifiPickerOpen] = useState(false);
  const [wifiSearchQuery, setWifiSearchQuery] = useState('');
  const [showManualSsidForm, setShowManualSsidForm] = useState(false);
  const [dnsAuditResult, setDnsAuditResult] = useState<DnsSecurityAuditResult | null>(null);
  const [restoreFeedback, setRestoreFeedback] = useState<string | null>(null);
  const fullBackupInputRef = useRef<HTMLInputElement | null>(null);

  // Import Center state (moved here from Liste)
  const [importText, setImportText] = useState('');
  const [importFilename, setImportFilename] = useState<string | null>(null);
  const [importStrategy, setImportStrategy] = useState<ImportMergeStrategy>('merge');
  const [importFeedback, setImportFeedback] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const wifiState = useMemo(() => evaluateWifiAutomationState(config), [config]);

  const allSelectableWifiNetworks = useMemo(() => {
    const known = new Set(SAVED_WIFI_NETWORKS.map((n) => n.ssid));
    const customExtras = config.wifiAutomation.trustedSsids
      .filter((ssid) => !known.has(ssid))
      .map((ssid) => ({
        ssid,
        band: 'Rete aggiunta',
        security: 'Salvata',
        hasPiHoleLan: false,
        isConnected: false
      }));
    const combined = [...SAVED_WIFI_NETWORKS, ...customExtras];
    const q = wifiSearchQuery.trim().toLowerCase();
    return q ? combined.filter((n) => n.ssid.toLowerCase().includes(q)) : combined;
  }, [config.wifiAutomation.trustedSsids, wifiSearchQuery]);

  const handleToggleTrustedWifi = (ssid: string) => {
    const current = config.wifiAutomation.trustedSsids;
    const exists = current.includes(ssid);
    const next = exists ? current.filter((s) => s !== ssid) : [...current, ssid];
    onUpdateWifiAutomation({ trustedSsids: next });
  };

  const handleRestoreBackupFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const content = typeof reader.result === 'string' ? reader.result : '';
      const parsed = parseFullBackupJson(content);
      if (parsed.ok) {
        onRestoreFullBackup(parsed.config, parsed.summary);
        setRestoreFeedback(`Profilo ripristinato (${parsed.summary}).`);
      } else {
        setRestoreFeedback(`Errore: ${parsed.error}`);
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleAddTrustedSsid = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = newSsidInput.trim();
    if (!clean) return;
    const next = Array.from(new Set([...config.wifiAutomation.trustedSsids, clean]));
    onUpdateWifiAutomation({ trustedSsids: next });
    setNewSsidInput('');
    setShowManualSsidForm(false);
    onNotify(`Rete Wi-Fi fidata "${clean}" aggiunta.`);
  };

  const parsedImport = useMemo<ParsedImportBundle | null>(() => {
    if (!importText.trim()) return null;
    return parseImportPayload(importText);
  }, [importText]);

  const importDiff = useMemo(() => {
    if (!parsedImport) return null;
    return previewImportDiff(config, parsedImport, importStrategy);
  }, [config, parsedImport, importStrategy]);

  const existingUrls = useMemo(
    () => new Set(config.sources.map((s) => s.url.trim().toLowerCase())),
    [config.sources]
  );

  const piHoleEndpoints = useMemo(
    () => buildPiHoleEndpoints(config.piHoleSync.baseUrl, config.piHoleSync.apiVersion),
    [config.piHoleSync.baseUrl, config.piHoleSync.apiVersion]
  );

  const handleTriggerPiHoleSync = () => {
    if (!isValidPiHoleUrl(config.piHoleSync.baseUrl)) {
      setUrlError(
        'Inserisci un indirizzo Pi-hole valido (es. http://192.168.1.10 oppure http://pi.hole).'
      );
      return;
    }
    setUrlError(null);
    setIsPiHoleSyncing(true);
    onUpdatePiHoleSync({
      baseUrl: normalizePiHoleBaseUrl(config.piHoleSync.baseUrl),
      enabled: true
    });
    onSyncFromPiHoleNow();
    window.setTimeout(() => setIsPiHoleSyncing(false), 550);
  };

  const handleImportFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImportFilename(file.name);
    setImportFeedback(null);
    const reader = new FileReader();
    reader.onload = () => {
      setImportText(typeof reader.result === 'string' ? reader.result : '');
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleConfirmImport = () => {
    if (!parsedImport) return;
    const totalItems =
      parsedImport.sources.length +
      parsedImport.blocked.length +
      parsedImport.allowed.length +
      parsedImport.redirections.length;
    if (totalItems === 0) return;

    onApplyImportBundle(parsedImport, importStrategy);
    setImportFeedback(
      `Importazione completata (${parsedImport.formatLabel}): ${parsedImport.sources.length} sorgenti, ${parsedImport.blocked.length} bloccati, ${parsedImport.allowed.length} consentiti, ${parsedImport.redirections.length} redirect.`
    );
    setImportText('');
    setImportFilename(null);
  };

  const handleImportCatalogPreset = (preset: CatalogPreset) => {
    const bundle: ParsedImportBundle = {
      format: 'pihole-adlists',
      formatLabel: `Catalogo ${preset.ecosystem}`,
      sources: [
        {
          label: preset.label,
          url: preset.url,
          enabled: true,
          category: preset.category,
          estimatedEntries: preset.entryCount
        }
      ],
      blocked: [],
      allowed: [],
      redirections: [],
      warnings: []
    };
    onApplyImportBundle(bundle, 'merge');
  };

  const activeRuleTotal = useMemo(() => getActiveRuleCount(config), [config]);
  const bankingIsolatedCount = useMemo(
    () => config.bankingVault.apps.filter((app) => app.isolated).length,
    [config.bankingVault.apps]
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-[#F1F5F9]">Impostazioni</h1>
        <p className="mt-1 text-sm text-[#A3BBE0]">
          Gestisci Auto-Sync Pi-hole, DNS cifrato (DoQ/DoH), backup/importazione, Coesistenza VPN e
          ColorOS 16.
        </p>
      </div>

      {/* Stile 03 (Schermata 04) — Top 2 Tactile Squircle Tiles */}
      <div
        data-testid="style3-settings-tiles"
        className="grid grid-cols-1 sm:grid-cols-2 gap-3.5"
      >
        <button
          type="button"
          onClick={() => setActiveTab('coloros')}
          className="rounded-[24px] p-5 bg-[#2563EB] hover:bg-[#1D4ED8] border border-[#3B82F6] text-left text-white flex items-center justify-between gap-4 transition-colors cursor-pointer"
        >
          <div className="space-y-1">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#DBEAFE]">
              <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Cassaforte Zero-Terze-Parti</span>
            </span>
            <p className="text-base font-semibold tracking-tight">Bypass Banche e SPID</p>
            <p className="text-xs text-[#DBEAFE]">
              {bankingIsolatedCount} app bancarie isolate ·{' '}
              {config.apps.filter((a) => a.bypassed).length} bypass VPN
            </p>
          </div>
          <span className="px-3 py-1 rounded-full bg-white/20 text-xs font-semibold shrink-0">
            Attivo
          </span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('import')}
          className="rounded-[24px] p-5 bg-[#142646] hover:bg-[#192F57] border border-[#1E3764] text-left text-[#F1F5F9] flex items-center justify-between gap-4 transition-colors cursor-pointer"
        >
          <div className="space-y-1">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#34D399]">
              <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>ETag HTTP 304 · Sync Parallelo ×4</span>
            </span>
            <p className="text-base font-semibold tracking-tight">Liste Hosts &amp; Backup</p>
            <p className="text-xs text-[#A3BBE0]">
              {activeRuleTotal.toLocaleString('it-IT')} regole attive ·{' '}
              {config.sources.filter((s) => s.enabled).length} sorgenti
            </p>
          </div>
          <span className="px-3 py-1 rounded-full bg-[#10B981]/15 text-[#34D399] text-xs font-semibold shrink-0">
            304 OK
          </span>
        </button>
      </div>

      {/* Material 3 Pill Sub-Navigation */}
      <div
        role="tablist"
        aria-label="Sezioni impostazioni"
        className="inline-flex flex-wrap p-1.5 rounded-full bg-[#142646] border border-[#1E3764] gap-1"
      >
        {(
          [
            { id: 'pihole', label: 'Auto-Sync Pi-hole', icon: Server },
            { id: 'dns_privacy', label: 'DoQ & Pulizia Link', icon: ShieldCheck },
            { id: 'family_qr', label: 'Famiglia & QR', icon: QrCode },
            { id: 'import', label: 'Centro Importazione', icon: Upload },
            { id: 'coloros', label: 'ColorOS 16 & DNS', icon: Shield }
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              data-testid={`settings-tab-${tab.id}`}
              aria-selected={active}
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-semibold rounded-full transition-colors whitespace-nowrap cursor-pointer ${
                active
                  ? 'bg-[#C7DDFE] text-[#0B1528]'
                  : 'text-[#4B6384] dark:text-[#A3BBE0] hover:text-[#0F1C2E] dark:hover:text-[#F1F5F9]'
              }`}
            >
              <Icon className="w-3.5 h-3.5" aria-hidden="true" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* SUB-TAB 1: AUTO-SYNC PI-HOLE */}
      {activeTab === 'pihole' && (
        <div className="space-y-6">
          <PiHoleCompanionCard
            config={config}
            onUpdateCompanion={onUpdatePiHoleCompanion}
            onSelectScenario={onSelectCompanionScenario}
            onQuickDomainDecision={onQuickPiHoleCompanionDecision}
            onRefreshLiveQueries={onRefreshPiHoleCompanionQueries}
          />

          <PiHoleGroupsSyncCard
            config={config}
            onSelectGroup={onSelectPiHoleGroup}
            onToggleAutoSync={onTogglePiHoleGroupAutoSync}
            onSyncGroupNow={onSyncPiHoleGroupNow}
          />

          <section
            aria-label="Configurazione Auto-Sync Pi-hole"
            className="bg-white dark:bg-[#142646] rounded-[26px] p-5 sm:p-6 space-y-5"
          >
            <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <h2 className="text-base font-semibold text-[#0F1C2E] dark:text-[#F1F5F9]">
                    Auto-Sync diretto dal tuo Pi-hole
                  </h2>
                  <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[#E3ECF9] dark:bg-[#1E3764] text-[#1E3A8A] dark:text-[#C7DDFE]">
                    WorkManager API 36
                  </span>
                </div>
                <p className="text-xs text-[#4B6384] dark:text-[#A3BBE0] max-w-2xl leading-relaxed">
                  Su OnePlus 15, <code className="font-mono">PiHoleSyncWorker</code> interroga in
                  background il tuo Pi-hole (in Wi-Fi domestico o tramite Tailscale/WireGuard),
                  importa adlist e domini personalizzati e aggiorna la VPN senza riavviarla.
                </p>
              </div>

              <div className="flex items-center gap-3 shrink-0">
                <span className="text-xs font-medium text-[#4B6384] dark:text-[#A3BBE0]">
                  {config.piHoleSync.enabled ? 'Attivo' : 'Disattivato'}
                </span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={config.piHoleSync.enabled}
                  aria-label="Attiva o disattiva Auto-Sync Pi-hole"
                  onClick={() => onUpdatePiHoleSync({ enabled: !config.piHoleSync.enabled })}
                  className={`relative w-14 h-8 rounded-full p-1 transition-colors cursor-pointer ${
                    config.piHoleSync.enabled ? 'bg-[#3B82F6]' : 'bg-[#CBD8EC] dark:bg-[#1E3764]'
                  }`}
                >
                  <span
                    className={`block w-6 h-6 rounded-full transition-transform ${
                      config.piHoleSync.enabled
                        ? 'translate-x-6 bg-[#C7DDFE]'
                        : 'translate-x-0 bg-white dark:bg-[#93B4E5]'
                    }`}
                  />
                </button>
              </div>
            </div>

            {/* API Version Pill Selector */}
            <div className="space-y-2">
              <p className="text-xs font-medium text-[#4B6384] dark:text-[#A3BBE0]">
                Modalità di lettura Pi-hole
              </p>
              <div
                role="group"
                aria-label="Versione API Pi-hole"
                className="inline-flex flex-wrap p-1.5 rounded-full bg-[#E3ECF9] dark:bg-[#0B1528] gap-1"
              >
                {(
                  [
                    { id: 'v6', label: 'Pi-hole v6 REST API (/api/lists)' },
                    { id: 'v5', label: 'Pi-hole v5 API (api.php)' },
                    { id: 'custom_url', label: 'URL lista esportata' }
                  ] as { id: PiHoleApiVersion; label: string }[]
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onUpdatePiHoleSync({ apiVersion: opt.id })}
                    aria-pressed={config.piHoleSync.apiVersion === opt.id}
                    className={`px-3.5 py-1.5 text-xs font-semibold rounded-full transition-colors cursor-pointer ${
                      config.piHoleSync.apiVersion === opt.id
                        ? 'bg-[#C7DDFE] text-[#0B1528]'
                        : 'text-[#4B6384] dark:text-[#A3BBE0] hover:text-[#0F1C2E] dark:hover:text-white'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {/* URL + App Password / Token */}
            <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
              <div className="md:col-span-7">
                <label
                  htmlFor="pihole-url-input"
                  className="block text-xs font-medium text-[#4B6384] dark:text-[#A3BBE0] mb-1.5"
                >
                  Indirizzo Pi-hole (IP LAN, pi.hole o VPN Tailscale)
                </label>
                <input
                  id="pihole-url-input"
                  type="url"
                  value={config.piHoleSync.baseUrl}
                  onChange={(e) => {
                    setUrlError(null);
                    onUpdatePiHoleSync({ baseUrl: e.target.value });
                  }}
                  placeholder="http://192.168.1.10"
                  className="w-full px-4 py-2.5 text-sm font-mono bg-[#F0F5FC] dark:bg-[#1E3764] rounded-2xl text-[#0F1C2E] dark:text-[#F1F5F9] placeholder:text-[#7D95B8] focus:outline-none focus:ring-2 focus:ring-[#3B82F6]"
                />
              </div>

              <div className="md:col-span-5">
                <label
                  htmlFor="pihole-token-input"
                  className="block text-xs font-medium text-[#4B6384] dark:text-[#A3BBE0] mb-1.5"
                >
                  {config.piHoleSync.apiVersion === 'v6'
                    ? 'App Password Pi-hole v6 (opzionale in anteprima)'
                    : 'API Token / Password (opzionale)'}
                </label>
                <div className="relative">
                  <input
                    id="pihole-token-input"
                    type={showToken ? 'text' : 'password'}
                    value={config.piHoleSync.apiToken}
                    onChange={(e) => onUpdatePiHoleSync({ apiToken: e.target.value })}
                    placeholder="Inseribile anche su OnePlus 15"
                    className="w-full pl-4 pr-10 py-2.5 text-sm font-mono bg-[#F0F5FC] dark:bg-[#1E3764] rounded-2xl text-[#0F1C2E] dark:text-[#F1F5F9] placeholder:text-[#7D95B8] focus:outline-none focus:ring-2 focus:ring-[#3B82F6]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowToken((v) => !v)}
                    aria-label={showToken ? 'Nascondi token' : 'Mostra token'}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[#4B6384] dark:text-[#A3BBE0] cursor-pointer"
                  >
                    {showToken ? (
                      <EyeOff className="w-4 h-4" aria-hidden="true" />
                    ) : (
                      <Eye className="w-4 h-4" aria-hidden="true" />
                    )}
                  </button>
                </div>
              </div>
            </div>

            {urlError && (
              <p role="alert" className="text-xs text-[#E11D48] dark:text-[#FDA4AF]">
                {urlError}
              </p>
            )}

            {/* Schedule + Merge Strategy */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <div className="p-4 rounded-[20px] bg-[#F0F5FC] dark:bg-[#1E3764] space-y-2.5">
                <p className="text-xs font-semibold text-[#0F1C2E] dark:text-[#F1F5F9]">
                  Frequenza sincronizzazione automatica
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {INTERVAL_OPTIONS.map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => onUpdatePiHoleSync({ intervalHours: opt.value })}
                      className={`px-3 py-1.5 text-xs font-semibold rounded-full transition-colors cursor-pointer ${
                        config.piHoleSync.intervalHours === opt.value
                          ? 'bg-[#C7DDFE] text-[#0B1528]'
                          : 'bg-white dark:bg-[#142646] text-[#4B6384] dark:text-[#A3BBE0]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="p-4 rounded-[20px] bg-[#F0F5FC] dark:bg-[#1E3764] space-y-2.5">
                <p className="text-xs font-semibold text-[#0F1C2E] dark:text-[#F1F5F9]">
                  Strategia applicazione regole Pi-hole
                </p>
                <div className="inline-flex p-1 rounded-full bg-white dark:bg-[#142646] gap-1">
                  <button
                    type="button"
                    onClick={() => onUpdatePiHoleSync({ mergeStrategy: 'merge' })}
                    className={`px-3.5 py-1.5 text-xs font-semibold rounded-full cursor-pointer ${
                      config.piHoleSync.mergeStrategy === 'merge'
                        ? 'bg-[#C7DDFE] text-[#0B1528]'
                        : 'text-[#4B6384] dark:text-[#A3BBE0]'
                    }`}
                  >
                    Unisci senza duplicati
                  </button>
                  <button
                    type="button"
                    onClick={() => onUpdatePiHoleSync({ mergeStrategy: 'replace' })}
                    className={`px-3.5 py-1.5 text-xs font-semibold rounded-full cursor-pointer ${
                      config.piHoleSync.mergeStrategy === 'replace'
                        ? 'bg-[#C7DDFE] text-[#0B1528]'
                        : 'text-[#4B6384] dark:text-[#A3BBE0]'
                    }`}
                  >
                    Specchia Pi-hole
                  </button>
                </div>
              </div>
            </div>

            {/* Granular Toggles */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {[
                {
                  key: 'wifiOnly' as const,
                  title: 'Solo su Wi-Fi / LAN',
                  desc: 'Risparmia batteria 5G (WorkManager UNMETERED)'
                },
                {
                  key: 'syncAdlists' as const,
                  title: 'Leggi Adlist Pi-hole',
                  desc: 'Importa gli URL delle blocklist attive'
                },
                {
                  key: 'syncCustomDomains' as const,
                  title: 'Leggi Domini Custom',
                  desc: 'Sincronizza Blacklist e Whitelist personali'
                }
              ].map((item) => {
                const active = config.piHoleSync[item.key];
                return (
                  <button
                    key={item.key}
                    type="button"
                    role="switch"
                    aria-checked={active}
                    onClick={() => onUpdatePiHoleSync({ [item.key]: !active })}
                    className="p-3.5 rounded-[18px] bg-[#F0F5FC] dark:bg-[#1E3764] flex items-center justify-between gap-3 text-left cursor-pointer"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-[#0F1C2E] dark:text-[#F1F5F9]">
                        {item.title}
                      </p>
                      <p className="text-[11px] text-[#4B6384] dark:text-[#A3BBE0] mt-0.5">
                        {item.desc}
                      </p>
                    </div>
                    <span
                      className={`px-2.5 py-1 rounded-full text-[11px] font-semibold shrink-0 ${
                        active
                          ? 'bg-[#3B82F6] text-white'
                          : 'bg-white dark:bg-[#142646] text-[#4B6384] dark:text-[#A3BBE0]'
                      }`}
                    >
                      {active ? 'ON' : 'OFF'}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Endpoint Preview + Sync Action */}
            <div className="p-4 rounded-[20px] bg-[#0B1528] text-[#DCEAFE] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <div className="space-y-1 min-w-0">
                <p className="text-xs font-semibold text-[#93C5FD] flex items-center gap-1.5">
                  <Wifi className="w-3.5 h-3.5" aria-hidden="true" />
                  Endpoint configurati per OnePlus 15
                </p>
                <p className="font-mono text-[11px] text-[#C7DDFE] break-all leading-snug">
                  {piHoleEndpoints.listsEndpoint}
                  {piHoleEndpoints.domainsEndpoint ? ` · ${piHoleEndpoints.domainsEndpoint}` : ''}
                </p>
                {config.piHoleSync.lastSyncedAt && (
                  <p
                    data-testid="pihole-last-sync"
                    className="text-[11px] text-[#6EE7B7] font-mono"
                  >
                    Ultimo sync: {config.piHoleSync.lastSyncedAt} ·{' '}
                    {config.piHoleSync.lastSyncSummary}
                  </p>
                )}
              </div>

              <button
                type="button"
                data-testid="pihole-sync-now-btn"
                onClick={handleTriggerPiHoleSync}
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-xs font-semibold rounded-full bg-[#3B82F6] hover:bg-[#2563EB] text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <RefreshCw
                  className={`w-3.5 h-3.5 ${isPiHoleSyncing ? 'animate-spin' : ''}`}
                  aria-hidden="true"
                />
                {isPiHoleSyncing ? 'Sincronizzazione...' : 'Sincronizza ora da Pi-hole'}
              </button>
            </div>
          </section>

          {/* Idea 05: Sync Bidirezionale verso Pi-hole */}
          <section
            aria-label="Sync Bidirezionale verso Pi-hole"
            data-testid="pihole-twoway-sync-card"
            className="bg-white dark:bg-[#142646] rounded-[26px] p-5 sm:p-6 space-y-5"
          >
            <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <h2 className="text-base font-semibold text-[#0F1C2E] dark:text-[#F1F5F9]">
                    Sync Bidirezionale verso Pi-hole
                  </h2>
                  <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[#E3ECF9] dark:bg-[#1E3764] text-[#1E3A8A] dark:text-[#C7DDFE]">
                    OnePlus 15 ↔ Pi-hole
                  </span>
                </div>
                <p className="text-xs text-[#4B6384] dark:text-[#A3BBE0] max-w-2xl leading-relaxed">
                  Le regole Consenti/Blocca aggiunte sul telefono mentre sei fuori casa entrano in
                  coda e vengono inviate al tuo Pi-hole ({config.piHoleSync.apiVersion.toUpperCase()})
                  in 1 tap o automaticamente al rientro sul Wi-Fi di casa.
                </p>
              </div>

              <button
                type="button"
                role="switch"
                aria-checked={config.piHoleSync.twoWayPushEnabled}
                aria-label="Attiva Sync Bidirezionale verso Pi-hole"
                onClick={() =>
                  onUpdatePiHoleSync({ twoWayPushEnabled: !config.piHoleSync.twoWayPushEnabled })
                }
                className={`relative w-14 h-8 rounded-full p-1 transition-colors shrink-0 cursor-pointer ${
                  config.piHoleSync.twoWayPushEnabled
                    ? 'bg-[#3B82F6]'
                    : 'bg-[#CBD8EC] dark:bg-[#1E3764]'
                }`}
              >
                <span
                  className={`block w-6 h-6 rounded-full transition-transform ${
                    config.piHoleSync.twoWayPushEnabled
                      ? 'translate-x-6 bg-[#C7DDFE]'
                      : 'translate-x-0 bg-white dark:bg-[#93B4E5]'
                  }`}
                />
              </button>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
              {/* Outbound Diff Queue */}
              <div className="lg:col-span-7 rounded-[20px] bg-[#F0F5FC] dark:bg-[#0E1B33] p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <p className="text-xs font-semibold text-[#0F1C2E] dark:text-white">
                      Coda modifiche pronte dal telefono ({config.piHoleSync.pendingOutboundChanges.length})
                    </p>
                    <p className="text-[11px] text-[#4B6384] dark:text-[#A3BBE0]">
                      Anteprima diff prima dell’invio a {config.piHoleSync.baseUrl}
                    </p>
                  </div>
                  <button
                    type="button"
                    data-testid="pihole-push-now-btn"
                    disabled={config.piHoleSync.pendingOutboundChanges.length === 0}
                    onClick={onPushToPiHoleNow}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#3B82F6] hover:bg-[#2563EB] disabled:opacity-45 text-white text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer disabled:cursor-not-allowed"
                  >
                    <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Invia a Pi-hole ora</span>
                  </button>
                </div>

                {config.piHoleSync.pendingOutboundChanges.length === 0 ? (
                  <p className="text-xs text-[#4B6384] dark:text-[#A3BBE0] rounded-[14px] bg-white dark:bg-[#142646] px-3.5 py-3">
                    Nessuna modifica in attesa. Ogni dominio che consenti o blocchi in Panoramica o
                    nel Registro DNS verrà accodato qui automaticamente.
                  </p>
                ) : (
                  <div className="space-y-1.5 max-h-56 overflow-y-auto pr-0.5">
                    {config.piHoleSync.pendingOutboundChanges.map((item) => {
                      const isAllow = item.action === 'allow';
                      return (
                        <div
                          key={item.id}
                          data-testid={`pihole-pending-${item.host}`}
                          className={`rounded-[14px] px-3.5 py-2 flex items-center justify-between gap-2 text-xs ${
                            isAllow
                              ? 'bg-[#DCFCE7] dark:bg-[#0E3335] text-[#065F46] dark:text-[#6EE7B7]'
                              : 'bg-[#FFE4E6] dark:bg-[#3A1B2E] text-[#9F1239] dark:text-[#FDA4AF]'
                          }`}
                        >
                          <div className="min-w-0">
                            <span className="font-semibold">
                              {isAllow ? '+ Consenti:' : '+ Blocca:'}
                            </span>{' '}
                            <span className="font-mono break-all">{item.host}</span>
                            <span className="ml-2 text-[10.5px] opacity-75">{item.createdAt}</span>
                          </div>
                          <button
                            type="button"
                            aria-label={`Rimuovi ${item.host} dalla coda Pi-hole`}
                            onClick={() => onRemovePendingPiHoleChange(item.id)}
                            className="px-2 py-0.5 rounded-full bg-black/10 dark:bg-white/10 text-[11px] font-semibold cursor-pointer shrink-0"
                          >
                            ×
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Auto-Push, Conflict Policy & History */}
              <div className="lg:col-span-5 space-y-3">
                <button
                  type="button"
                  role="switch"
                  aria-checked={config.piHoleSync.autoPushOnHomeWifi}
                  onClick={() =>
                    onUpdatePiHoleSync({
                      autoPushOnHomeWifi: !config.piHoleSync.autoPushOnHomeWifi
                    })
                  }
                  className="w-full p-3.5 rounded-[18px] bg-[#F0F5FC] dark:bg-[#1E3764] flex items-center justify-between gap-3 text-left cursor-pointer"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-[#0F1C2E] dark:text-[#F1F5F9]">
                      Auto-push al rientro su Wi-Fi Casa
                    </p>
                    <p className="text-[11px] text-[#4B6384] dark:text-[#A3BBE0] mt-0.5">
                      Invia la coda appena il Pi-hole LAN è raggiungibile
                    </p>
                  </div>
                  <span
                    className={`px-2.5 py-1 rounded-full text-[11px] font-semibold shrink-0 ${
                      config.piHoleSync.autoPushOnHomeWifi
                        ? 'bg-[#3B82F6] text-white'
                        : 'bg-white dark:bg-[#142646] text-[#4B6384] dark:text-[#A3BBE0]'
                    }`}
                  >
                    {config.piHoleSync.autoPushOnHomeWifi ? 'ON' : 'OFF'}
                  </span>
                </button>

                <div className="p-3.5 rounded-[18px] bg-[#F0F5FC] dark:bg-[#1E3764] space-y-2">
                  <p className="text-xs font-semibold text-[#0F1C2E] dark:text-[#F1F5F9]">
                    Priorità conflitti
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {(
                      [
                        { id: 'union', label: 'Unisci entrambi' },
                        { id: 'phone_wins', label: 'Vince telefono' },
                        { id: 'pihole_wins', label: 'Vince Pi-hole' }
                      ] as { id: PiHoleConflictPolicy; label: string }[]
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => onUpdatePiHoleSync({ conflictPolicy: opt.id })}
                        className={`px-3 py-1 rounded-full text-[11px] font-semibold cursor-pointer ${
                          config.piHoleSync.conflictPolicy === opt.id
                            ? 'bg-[#C7DDFE] text-[#0B1528]'
                            : 'bg-white dark:bg-[#142646] text-[#4B6384] dark:text-[#A3BBE0]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="p-3.5 rounded-[18px] bg-[#0B1528] text-[#DCEAFE] space-y-2">
                  <p className="text-xs font-semibold text-[#93C5FD]">Cronologia Sync</p>
                  {config.piHoleSync.syncHistory.length === 0 ? (
                    <p className="text-[11px] text-[#8CA8D4]">Nessuna sincronizzazione registrata.</p>
                  ) : (
                    <div className="space-y-1.5 max-h-32 overflow-y-auto">
                      {config.piHoleSync.syncHistory.slice(0, 4).map((entry) => (
                        <p key={entry.id} className="text-[11px] text-[#C7DDFE] leading-snug">
                          <span className="font-mono text-[#6EE7B7]">{entry.timestamp}</span>{' '}
                          <span className="font-semibold">
                            {entry.direction === 'push' ? '↑ Push' : '↓ Pull'}:
                          </span>{' '}
                          {entry.summary}
                        </p>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </section>

          {/* Idea 02: Controllo Remoto Pi-hole da Tasca */}
          <section
            aria-label="Controllo Remoto Pi-hole da Tasca"
            data-testid="pihole-remote-control-card"
            className="rounded-[26px] bg-white dark:bg-[#142646] p-6 space-y-5"
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-base font-semibold text-[#0F1C2E] dark:text-[#F1F5F9]">
                    Controllo Remoto Pi-hole
                  </h2>
                  <span
                    data-testid="pihole-remote-status-badge"
                    className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                      config.piHoleRemote.blockingEnabled
                        ? 'bg-[#D1FAE5] dark:bg-[#0E3335] text-[#047857] dark:text-[#6EE7B7]'
                        : 'bg-[#FFE4E6] dark:bg-[#3A1B2E] text-[#BE123C] dark:text-[#FDA4AF]'
                    }`}
                  >
                    {config.piHoleRemote.blockingEnabled
                      ? `Pi-hole ${config.piHoleSync.apiVersion.toUpperCase()} · ${normalizePiHoleBaseUrl(config.piHoleSync.baseUrl).replace(/^https?:\/\//, '')} Online`
                      : `DNS Casa in pausa (${config.piHoleRemote.pausedDurationMinutes === 60 ? '1h' : `${config.piHoleRemote.pausedDurationMinutes ?? 15}m`})`}
                  </span>
                </div>
                <p className="text-xs text-[#4B6384] dark:text-[#A3BBE0]">
                  Comanda il tuo server Pi-hole domestico in LAN o via Tailscale: sospendi temporaneamente il filtro su tutta la rete di casa o aggiorna Gravity in 1 tap.
                </p>
              </div>
              {config.piHoleRemote.lastGravityUpdate && (
                <span className="text-[11px] font-mono text-[#52698A] dark:text-[#93C5FD]">
                  Gravity: {config.piHoleRemote.lastGravityUpdate}
                </span>
              )}
            </div>

            {/* 3 Pi-hole Live Metrics */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="rounded-[18px] bg-[#F0F5FC] dark:bg-[#0E1B33] p-4 text-center">
                <p className="font-mono text-xl font-bold text-[#0F1C2E] dark:text-white">
                  {config.piHoleRemote.queriesToday.toLocaleString('it-IT')}
                </p>
                <p className="text-xs text-[#4B6384] dark:text-[#A3BBE0] mt-0.5">Query oggi</p>
              </div>
              <div className="rounded-[18px] bg-[#F0F5FC] dark:bg-[#0E1B33] p-4 text-center">
                <p className="font-mono text-xl font-bold text-[#2563EB] dark:text-[#93C5FD]">
                  {config.piHoleRemote.blockedPercent.toFixed(1).replace('.', ',')}%
                </p>
                <p className="text-xs text-[#4B6384] dark:text-[#A3BBE0] mt-0.5">Bloccati</p>
              </div>
              <div className="rounded-[18px] bg-[#F0F5FC] dark:bg-[#0E1B33] p-4 text-center">
                <p className="font-mono text-xl font-bold text-[#0F1C2E] dark:text-white">
                  {config.piHoleRemote.activeClients}
                </p>
                <p className="text-xs text-[#4B6384] dark:text-[#A3BBE0] mt-0.5">Client LAN</p>
              </div>
            </div>

            {/* Pause & Maintenance Controls */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <div className="rounded-[20px] bg-[#F0F5FC] dark:bg-[#0E1B33] p-4 space-y-3">
                <p className="text-xs font-semibold text-[#0F1C2E] dark:text-white">
                  Pausa Pi-hole Rete Casa
                </p>
                <div className="grid grid-cols-4 gap-2">
                  {(
                    [
                      { mins: 5, label: '5m' },
                      { mins: 15, label: '15m' },
                      { mins: 30, label: '30m' },
                      { mins: 60, label: '1h' }
                    ] as { mins: PiHoleRemotePauseMinutes; label: string }[]
                  ).map((opt) => (
                    <button
                      key={opt.mins}
                      type="button"
                      onClick={() => setRemotePauseSelection(opt.mins)}
                      className={`py-2 rounded-full text-xs font-semibold cursor-pointer ${
                        remotePauseSelection === opt.mins
                          ? 'bg-[#C7DDFE] text-[#0B1528]'
                          : 'bg-white dark:bg-[#142646] text-[#4B6384] dark:text-[#A3BBE0]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>

                {config.piHoleRemote.blockingEnabled ? (
                  <button
                    type="button"
                    data-testid="pihole-remote-pause-btn"
                    onClick={() => onPausePiHoleRemote(remotePauseSelection)}
                    className="w-full py-2.5 px-4 rounded-full bg-[#FB7185] hover:bg-[#F43F5E] text-[#0B1528] text-xs font-bold cursor-pointer"
                  >
                    Sospendi DNS Casa ({remotePauseSelection === 60 ? '1h' : `${remotePauseSelection}m`})
                  </button>
                ) : (
                  <button
                    type="button"
                    data-testid="pihole-remote-resume-btn"
                    onClick={onResumePiHoleRemote}
                    className="w-full py-2.5 px-4 rounded-full bg-[#34D399] hover:bg-[#10B981] text-[#0B1528] text-xs font-bold cursor-pointer"
                  >
                    Riprendi DNS Casa ora
                  </button>
                )}
              </div>

              <div className="rounded-[20px] bg-[#F0F5FC] dark:bg-[#0E1B33] p-4 flex flex-col justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold text-[#0F1C2E] dark:text-white">
                    Manutenzione Server
                  </p>
                  <p className="text-[11px] text-[#4B6384] dark:text-[#A3BBE0] mt-0.5">
                    Endpoint REST: <span className="font-mono">/api/action/gravity</span> ·{' '}
                    <span className="font-mono">/api/action/restartdns</span>
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    data-testid="pihole-remote-gravity-btn"
                    onClick={() => onPiHoleRemoteMaintenance('gravity')}
                    className="inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-full border border-[#3B82F6]/50 bg-white dark:bg-[#142646] hover:bg-[#EDF4FC] dark:hover:bg-[#1E3764] text-xs font-semibold text-[#0F1C2E] dark:text-[#F1F5F9] cursor-pointer"
                  >
                    <RefreshCw className="w-3.5 h-3.5 text-[#3B82F6]" aria-hidden="true" />
                    <span>Aggiorna Gravity</span>
                  </button>
                  <button
                    type="button"
                    data-testid="pihole-remote-restart-btn"
                    onClick={() => onPiHoleRemoteMaintenance('restartdns')}
                    className="inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-full border border-[#3B82F6]/50 bg-white dark:bg-[#142646] hover:bg-[#EDF4FC] dark:hover:bg-[#1E3764] text-xs font-semibold text-[#0F1C2E] dark:text-[#F1F5F9] cursor-pointer"
                  >
                    <Server className="w-3.5 h-3.5 text-[#3B82F6]" aria-hidden="true" />
                    <span>Riavvia FTL DNS</span>
                  </button>
                </div>

                {config.piHoleRemote.lastActionMessage && (
                  <p
                    data-testid="pihole-remote-feedback"
                    className="text-[11px] text-[#047857] dark:text-[#6EE7B7] font-medium"
                  >
                    {config.piHoleRemote.lastActionMessage}
                  </p>
                )}
              </div>
            </div>
          </section>

          {/* Idea 03: Automazione Wi-Fi di Casa (Pi-hole) */}
          <section
            aria-label="Automazione Wi-Fi di Casa Pi-hole"
            data-testid="settings-wifi-automation-card"
            className="bg-white dark:bg-[#142646] rounded-[26px] p-5 sm:p-6 space-y-5"
          >
            <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <h2 className="text-base font-semibold text-[#0F1C2E] dark:text-[#F1F5F9]">
                    Automazione Wi-Fi di Casa (Pi-hole)
                  </h2>
                  <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[#E3ECF9] dark:bg-[#1E3764] text-[#1E3A8A] dark:text-[#C7DDFE]">
                    Zero GPS · LAN Probe
                  </span>
                </div>
                <p className="text-xs text-[#4B6384] dark:text-[#A3BBE0] max-w-2xl leading-relaxed">
                  Quando OnePlus 15 si collega al Wi-Fi di casa dove hai già Pi-hole, NextShield
                  sospende automaticamente lo Scudo locale per risparmiare batteria e riattiva subito
                  la protezione appena passi in 5G o su Wi-Fi esterni.
                </p>
              </div>

              <button
                type="button"
                role="switch"
                aria-checked={config.wifiAutomation.autoPauseOnHomeWifi}
                aria-label="Attiva pausa automatica su Wi-Fi di casa"
                onClick={() =>
                  onUpdateWifiAutomation({
                    autoPauseOnHomeWifi: !config.wifiAutomation.autoPauseOnHomeWifi
                  })
                }
                className={`relative w-14 h-8 rounded-full p-1 transition-colors shrink-0 cursor-pointer ${
                  config.wifiAutomation.autoPauseOnHomeWifi
                    ? 'bg-[#3B82F6]'
                    : 'bg-[#CBD8EC] dark:bg-[#1E3764]'
                }`}
              >
                <span
                  className={`block w-6 h-6 rounded-full transition-transform ${
                    config.wifiAutomation.autoPauseOnHomeWifi
                      ? 'translate-x-6 bg-[#C7DDFE]'
                      : 'translate-x-0 bg-white dark:bg-[#93B4E5]'
                  }`}
                />
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {(
                [
                  {
                    key: 'detectHomeByPiHoleLan',
                    title: 'Rilevamento LAN Pi-hole (zero GPS)',
                    desc: 'Verifica raggiungibilità del tuo Pi-hole su Wi-Fi senza permessi posizione'
                  },
                  {
                    key: 'autoSyncPiHoleOnReturn',
                    title: 'Auto-Sync Pi-hole al rientro',
                    desc: 'Scarica automaticamente liste e regole nuove quando torni sul Wi-Fi di casa'
                  }
                ] as const
              ).map((item) => {
                const active = config.wifiAutomation[item.key];
                return (
                  <button
                    key={item.key}
                    type="button"
                    role="switch"
                    aria-checked={active}
                    onClick={() => onUpdateWifiAutomation({ [item.key]: !active })}
                    className="p-3.5 rounded-[18px] bg-[#F0F5FC] dark:bg-[#1E3764] flex items-center justify-between gap-3 text-left cursor-pointer"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-[#0F1C2E] dark:text-[#F1F5F9]">
                        {item.title}
                      </p>
                      <p className="text-[11px] text-[#4B6384] dark:text-[#A3BBE0] mt-0.5">
                        {item.desc}
                      </p>
                    </div>
                    <span
                      className={`px-2.5 py-1 rounded-full text-[11px] font-semibold shrink-0 ${
                        active
                          ? 'bg-[#3B82F6] text-white'
                          : 'bg-white dark:bg-[#142646] text-[#4B6384] dark:text-[#A3BBE0]'
                      }`}
                    >
                      {active ? 'ON' : 'OFF'}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Multi-Select Saved Wi-Fi Networks Picker + Live Network Simulator */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-start">
              <div
                data-testid="saved-wifi-selector-box"
                className="p-4 rounded-[20px] bg-[#F0F5FC] dark:bg-[#1E3764] space-y-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <p className="text-xs font-semibold text-[#0F1C2E] dark:text-[#F1F5F9]">
                      Reti Wi-Fi di Casa ({config.wifiAutomation.trustedSsids.length} selezionate)
                    </p>
                    <p className="text-[11px] text-[#4B6384] dark:text-[#A3BBE0] mt-0.5">
                      Seleziona una o più reti salvate sullo smartphone.
                    </p>
                  </div>
                  <button
                    type="button"
                    data-testid="open-saved-wifi-picker-btn"
                    aria-expanded={wifiPickerOpen}
                    onClick={() => setWifiPickerOpen((prev) => !prev)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-full bg-[#3B82F6] hover:bg-[#2563EB] text-white whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Wifi className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{wifiPickerOpen ? 'Chiudi elenco' : 'Scegli reti Wi-Fi'}</span>
                    <ChevronDown
                      className={`w-3.5 h-3.5 transition-transform ${wifiPickerOpen ? 'rotate-180' : ''}`}
                      aria-hidden="true"
                    />
                  </button>
                </div>

                {/* Selected summary */}
                {config.wifiAutomation.trustedSsids.length > 0 ? (
                  <div className="text-xs text-[#334E73] dark:text-[#C7DDFE] font-mono leading-relaxed">
                    {config.wifiAutomation.trustedSsids.join(' · ')}
                  </div>
                ) : (
                  <p className="text-xs text-[#4B6384] dark:text-[#A3BBE0]">
                    Nessuna rete selezionata. Apri il selettore per sceglierne una o più.
                  </p>
                )}

                {wifiPickerOpen && (
                  <div
                    data-testid="saved-wifi-picker-list"
                    className="pt-2 space-y-2.5 border-t border-[#D3E0F4] dark:border-[#2B4675]"
                  >
                    {allSelectableWifiNetworks.length > 0 ? (
                      <>
                        <div className="relative">
                          <Search
                            className="w-3.5 h-3.5 text-[#52698A] dark:text-[#8EA9D4] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                            aria-hidden="true"
                          />
                          <input
                            type="search"
                            value={wifiSearchQuery}
                            onChange={(e) => setWifiSearchQuery(e.target.value)}
                            placeholder="Filtra reti Wi-Fi salvate..."
                            aria-label="Filtra reti Wi-Fi salvate"
                            className="w-full pl-8 pr-3 py-2 text-xs bg-white dark:bg-[#142646] rounded-full text-[#0F1C2E] dark:text-white placeholder:text-[#7D95B8] focus:outline-none focus:ring-2 focus:ring-[#3B82F6]"
                          />
                        </div>

                        <div className="space-y-1.5 max-h-60 overflow-y-auto pr-0.5">
                          {allSelectableWifiNetworks.map((net) => {
                            const checked = config.wifiAutomation.trustedSsids.includes(net.ssid);
                            return (
                              <button
                                key={net.ssid}
                                type="button"
                                role="checkbox"
                                aria-checked={checked}
                                onClick={() => handleToggleTrustedWifi(net.ssid)}
                                className={`w-full px-3 py-2.5 rounded-[14px] flex items-center justify-between gap-3 text-left transition-colors cursor-pointer ${
                                  checked
                                    ? 'bg-[#C7DDFE] dark:bg-[#234378] ring-1 ring-[#3B82F6]'
                                    : 'bg-white dark:bg-[#142646] hover:bg-[#E8F0FB] dark:hover:bg-[#193058]'
                                }`}
                              >
                                <div className="flex items-center gap-2.5 min-w-0">
                                  <span
                                    aria-hidden="true"
                                    className={`w-4 h-4 rounded-[5px] flex items-center justify-center shrink-0 transition-colors ${
                                      checked
                                        ? 'bg-[#3B82F6] text-white'
                                        : 'border border-[#8EA9D4] dark:border-[#4F6D9E] bg-transparent'
                                    }`}
                                  >
                                    {checked && <Check className="w-3 h-3" />}
                                  </span>
                                  <div className="min-w-0">
                                    <p
                                      className={`text-xs font-mono font-semibold break-all leading-snug ${
                                        checked
                                          ? 'text-[#0B1528] dark:text-white'
                                          : 'text-[#0F1C2E] dark:text-[#F1F5F9]'
                                      }`}
                                    >
                                      {net.ssid}
                                    </p>
                                    <p
                                      className={`text-[11px] break-words leading-snug ${
                                        checked
                                          ? 'text-[#1E3A5F] dark:text-[#C7DDFE]'
                                          : 'text-[#4B6384] dark:text-[#A3BBE0]'
                                      }`}
                                    >
                                      {net.band} · {net.security}
                                      {net.hasPiHoleLan ? ' · Pi-hole LAN' : ''}
                                    </p>
                                  </div>
                                </div>
                                {net.isConnected && (
                                  <span className="text-[10px] font-semibold text-[#047857] dark:text-[#6EE7B7] shrink-0">
                                    Attuale
                                  </span>
                                )}
                              </button>
                            );
                          })}
                        </div>
                      </>
                    ) : (
                      <p className="text-[11px] text-[#4B6384] dark:text-[#A3BBE0] leading-relaxed">
                        Nessun SSID fisso configurato: su Android il rilevamento LAN Pi-hole riconosce casa automaticamente senza dover inserire reti, oppure puoi aggiungere il tuo SSID qui sotto.
                      </p>
                    )}

                    <div className="pt-1">
                      {!showManualSsidForm && allSelectableWifiNetworks.length > 0 ? (
                        <button
                          type="button"
                          onClick={() => setShowManualSsidForm(true)}
                          className="inline-flex items-center gap-1 text-[11px] font-medium text-[#2563EB] dark:text-[#93C5FD] hover:underline cursor-pointer"
                        >
                          <Plus className="w-3 h-3" aria-hidden="true" />
                          Aggiungi SSID Wi-Fi di casa
                        </button>
                      ) : (
                        <form onSubmit={handleAddTrustedSsid} className="flex gap-2">
                          <input
                            type="text"
                            value={newSsidInput}
                            onChange={(e) => setNewSsidInput(e.target.value)}
                            placeholder="Nome SSID Wi-Fi di casa"
                            aria-label="Nome SSID Wi-Fi di casa"
                            className="flex-1 px-3 py-1.5 text-xs font-mono bg-white dark:bg-[#142646] rounded-full text-[#0F1C2E] dark:text-white placeholder:text-[#7D95B8] focus:outline-none focus:ring-2 focus:ring-[#3B82F6]"
                          />
                          <button
                            type="submit"
                            className="px-3 py-1.5 text-xs font-semibold rounded-full bg-[#3B82F6] text-white cursor-pointer"
                          >
                            Salva
                          </button>
                        </form>
                      )}
                    </div>
                  </div>
                )}
              </div>

              <div className="p-4 rounded-[20px] bg-[#0B1528] text-[#DCEAFE] space-y-3">
                <p className="text-xs font-semibold text-[#93C5FD]">
                  Simulatore Cambio Rete Live · {wifiState.networkLabel}
                </p>
                <p className="text-[11px] text-[#B8CCE8]">{wifiState.statusDetail}</p>
                <div className="flex flex-wrap gap-1.5">
                  {(
                    [
                      { id: 'cellular_5g', label: 'Rete 5G' },
                      {
                        id: 'home_wifi',
                        label: config.wifiAutomation.trustedSsids[0] ?? 'Wi-Fi Casa'
                      },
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
                      className={`px-3 py-1.5 text-xs font-semibold rounded-full cursor-pointer ${
                        config.wifiAutomation.simulatedNetwork === net.id
                          ? 'bg-[#C7DDFE] text-[#0B1528]'
                          : 'bg-[#142646] text-[#A3BBE0] hover:text-white'
                      }`}
                    >
                      {net.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </section>
        </div>
      )}

      {/* SUB-TAB 2: CENTRO IMPORTAZIONE, BACKUP COMPLETO & SICUREZZA DNS */}
      {activeTab === 'import' && (
        <div className="space-y-6">
          {/* Idea 05: Backup & Ripristino Completo + Controllo Sicurezza DNS */}
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-5 items-start">
            <section
              aria-label="Backup e ripristino completo NextShield"
              data-testid="full-backup-card"
              className="bg-white dark:bg-[#142646] rounded-[26px] p-5 sm:p-6 space-y-4"
            >
              <div className="space-y-1">
                <h2 className="text-base font-semibold text-[#0F1C2E] dark:text-[#F1F5F9]">
                  Backup &amp; Ripristino Completo (.json)
                </h2>
                <p className="text-xs text-[#4B6384] dark:text-[#A3BBE0] leading-relaxed">
                  Esporta o ripristina in 1 tap tutto il profilo NextShield per cambio smartphone o
                  reinstallazione pulita.
                </p>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div className="rounded-[16px] bg-[#E8F0FB] dark:bg-[#1E3764] px-3.5 py-2.5">
                  <p className="font-mono text-sm font-bold text-[#0F1C2E] dark:text-[#F1F5F9]">
                    {config.sources.length}
                  </p>
                  <p className="text-[11px] text-[#4B6384] dark:text-[#A3BBE0]">Sorgenti hosts</p>
                </div>
                <div className="rounded-[16px] bg-[#E8F0FB] dark:bg-[#1E3764] px-3.5 py-2.5">
                  <p className="font-mono text-sm font-bold text-[#0F1C2E] dark:text-[#F1F5F9]">
                    {config.blacklist.length} / {config.whitelist.length}
                  </p>
                  <p className="text-[11px] text-[#4B6384] dark:text-[#A3BBE0]">
                    Wildcard &amp; Consentiti
                  </p>
                </div>
                <div className="rounded-[16px] bg-[#E8F0FB] dark:bg-[#1E3764] px-3.5 py-2.5">
                  <p className="font-mono text-sm font-bold text-[#0F1C2E] dark:text-[#F1F5F9]">
                    {config.apps.filter((a) => a.bypassed).length} bypass
                  </p>
                  <p className="text-[11px] text-[#4B6384] dark:text-[#A3BBE0]">App Split Tunnel</p>
                </div>
                <div className="rounded-[16px] bg-[#E8F0FB] dark:bg-[#1E3764] px-3.5 py-2.5">
                  <p className="font-mono text-sm font-bold text-[#0F1C2E] dark:text-[#F1F5F9]">
                    {config.wifiAutomation.trustedSsids.length} Wi-Fi
                  </p>
                  <p className="text-[11px] text-[#4B6384] dark:text-[#A3BBE0]">
                    Split Tunnel &amp; Casa
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap gap-2.5">
                <button
                  type="button"
                  onClick={onExportFullBackup}
                  className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold rounded-full bg-[#3B82F6] hover:bg-[#2563EB] text-white cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" aria-hidden="true" />
                  Esporta backup (.json)
                </button>

                <input
                  ref={fullBackupInputRef}
                  type="file"
                  accept=".json"
                  onChange={handleRestoreBackupFile}
                  className="hidden"
                  aria-label="Ripristina backup completo NextShield JSON"
                />
                <button
                  type="button"
                  onClick={() => fullBackupInputRef.current?.click()}
                  className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold rounded-full bg-[#C7DDFE] hover:bg-[#B2D1FD] text-[#0B1528] cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                  Ripristina da file (.json)
                </button>
              </div>

              {restoreFeedback && (
                <p className="text-xs font-medium text-[#047857] dark:text-[#6EE7B7]">
                  {restoreFeedback}
                </p>
              )}
            </section>

            <section
              aria-label="Controllo sicurezza DNS DoH e IPv6"
              data-testid="dns-security-audit-card"
              className="bg-white dark:bg-[#142646] rounded-[26px] p-5 sm:p-6 space-y-4"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="space-y-1">
                  <h2 className="text-base font-semibold text-[#0F1C2E] dark:text-[#F1F5F9]">
                    Controllo Sicurezza DNS (DoQ / DoH / IPv6)
                  </h2>
                  <p className="text-xs text-[#4B6384] dark:text-[#A3BBE0]">
                    Verifica crittografia DoQ/DoH, assenza di leak IPv6 su 5G e regole Wildcard.
                  </p>
                </div>
                <button
                  type="button"
                  data-testid="run-dns-security-audit-btn"
                  onClick={() => setDnsAuditResult(runDnsSecurityAudit(config))}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-full bg-[#C7DDFE] hover:bg-[#B2D1FD] text-[#0B1528] whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                  Esegui test
                </button>
              </div>

              {dnsAuditResult ? (
                <div className="space-y-2">
                  <div className="flex items-center justify-between rounded-2xl bg-[#0B1528] px-4 py-2.5 text-xs text-white">
                    <span className="font-semibold">
                      Punteggio sicurezza: {dnsAuditResult.score}/100
                    </span>
                    <span className="font-mono text-[#6EE7B7]">
                      DoH {dnsAuditResult.estimatedLatencyMs} ms ·{' '}
                      {dnsAuditResult.ipv6Protected ? 'IPv6 Protetto' : 'IPv6 Off'}
                    </span>
                  </div>
                  {dnsAuditResult.checks.map((chk) => (
                    <div
                      key={chk.id}
                      className="rounded-2xl bg-[#F0F5FC] dark:bg-[#1E3764] px-3.5 py-2.5 flex items-start justify-between gap-2 text-xs"
                    >
                      <div className="min-w-0">
                        <p className="font-semibold text-[#0F1C2E] dark:text-white">{chk.label}</p>
                        <p className="text-[11px] text-[#4B6384] dark:text-[#A3BBE0] mt-0.5">
                          {chk.detail}
                        </p>
                      </div>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-semibold shrink-0 ${
                          chk.status === 'ok'
                            ? 'bg-[#D1FAE5] dark:bg-[#0E3335] text-[#047857] dark:text-[#6EE7B7]'
                            : 'bg-[#FFE4E6] dark:bg-[#3A1B2E] text-[#BE123C] dark:text-[#FDA4AF]'
                        }`}
                      >
                        {chk.status === 'ok' ? 'OK' : 'Avviso'}
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="rounded-2xl bg-[#F0F5FC] dark:bg-[#1E3764] p-4 text-xs text-[#4B6384] dark:text-[#A3BBE0]">
                  Premi <strong>Esegui test</strong> per controllare DoH, leak IPv6 Dual-Stack e
                  copertura Wildcard.
                </div>
              )}
            </section>
          </div>
          <section
            aria-label="Importa liste da AdAway o Pi-hole"
            className="bg-white dark:bg-[#142646] rounded-[26px] p-5 sm:p-6 space-y-5"
          >
            <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-4">
              <div>
                <h2 className="text-base font-semibold text-[#0F1C2E] dark:text-[#F1F5F9]">
                  Centro Importazione AdAway &amp; Pi-hole
                </h2>
                <p className="mt-1 text-xs text-[#4B6384] dark:text-[#A3BBE0] max-w-2xl leading-relaxed">
                  Carica un file locale o incolla il contenuto: rileviamo automaticamente backup
                  AdAway (<code className="font-mono">.json</code>), Pi-hole Teleporter /{' '}
                  <code className="font-mono">adlists.list</code> /{' '}
                  <code className="font-mono">custom.list</code>, regole AdBlock (
                  <code className="font-mono">||dominio^</code>) e file hosts standard.
                </p>
              </div>

              <div
                role="group"
                aria-label="Strategia di importazione"
                className="inline-flex p-1 rounded-full bg-[#E3ECF9] dark:bg-[#0B1528] shrink-0"
              >
                <button
                  type="button"
                  onClick={() => setImportStrategy('merge')}
                  className={`px-3.5 py-1.5 text-xs font-semibold rounded-full cursor-pointer ${
                    importStrategy === 'merge'
                      ? 'bg-[#C7DDFE] text-[#0B1528]'
                      : 'text-[#4B6384] dark:text-[#A3BBE0]'
                  }`}
                >
                  Unisci (Merge)
                </button>
                <button
                  type="button"
                  onClick={() => setImportStrategy('replace')}
                  className={`px-3.5 py-1.5 text-xs font-semibold rounded-full cursor-pointer ${
                    importStrategy === 'replace'
                      ? 'bg-[#C7DDFE] text-[#0B1528]'
                      : 'text-[#4B6384] dark:text-[#A3BBE0]'
                  }`}
                >
                  Sostituisci
                </button>
              </div>
            </div>

            {/* File Picker + Sample Loaders */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <input
                ref={fileInputRef}
                type="file"
                accept=".json,.txt,.list,.hosts,.conf"
                onChange={handleImportFileChange}
                className="hidden"
                aria-label="Seleziona file AdAway o Pi-hole"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="flex items-center justify-center gap-2 px-4 py-3 rounded-2xl bg-[#3B82F6] hover:bg-[#2563EB] text-white text-xs font-semibold transition-colors cursor-pointer"
              >
                <Upload className="w-4 h-4" aria-hidden="true" />
                {importFilename ? `File: ${importFilename}` : 'Scegli file (.json / .list / .txt)'}
              </button>

              <button
                type="button"
                onClick={() => {
                  setImportText(SAMPLE_ADAWAY_JSON);
                  setImportFilename('adaway-backup-esempio.json');
                  setImportFeedback(null);
                }}
                className="flex items-center justify-center gap-2 px-4 py-3 rounded-2xl bg-[#F0F5FC] dark:bg-[#1E3764] hover:bg-[#E3ECF9] dark:hover:bg-[#27467C] text-[#0F1C2E] dark:text-[#F1F5F9] text-xs font-semibold transition-colors cursor-pointer"
              >
                <FileJson className="w-4 h-4 text-[#3B82F6] dark:text-[#93C5FD]" aria-hidden="true" />
                Carica esempio AdAway .json
              </button>

              <button
                type="button"
                onClick={() => {
                  setImportText(SAMPLE_PIHOLE_TEXT);
                  setImportFilename('pihole-adlists-esempio.list');
                  setImportFeedback(null);
                }}
                className="flex items-center justify-center gap-2 px-4 py-3 rounded-2xl bg-[#F0F5FC] dark:bg-[#1E3764] hover:bg-[#E3ECF9] dark:hover:bg-[#27467C] text-[#0F1C2E] dark:text-[#F1F5F9] text-xs font-semibold transition-colors cursor-pointer"
              >
                <Server className="w-4 h-4 text-[#3B82F6] dark:text-[#93C5FD]" aria-hidden="true" />
                Carica esempio Pi-hole
              </button>
            </div>

            {/* Paste Textarea */}
            <div>
              <label
                htmlFor="settings-import-textarea"
                className="block text-xs font-medium text-[#4B6384] dark:text-[#A3BBE0] mb-1.5"
              >
                Contenuto backup AdAway JSON, Pi-hole Teleporter / adlists.list o hosts
              </label>
              <textarea
                id="settings-import-textarea"
                rows={6}
                value={importText}
                onChange={(e) => {
                  setImportText(e.target.value);
                  setImportFeedback(null);
                }}
                placeholder={`Incolla qui:\n• Backup JSON AdAway (sources / blocked / allowed / redirected)\n• Pi-hole adlists.list (https://v.firebog.net/hosts/...)\n• Pi-hole Teleporter JSON o custom.list (192.168.1.10 pihole.home.arpa)\n• Regole AdBlock (||ads.example.com^) o hosts (0.0.0.0 tracker.example.com)`}
                className="w-full p-4 text-xs font-mono leading-relaxed bg-[#F0F5FC] dark:bg-[#0B1528] rounded-[18px] text-[#0F1C2E] dark:text-[#E2EEFF] placeholder:text-[#7D95B8] focus:outline-none focus:ring-2 focus:ring-[#3B82F6]"
              />
            </div>

            {/* Live Diff Preview */}
            {parsedImport && importDiff && (
              <div
                data-testid="import-diff-preview"
                className="rounded-[20px] bg-[#F0F5FC] dark:bg-[#1E3764] p-4 space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-xs font-semibold text-[#0F1C2E] dark:text-[#F1F5F9]">
                      Formato rilevato: {parsedImport.formatLabel}
                    </p>
                    <p className="text-[11px] text-[#4B6384] dark:text-[#A3BBE0]">
                      Modalità:{' '}
                      {importStrategy === 'merge'
                        ? 'Unisci senza duplicati'
                        : 'Sostituisci le sezioni presenti'}{' '}
                      · {importDiff.duplicatesSkipped} duplicati ignorati
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={handleConfirmImport}
                    disabled={
                      parsedImport.sources.length +
                        parsedImport.blocked.length +
                        parsedImport.allowed.length +
                        parsedImport.redirections.length ===
                      0
                    }
                    className="px-5 py-2 text-xs font-semibold rounded-full bg-[#3B82F6] hover:bg-[#2563EB] disabled:opacity-50 text-white transition-colors cursor-pointer"
                  >
                    Conferma importazione
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-center">
                  <div className="rounded-2xl bg-white dark:bg-[#142646] p-3">
                    <p className="font-mono text-base font-bold tabular-nums text-[#0F1C2E] dark:text-white">
                      +{importDiff.newSources}
                    </p>
                    <p className="text-[11px] text-[#4B6384] dark:text-[#A3BBE0]">Sorgenti URL</p>
                  </div>
                  <div className="rounded-2xl bg-white dark:bg-[#142646] p-3">
                    <p className="font-mono text-base font-bold tabular-nums text-[#0F1C2E] dark:text-white">
                      +{importDiff.newBlocked}
                    </p>
                    <p className="text-[11px] text-[#4B6384] dark:text-[#A3BBE0]">Domini bloccati</p>
                  </div>
                  <div className="rounded-2xl bg-white dark:bg-[#142646] p-3">
                    <p className="font-mono text-base font-bold tabular-nums text-[#0F1C2E] dark:text-white">
                      +{importDiff.newAllowed}
                    </p>
                    <p className="text-[11px] text-[#4B6384] dark:text-[#A3BBE0]">Consentiti</p>
                  </div>
                </div>
              </div>
            )}

            {importFeedback && (
              <div className="flex items-center gap-2 rounded-2xl bg-[#10B981]/15 px-4 py-3 text-xs font-medium text-[#047857] dark:text-[#6EE7B7]">
                <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{importFeedback}</span>
              </div>
            )}
          </section>

          {/* Curated 1-Tap Catalog */}
          <section
            aria-label="Catalogo rapido liste Pi-hole e AdAway"
            className="bg-white dark:bg-[#142646] rounded-[26px] p-5 sm:p-6 space-y-4"
          >
            <div>
              <h2 className="text-base font-semibold text-[#0F1C2E] dark:text-[#F1F5F9]">
                Catalogo rapido 1-Tap (Pi-hole · Firebog · OISD · AdAway)
              </h2>
              <p className="mt-0.5 text-xs text-[#4B6384] dark:text-[#A3BBE0]">
                Aggiungi le liste più usate su Pi-hole e AdAway con un solo tocco.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {CURATED_IMPORT_CATALOG.map((preset) => {
                const alreadyAdded = existingUrls.has(preset.url.trim().toLowerCase());
                return (
                  <div
                    key={preset.id}
                    className="rounded-[20px] bg-[#F0F5FC] dark:bg-[#1E3764] p-4 flex flex-col justify-between gap-3"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-semibold text-[#0F1C2E] dark:text-[#F1F5F9]">
                          {preset.label}
                        </span>
                        <span className="px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-white dark:bg-[#142646] text-[#2563EB] dark:text-[#93C5FD] shrink-0">
                          {preset.ecosystem}
                        </span>
                      </div>
                      <p className="text-xs text-[#4B6384] dark:text-[#A3BBE0] leading-relaxed">
                        {preset.description}
                      </p>
                      <p className="font-mono text-[11px] text-[#3B5578] dark:text-[#8FB0DE] break-all leading-snug">
                        {preset.entryCount.toLocaleString('it-IT')} domini · {preset.url}
                      </p>
                    </div>

                    <button
                      type="button"
                      disabled={alreadyAdded}
                      onClick={() => handleImportCatalogPreset(preset)}
                      className={`self-start px-4 py-1.5 text-xs font-semibold rounded-full transition-colors cursor-pointer ${
                        alreadyAdded
                          ? 'bg-white dark:bg-[#142646] text-[#059669] dark:text-[#6EE7B7] cursor-default'
                          : 'bg-[#C7DDFE] hover:bg-[#B2D1FD] text-[#0B1528]'
                      }`}
                    >
                      {alreadyAdded ? 'Già presente' : '+ Aggiungi lista'}
                    </button>
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      )}

      {/* SUB-TAB 2: DOQ BENCHMARK & PULIZIA LINK / ANTI-CNAME */}
      {activeTab === 'dns_privacy' && (
        <DoqAndPrivacyToolsView
          config={config}
          onChangeUpstreamDns={onChangeUpstreamDns}
          onUpdateUpstreamBenchmark={onUpdateUpstreamBenchmark}
          onUpdateLinkCleaner={onUpdateLinkCleaner}
          onToggleCnameHostWhitelist={onToggleCnameHostWhitelist}
          onUpdateProDns={onUpdateProDns}
          onNotify={onNotify}
        />
      )}

      {/* SUB-TAB: FAMIGLIA & CLONE QR CIFRATO AES-256 (Idea 04) */}
      {activeTab === 'family_qr' && (
        <FamilyQrZeroScamCard
          config={config}
          onUpdateFamilyQr={onUpdateFamilyQr}
          onApplyFamilyPreset={onApplyFamilyPreset}
          onImportDecryptedProfile={onImportDecryptedFamilyProfile}
          onNotify={onNotify}
        />
      )}

      {/* SUB-TAB 3: COLOROS 16 & DNS */}
      {activeTab === 'coloros' && (
        <ColorOsCompatView
          config={config}
          onUpdateColorOs={onUpdateColorOs}
          onChangeUpstreamDns={onChangeUpstreamDns}
          onChangeDnsBlockResponse={onChangeDnsBlockResponse}
          onUpdateVpnCoexistence={onUpdateVpnCoexistence}
          onUpdateCosmeticFilter={onUpdateCosmeticFilter}
          onToggleColorOsTelemetryModule={onToggleColorOsTelemetryModule}
          onDownloadPac={onDownloadPac}
          onNotify={onNotify}
        />
      )}
    </div>
  );
};
