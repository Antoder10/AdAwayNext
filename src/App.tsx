import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Download, Menu, Moon, Shield, Smartphone, Sun, X } from 'lucide-react';
import { AndroidProjectView } from './components/AndroidProjectView';
import { AppsSplitTunnelView } from './components/AppsSplitTunnelView';
import { ListsView } from './components/ListsView';
import {
  MockupProposalView,
  SAPPHIRE_UI_PROPOSALS,
  type MockupConceptId
} from './components/MockupProposalView';
import { OnePlusPhonePreview, type PhonePreviewMode } from './components/OnePlusPhonePreview';
import { OverviewView } from './components/OverviewView';
import { SettingsView, type SettingsSubTab } from './components/SettingsView';
import { generateAndroidProject } from './engine/androidProjectGenerator';
import { DEFAULT_CONFIG, SIMULATED_TRAFFIC_SEEDS } from './engine/defaults';
import { evaluateDomain, generatePacScript } from './engine/filterEngine';
import {
  applyImportBundle,
  previewImportDiff,
  type ImportMergeStrategy,
  type ParsedImportBundle
} from './engine/listImporter';
import { buildPiHoleStudioPreviewBundle } from './engine/piholeSync';
import type {
  AdAwayConfig,
  AppCategory,
  ColorOsSettings,
  DnsBlockResponse,
  EngineMode,
  PiHoleSyncSettings,
  TrafficLogEntry,
  UpstreamDnsId,
  WifiAutomationSettings
} from './engine/types';
import { buildZipArchive } from './engine/zipBuilder';

type NavSection = 'overview' | 'lists' | 'apps' | 'settings' | 'android' | 'mockup';

const STORAGE_KEY = 'adaway-next-config-v1';
const THEME_STORAGE_KEY = 'adaway-next-theme-v2';

const DEFAULT_MOCKUP_URL = SAPPHIRE_UI_PROPOSALS[0].url;

const PRIMARY_NAV_ITEMS: { id: Exclude<NavSection, 'mockup'>; label: string }[] = [
  { id: 'overview', label: 'Panoramica' },
  { id: 'lists', label: 'Liste' },
  { id: 'apps', label: 'Split Tunnel' },
  { id: 'settings', label: 'Impostazioni' },
  { id: 'android', label: 'Progetto CI' }
];

function loadInitialConfig(): AdAwayConfig {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_CONFIG;
    const parsed = JSON.parse(raw) as Partial<AdAwayConfig>;
    return {
      ...DEFAULT_CONFIG,
      ...parsed,
      colorOs: {
        ...DEFAULT_CONFIG.colorOs,
        ...(parsed.colorOs ?? {})
      },
      piHoleSync: {
        ...DEFAULT_CONFIG.piHoleSync,
        ...(parsed.piHoleSync ?? {})
      },
      wifiAutomation: {
        ...DEFAULT_CONFIG.wifiAutomation,
        ...(parsed.wifiAutomation ?? {})
      }
    };
  } catch {
    return DEFAULT_CONFIG;
  }
}

function formatTimeOffset(secondsAgo: number): string {
  const date = new Date(Date.now() - secondsAgo * 1000);
  return date.toTimeString().slice(0, 8);
}

function buildInitialLogs(config: AdAwayConfig): TrafficLogEntry[] {
  return SIMULATED_TRAFFIC_SEEDS.slice(0, 8).map((seed, index) => {
    const res = evaluateDomain(seed.domain, config, seed.packageName);
    return {
      id: `seed-${index}`,
      timestamp: formatTimeOffset((index + 1) * 14),
      domain: seed.domain,
      packageName: seed.packageName,
      appName: seed.appName,
      protocol: seed.protocol,
      verdict: res.verdict,
      reason: res.reason,
      resolvedIp: res.resolvedIp,
      latencyMs: res.latencyMs
    };
  });
}

function triggerFileDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export default function App() {
  const [config, setConfig] = useState<AdAwayConfig>(() => loadInitialConfig());
  const [activeNav, setActiveNav] = useState<NavSection>('overview');
  const [phonePreviewMode, setPhonePreviewMode] = useState<PhonePreviewMode>('live');
  const [selectedConcept, setSelectedConcept] = useState<MockupConceptId>('idea01');
  const [activeMockupPhoneUrl, setActiveMockupPhoneUrl] = useState<string>(DEFAULT_MOCKUP_URL);
  const [settingsSubTab, setSettingsSubTab] = useState<SettingsSubTab>('pihole');
  const [settingsViewKey, setSettingsViewKey] = useState<number>(0);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [phoneDrawerOpen, setPhoneDrawerOpen] = useState(false);
  const [logs, setLogs] = useState<TrafficLogEntry[]>(() => buildInitialLogs(loadInitialConfig()));
  const [toast, setToast] = useState<string | null>(null);
  const [isDark, setIsDark] = useState<boolean>(() => {
    try {
      const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
      return saved ? saved === 'dark' : true;
    } catch {
      return true;
    }
  });

  const simCursorRef = useRef<number>(8);
  const toastTimerRef = useRef<number | null>(null);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', isDark);
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, isDark ? 'dark' : 'light');
    } catch {
      // Ignore storage quota errors
    }
  }, [isDark]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(config));
    } catch {
      // Ignore storage quota errors
    }
  }, [config]);

  const showToast = useCallback((message: string) => {
    setToast(message);
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => setToast(null), 3400);
  }, []);

  const navigateTo = (section: NavSection, subTab?: SettingsSubTab) => {
    setActiveNav(section);
    if (section !== 'mockup') {
      setPhonePreviewMode('live');
    }
    if (section === 'settings' && subTab) {
      setSettingsSubTab(subTab);
      setSettingsViewKey((k) => k + 1);
    }
    setMobileMenuOpen(false);
  };

  const reevaluateLogs = useCallback((nextConfig: AdAwayConfig) => {
    setLogs((prev) =>
      prev.map((entry) => {
        const res = evaluateDomain(entry.domain, nextConfig, entry.packageName);
        return {
          ...entry,
          verdict: res.verdict,
          reason: res.reason,
          resolvedIp: res.resolvedIp,
          latencyMs: res.latencyMs
        };
      })
    );
  }, []);

  const updateConfigAndLogs = useCallback(
    (updater: (prev: AdAwayConfig) => AdAwayConfig) => {
      setConfig((prev) => {
        const next = updater(prev);
        reevaluateLogs(next);
        return next;
      });
    },
    [reevaluateLogs]
  );

  const handleToggleProtection = () => {
    updateConfigAndLogs((prev) => ({
      ...prev,
      protectionEnabled: !prev.protectionEnabled
    }));
  };

  const handleChangeEngineMode = (mode: EngineMode) => {
    updateConfigAndLogs((prev) => ({ ...prev, engineMode: mode }));
    showToast(
      mode === 'vpn'
        ? 'Motore impostato su VPN Locale (VpnService API 36).'
        : `Motore impostato su Proxy Locale (127.0.0.1:${config.colorOs.proxyPort}).`
    );
  };

  const handleSimulatePacket = () => {
    const seed = SIMULATED_TRAFFIC_SEEDS[simCursorRef.current % SIMULATED_TRAFFIC_SEEDS.length];
    simCursorRef.current += 1;
    const evaluation = evaluateDomain(seed.domain, config, seed.packageName);
    const entry: TrafficLogEntry = {
      id: `sim-${Date.now()}-${simCursorRef.current}`,
      timestamp: new Date().toTimeString().slice(0, 8),
      domain: seed.domain,
      packageName: seed.packageName,
      appName: seed.appName,
      protocol: config.engineMode === 'proxy' ? 'HTTP-CONNECT' : seed.protocol,
      verdict: evaluation.verdict,
      reason: evaluation.reason,
      resolvedIp: evaluation.resolvedIp,
      latencyMs: evaluation.latencyMs
    };
    setLogs((prev) => [entry, ...prev].slice(0, 60));
  };

  const handleClearLogs = () => {
    setLogs([]);
    showToast('Registro traffico svuotato.');
  };

  const handleAddRule = (list: 'blacklist' | 'whitelist', host: string, note?: string) => {
    const exists = config[list].some((r) => r.host === host);
    if (exists) {
      showToast(`${host} è già presente nella lista.`);
      return;
    }
    const today = new Date().toISOString().slice(0, 10);
    updateConfigAndLogs((prev) => ({
      ...prev,
      [list]: [
        {
          id: `${list}-${Date.now()}`,
          host,
          note,
          addedAt: today
        },
        ...prev[list]
      ]
    }));
    showToast(
      list === 'whitelist'
        ? `${host} aggiunto alla Lista Consentiti.`
        : `${host} aggiunto alla Lista Bloccati.`
    );
  };

  const handleDeleteRule = (list: 'blacklist' | 'whitelist', id: string) => {
    updateConfigAndLogs((prev) => ({
      ...prev,
      [list]: prev[list].filter((r) => r.id !== id)
    }));
  };

  const handleToggleSource = (sourceId: string) => {
    updateConfigAndLogs((prev) => ({
      ...prev,
      sources: prev.sources.map((s) => (s.id === sourceId ? { ...s, enabled: !s.enabled } : s))
    }));
  };

  const handleAddSource = (label: string, url: string) => {
    const now = new Date().toISOString().slice(0, 16).replace('T', ' ');
    updateConfigAndLogs((prev) => ({
      ...prev,
      sources: [
        ...prev.sources,
        {
          id: `src-${Date.now()}`,
          label,
          url,
          category: 'Personalizzata',
          enabled: true,
          entryCount: 4200,
          lastUpdated: now,
          sampleDomains: []
        }
      ]
    }));
    showToast(`Sorgente "${label}" aggiunta e attivata.`);
  };

  const handleDeleteSource = (sourceId: string) => {
    updateConfigAndLogs((prev) => ({
      ...prev,
      sources: prev.sources.filter((s) => s.id !== sourceId)
    }));
  };

  const handleSyncSources = () => {
    const now = new Date().toISOString().slice(0, 16).replace('T', ' ');
    updateConfigAndLogs((prev) => ({
      ...prev,
      sources: prev.sources.map((s) => (s.enabled ? { ...s, lastUpdated: now } : s))
    }));
    showToast('Liste hosts aggiornate e ricompilate con successo.');
  };

  const handleAddRedirection = (host: string, ip: string) => {
    const today = new Date().toISOString().slice(0, 10);
    updateConfigAndLogs((prev) => ({
      ...prev,
      redirections: [{ id: `rd-${Date.now()}`, host, ip, addedAt: today }, ...prev.redirections]
    }));
    showToast(`Reindirizzamento ${host} → ${ip} salvato.`);
  };

  const handleDeleteRedirection = (id: string) => {
    updateConfigAndLogs((prev) => ({
      ...prev,
      redirections: prev.redirections.filter((r) => r.id !== id)
    }));
  };

  const handleApplyImportBundle = (
    bundle: ParsedImportBundle,
    strategy: ImportMergeStrategy
  ) => {
    const diff = previewImportDiff(config, bundle, strategy);
    updateConfigAndLogs((prev) => applyImportBundle(prev, bundle, strategy));
    const parts: string[] = [];
    if (diff.newSources > 0) parts.push(`+${diff.newSources} sorgenti`);
    if (diff.newBlocked > 0) parts.push(`+${diff.newBlocked} bloccati`);
    if (diff.newAllowed > 0) parts.push(`+${diff.newAllowed} consentiti`);
    if (diff.newRedirections > 0) parts.push(`+${diff.newRedirections} redirect`);
    const summary = parts.length > 0 ? parts.join(', ') : 'nessuna nuova voce';
    showToast(
      `Importazione (${strategy === 'merge' ? 'Unisci' : 'Sostituisci'}) completata: ${summary}.`
    );
  };

  const handleUpdatePiHoleSync = (patch: Partial<PiHoleSyncSettings>) => {
    updateConfigAndLogs((prev) => ({
      ...prev,
      piHoleSync: { ...prev.piHoleSync, ...patch }
    }));
  };

  const handleUpdateWifiAutomation = (patch: Partial<WifiAutomationSettings>) => {
    const nextAuto: WifiAutomationSettings = { ...config.wifiAutomation, ...patch };
    updateConfigAndLogs((prev) => ({
      ...prev,
      wifiAutomation: { ...prev.wifiAutomation, ...patch }
    }));

    if (patch.simulatedNetwork === 'home_wifi') {
      const ssid = nextAuto.trustedSsids[0] ?? 'Wi-Fi Casa';
      if (nextAuto.autoPauseOnHomeWifi && !nextAuto.overrideForceShieldOnHomeWifi) {
        showToast(
          nextAuto.autoSyncPiHoleOnReturn
            ? `Connesso a ${ssid}: scudo locale in pausa (Pi-hole LAN attivo) + sync liste pronto.`
            : `Connesso a ${ssid}: scudo locale in pausa (Pi-hole LAN attivo).`
        );
      } else {
        showToast(`Connesso a ${ssid}.`);
      }
    } else if (patch.simulatedNetwork === 'cellular_5g') {
      showToast('Rete 5G rilevata: Scudo DNS locale riattivato automaticamente.');
    } else if (patch.simulatedNetwork === 'public_wifi') {
      showToast('Wi-Fi esterno rilevato: Scudo DNS locale attivo con protezione DoH.');
    } else if (patch.overrideForceShieldOnHomeWifi === true) {
      showToast('Scudo locale forzato attivo anche sul Wi-Fi di casa.');
    } else if (patch.overrideForceShieldOnHomeWifi === false && nextAuto.simulatedNetwork === 'home_wifi') {
      showToast('Auto-pausa Pi-hole LAN ripristinata sul Wi-Fi di casa.');
    }
  };

  const handleRestoreFullBackup = (restored: AdAwayConfig, summary: string) => {
    setConfig(restored);
    reevaluateLogs(restored);
    showToast(`Backup completo ripristinato: ${summary}.`);
  };

  const handleSyncFromPiHoleNow = () => {
    const now = new Date().toISOString().slice(0, 16).replace('T', ' ');
    const bundle = buildPiHoleStudioPreviewBundle(config.piHoleSync);
    const diff = previewImportDiff(config, bundle, config.piHoleSync.mergeStrategy);
    const parts: string[] = [];
    if (diff.newSources > 0) parts.push(`+${diff.newSources} adlist`);
    if (diff.newBlocked > 0) parts.push(`+${diff.newBlocked} bloccati`);
    if (diff.newAllowed > 0) parts.push(`+${diff.newAllowed} consentiti`);
    const summaryText = parts.length > 0 ? parts.join(', ') : 'tutto già sincronizzato';

    updateConfigAndLogs((prev) => {
      const merged = applyImportBundle(prev, bundle, prev.piHoleSync.mergeStrategy);
      return {
        ...merged,
        piHoleSync: {
          ...merged.piHoleSync,
          lastSyncedAt: now,
          lastSyncSummary: summaryText
        }
      };
    });
    showToast(`Sync Pi-hole (${config.piHoleSync.apiVersion.toUpperCase()}) completato: ${summaryText}.`);
  };

  const handleToggleAppBypass = (packageName: string) => {
    updateConfigAndLogs((prev) => ({
      ...prev,
      apps: prev.apps.map((app) =>
        app.packageName === packageName ? { ...app, bypassed: !app.bypassed } : app
      )
    }));
  };

  const handleAddApp = (packageName: string, appName: string, category: AppCategory) => {
    updateConfigAndLogs((prev) => ({
      ...prev,
      apps: [
        ...prev.apps,
        {
          packageName,
          appName,
          category,
          bypassed: true,
          reason: 'Pacchetto personalizzato aggiunto dall’utente.'
        }
      ]
    }));
    showToast(`${appName} aggiunto con Split Tunnel attivo.`);
  };

  const handleUpdateColorOs = (patch: Partial<ColorOsSettings>) => {
    updateConfigAndLogs((prev) => ({
      ...prev,
      colorOs: { ...prev.colorOs, ...patch }
    }));
  };

  const handleChangeUpstreamDns = (upstreamDns: UpstreamDnsId) => {
    updateConfigAndLogs((prev) => ({ ...prev, upstreamDns }));
  };

  const handleChangeDnsBlockResponse = (dnsBlockResponse: DnsBlockResponse) => {
    updateConfigAndLogs((prev) => ({ ...prev, dnsBlockResponse }));
  };

  const handleDownloadAndroidZip = () => {
    const projectFiles = generateAndroidProject(config);
    const archiveBytes = buildZipArchive(
      projectFiles.map((f) => ({ path: `AdAwayNext-Android16/${f.path}`, content: f.content }))
    );
    const blob = new Blob([archiveBytes.buffer as ArrayBuffer], { type: 'application/zip' });
    triggerFileDownload(blob, 'AdAwayNext-Android16-ColorOS16.zip');
    showToast(`Progetto Android 16 (${projectFiles.length} file) scaricato in formato .zip.`);
  };

  const handleDownloadPac = () => {
    const pac = generatePacScript(config);
    const blob = new Blob([pac], { type: 'application/x-ns-proxy-autoconfig' });
    triggerFileDownload(blob, 'adaway-next.pac');
    showToast('File adaway-next.pac scaricato per ColorOS 16 Wi-Fi Proxy.');
  };

  const handleExportJsonBackup = () => {
    const payload = {
      schema: 'adaway-next-backup-v7',
      exportedAt: new Date().toISOString(),
      targetAndroidApi: 36,
      deviceProfile: 'OnePlus 15 / ColorOS 16',
      config
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    triggerFileDownload(blob, 'adaway-next-backup.json');
    showToast('Backup JSON esportato.');
  };

  const handleResetDefaults = () => {
    setConfig(DEFAULT_CONFIG);
    setLogs(buildInitialLogs(DEFAULT_CONFIG));
    showToast('Configurazione ripristinata ai valori predefiniti per OnePlus 15.');
  };

  const currentMockupLabel = (() => {
    const found = SAPPHIRE_UI_PROPOSALS.find((p) => p.id === selectedConcept);
    return found ? `${found.code} · ${found.name}` : '01 · Nordic Sapphire';
  })();

  return (
    <div className="min-h-screen flex flex-col bg-[#F0F5FC] dark:bg-[#0B1528] text-[#0F1C2E] dark:text-[#F1F5F9]">
      {/* Clean 3-Zone Material 3 Expressive Top Bar: Brand | 5 Nav Pills | 1 Primary CTA */}
      <header className="h-16 px-4 sm:px-6 bg-white dark:bg-[#0F1E3A] flex items-center justify-between gap-4 sticky top-0 z-30">
        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            aria-label="Apri menu di navigazione"
            className="md:hidden p-2 -ml-2 rounded-full text-[#4B6384] dark:text-[#A3BBE0] hover:bg-[#E3ECF9] dark:hover:bg-[#1E3764] cursor-pointer"
          >
            <Menu className="w-5 h-5" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={() => navigateTo('overview')}
            className="flex items-center gap-2.5 cursor-pointer whitespace-nowrap shrink-0"
          >
            <span className="w-8 h-8 rounded-full bg-[#3B82F6] text-white inline-flex items-center justify-center shrink-0">
              <Shield className="w-4 h-4" aria-hidden="true" />
            </span>
            <span className="font-display text-base font-bold tracking-tight text-[#0F1C2E] dark:text-[#F1F5F9]">
              AdAway Next
            </span>
          </button>
        </div>

        <nav
          aria-label="Navigazione principale"
          className="hidden md:flex items-center gap-1.5 text-sm font-medium"
        >
          {PRIMARY_NAV_ITEMS.map((item) => {
            const active = activeNav === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => navigateTo(item.id)}
                aria-current={active ? 'page' : undefined}
                className={`px-3.5 py-1.5 rounded-full whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#C7DDFE] text-[#0B1528] font-semibold'
                    : 'text-[#4B6384] dark:text-[#A3BBE0] hover:bg-[#E3ECF9] dark:hover:bg-[#142646] hover:text-[#0F1C2E] dark:hover:text-[#F1F5F9]'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        <button
          type="button"
          onClick={handleDownloadAndroidZip}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-full bg-[#3B82F6] hover:bg-[#2563EB] text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Download className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>
            Esporta <span className="hidden sm:inline">Android </span>(.zip)
          </span>
        </button>
      </header>

      {/* Mobile Navigation Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 md:hidden flex">
          <div
            className="fixed inset-0 bg-[#050C1A]/60"
            onClick={() => setMobileMenuOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative w-64 max-w-[82vw] bg-white dark:bg-[#0F1E3A] h-full z-10 flex flex-col">
            <div className="h-16 px-4 flex items-center justify-between">
              <span className="font-display font-bold text-sm text-[#0F1C2E] dark:text-[#F1F5F9]">
                Navigazione
              </span>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Chiudi menu"
                className="p-2 rounded-full text-[#4B6384] dark:text-[#A3BBE0] cursor-pointer"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>
            <div className="p-3 space-y-1.5 flex-1">
              {PRIMARY_NAV_ITEMS.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => navigateTo(item.id)}
                  className={`w-full text-left px-4 py-2.5 rounded-full text-sm font-medium cursor-pointer ${
                    activeNav === item.id
                      ? 'bg-[#C7DDFE] text-[#0B1528] font-semibold'
                      : 'text-[#4B6384] dark:text-[#A3BBE0]'
                  }`}
                >
                  {item.label}
                </button>
              ))}
              <button
                type="button"
                onClick={() => navigateTo('mockup')}
                className={`w-full text-left px-4 py-2.5 rounded-full text-sm font-medium cursor-pointer ${
                  activeNav === 'mockup'
                    ? 'bg-[#C7DDFE] text-[#0B1528] font-semibold'
                    : 'text-[#4B6384] dark:text-[#A3BBE0]'
                }`}
              >
                Nuove Idee (5)
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Workspace Split: Main Console (Left) + Persistent OnePlus 15 Preview Dock (Right, >= 880px) */}
      <div className="flex-1 flex items-start">
        <main className="flex-1 min-w-0 px-4 sm:px-6 lg:px-8 py-6">
          {/* Sub-Toolbar */}
          <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
            <div
              role="group"
              aria-label="Modalità area di lavoro"
              className="inline-flex p-1 rounded-full bg-[#E3ECF9] dark:bg-[#142646] gap-1"
            >
              <button
                type="button"
                onClick={() => navigateTo(activeNav === 'mockup' ? 'overview' : activeNav)}
                aria-pressed={activeNav !== 'mockup'}
                className={`px-3.5 py-1.5 text-xs font-semibold rounded-full whitespace-nowrap transition-colors cursor-pointer ${
                  activeNav !== 'mockup'
                    ? 'bg-[#C7DDFE] text-[#0B1528]'
                    : 'text-[#4B6384] dark:text-[#A3BBE0] hover:text-[#0F1C2E] dark:hover:text-white'
                }`}
              >
                Console Live · Stile 02
              </button>
              <button
                type="button"
                onClick={() => navigateTo('mockup')}
                aria-pressed={activeNav === 'mockup'}
                className={`px-3.5 py-1.5 text-xs font-semibold rounded-full whitespace-nowrap transition-colors cursor-pointer ${
                  activeNav === 'mockup'
                    ? 'bg-[#C7DDFE] text-[#0B1528]'
                    : 'text-[#4B6384] dark:text-[#A3BBE0] hover:text-[#0F1C2E] dark:hover:text-white'
                }`}
              >
                Nuove Idee (5)
              </button>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setPhoneDrawerOpen(true)}
                className="min-[880px]:hidden inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-full bg-[#E3ECF9] dark:bg-[#142646] text-[#0F1C2E] dark:text-[#F1F5F9] whitespace-nowrap cursor-pointer"
              >
                <Smartphone className="w-3.5 h-3.5" aria-hidden="true" />
                <span>OnePlus 15</span>
              </button>

              <button
                type="button"
                onClick={() => setIsDark((prev) => !prev)}
                aria-label={isDark ? 'Passa al tema chiaro' : 'Passa al tema Nordic Sapphire'}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-full bg-[#E3ECF9] dark:bg-[#142646] text-[#334E73] dark:text-[#C7DDFE] hover:bg-[#D5E4FA] dark:hover:bg-[#1E3764] whitespace-nowrap transition-colors cursor-pointer"
              >
                {isDark ? (
                  <Sun className="w-3.5 h-3.5" aria-hidden="true" />
                ) : (
                  <Moon className="w-3.5 h-3.5" aria-hidden="true" />
                )}
                <span>{isDark ? 'Chiaro' : 'Nordic Sapphire'}</span>
              </button>
            </div>
          </div>

          {activeNav === 'mockup' && (
            <MockupProposalView
              selectedConcept={selectedConcept}
              onSelectConcept={setSelectedConcept}
              onSelectPhoneScreen={(url) => {
                setActiveMockupPhoneUrl(url);
              }}
              onOpenLiveConsole={() => navigateTo('overview')}
            />
          )}

          {activeNav === 'overview' && (
            <OverviewView
              config={config}
              logs={logs}
              onToggleProtection={handleToggleProtection}
              onChangeEngineMode={handleChangeEngineMode}
              onSimulatePacket={handleSimulatePacket}
              onClearLogs={handleClearLogs}
              onQuickAddRule={(list, domain) => handleAddRule(list, domain)}
              onUpdateWifiAutomation={handleUpdateWifiAutomation}
              onNavigateSection={(section) => {
                if (section === 'settings-pihole') navigateTo('settings', 'pihole');
                else if (section === 'settings-import') navigateTo('settings', 'import');
                else if (section === 'settings-coloros') navigateTo('settings', 'coloros');
                else navigateTo(section);
              }}
            />
          )}

          {activeNav === 'lists' && (
            <ListsView
              config={config}
              onToggleSource={handleToggleSource}
              onAddSource={handleAddSource}
              onDeleteSource={handleDeleteSource}
              onSyncSources={handleSyncSources}
              onAddRule={handleAddRule}
              onDeleteRule={handleDeleteRule}
              onAddRedirection={handleAddRedirection}
              onDeleteRedirection={handleDeleteRedirection}
              onOpenImportSettings={() => navigateTo('settings', 'import')}
            />
          )}

          {activeNav === 'apps' && (
            <AppsSplitTunnelView
              config={config}
              onToggleAppBypass={handleToggleAppBypass}
              onAddApp={handleAddApp}
            />
          )}

          {activeNav === 'settings' && (
            <SettingsView
              key={`settings-${settingsViewKey}`}
              config={config}
              initialTab={settingsSubTab}
              onUpdatePiHoleSync={handleUpdatePiHoleSync}
              onSyncFromPiHoleNow={handleSyncFromPiHoleNow}
              onUpdateWifiAutomation={handleUpdateWifiAutomation}
              onApplyImportBundle={handleApplyImportBundle}
              onExportFullBackup={handleExportJsonBackup}
              onRestoreFullBackup={handleRestoreFullBackup}
              onUpdateColorOs={handleUpdateColorOs}
              onChangeUpstreamDns={handleChangeUpstreamDns}
              onChangeDnsBlockResponse={handleChangeDnsBlockResponse}
              onDownloadPac={handleDownloadPac}
              onNotify={showToast}
            />
          )}

          {activeNav === 'android' && (
            <AndroidProjectView
              config={config}
              onDownloadZip={handleDownloadAndroidZip}
              onExportJsonBackup={handleExportJsonBackup}
              onResetDefaults={handleResetDefaults}
              onNotify={showToast}
            />
          )}
        </main>

        {/* Persistent Right-Side OnePlus 15 Preview Dock */}
        <aside
          aria-label="Anteprima smartphone OnePlus 15"
          className="hidden min-[880px]:flex w-[332px] shrink-0 bg-[#E8F0FB] dark:bg-[#091326] sticky top-16 h-[calc(100vh-4rem)] overflow-y-auto px-5 py-5 justify-center"
        >
          <OnePlusPhonePreview
            config={config}
            logs={logs}
            previewMode={phonePreviewMode}
            mockupImageUrl={activeMockupPhoneUrl}
            mockupLabel={currentMockupLabel}
            onChangePreviewMode={(mode) => {
              setPhonePreviewMode(mode);
              if (mode === 'mockup') setActiveNav('mockup');
              else if (activeNav === 'mockup') setActiveNav('overview');
            }}
            onToggleProtection={handleToggleProtection}
            onChangeEngineMode={handleChangeEngineMode}
            onSyncSources={handleSyncSources}
            onToggleSource={handleToggleSource}
            onToggleAppBypass={handleToggleAppBypass}
            onTogglePiHoleAutoSync={() =>
              handleUpdatePiHoleSync({ enabled: !config.piHoleSync.enabled })
            }
            onSyncFromPiHoleNow={handleSyncFromPiHoleNow}
            onQuickAddRule={(list, domain) => handleAddRule(list, domain)}
            onClearLogs={handleClearLogs}
            onOpenSettingsTab={(tab) => navigateTo('settings', tab)}
            onOpenSection={(section) => navigateTo(section)}
            onUpdateWifiAutomation={handleUpdateWifiAutomation}
            onChangeUpstreamDns={handleChangeUpstreamDns}
            onAddRedirection={handleAddRedirection}
            onDeleteRedirection={handleDeleteRedirection}
            onExportFullBackup={handleExportJsonBackup}
          />
        </aside>
      </div>

      {/* Narrow-Viewport Slide-Over Smartphone Preview Drawer */}
      {phoneDrawerOpen && (
        <div className="fixed inset-0 z-50 min-[880px]:hidden flex justify-end">
          <div
            className="fixed inset-0 bg-[#050C1A]/60"
            onClick={() => setPhoneDrawerOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-10 w-[340px] max-w-[92vw] h-full bg-[#E8F0FB] dark:bg-[#091326] overflow-y-auto p-5 flex flex-col">
            <div className="flex items-center justify-between mb-4">
              <span className="text-sm font-semibold text-[#0F1C2E] dark:text-[#F1F5F9]">
                Anteprima OnePlus 15
              </span>
              <button
                type="button"
                onClick={() => setPhoneDrawerOpen(false)}
                aria-label="Chiudi anteprima smartphone"
                className="p-2 rounded-full text-[#4B6384] dark:text-[#A3BBE0] cursor-pointer"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>
            <OnePlusPhonePreview
              config={config}
              logs={logs}
              previewMode={phonePreviewMode}
              mockupImageUrl={activeMockupPhoneUrl}
              mockupLabel={currentMockupLabel}
              onChangePreviewMode={setPhonePreviewMode}
              onToggleProtection={handleToggleProtection}
              onChangeEngineMode={handleChangeEngineMode}
              onSyncSources={handleSyncSources}
              onToggleSource={handleToggleSource}
              onToggleAppBypass={handleToggleAppBypass}
              onTogglePiHoleAutoSync={() =>
                handleUpdatePiHoleSync({ enabled: !config.piHoleSync.enabled })
              }
              onSyncFromPiHoleNow={handleSyncFromPiHoleNow}
              onQuickAddRule={(list, domain) => handleAddRule(list, domain)}
              onClearLogs={handleClearLogs}
              onOpenSettingsTab={(tab) => {
                setPhoneDrawerOpen(false);
                navigateTo('settings', tab);
              }}
              onOpenSection={(section) => {
                setPhoneDrawerOpen(false);
                navigateTo(section);
              }}
              onUpdateWifiAutomation={handleUpdateWifiAutomation}
              onChangeUpstreamDns={handleChangeUpstreamDns}
              onAddRedirection={handleAddRedirection}
              onDeleteRedirection={handleDeleteRedirection}
              onExportFullBackup={handleExportJsonBackup}
            />
          </aside>
        </div>
      )}

      {/* Live Status Toast */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 right-5 z-50 max-w-sm px-4 py-3 text-xs font-semibold rounded-full bg-[#142646] dark:bg-[#C7DDFE] text-[#F1F5F9] dark:text-[#0B1528] shadow-lg"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
