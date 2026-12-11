import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Download, Menu, Moon, Shield, Smartphone, Sun, X } from 'lucide-react';
import { AndroidProjectView } from './components/AndroidProjectView';
import { AppsSplitTunnelView, type AppsSubTab } from './components/AppsSplitTunnelView';
import { ListsView } from './components/ListsView';
import {
  MockupProposalView,
  SAPPHIRE_UI_PROPOSALS,
  type MockupConceptId
} from './components/MockupProposalView';
import { OnePlusPhonePreview, type PhonePreviewMode } from './components/OnePlusPhonePreview';
import { OverviewView, type OverviewSubTab } from './components/OverviewView';
import { SettingsView, type SettingsSubTab } from './components/SettingsView';
import { generateAndroidProject } from './engine/androidProjectGenerator';
import {
  createSimulatedPhishingThreat,
  extractDomainFromRawInput
} from './engine/antiPhishingEngine';
import { DEFAULT_CONFIG, SIMULATED_TRAFFIC_SEEDS } from './engine/defaults';
import { evaluateDomain, generatePacScript, normalizeDomain } from './engine/filterEngine';
import {
  applyImportBundle,
  previewImportDiff,
  type ImportMergeStrategy,
  type ParsedImportBundle
} from './engine/listImporter';
import {
  applyPiHolePushSuccess,
  buildPiHoleStudioPreviewBundle,
  queuePiHoleOutboundChange,
  removePiHoleOutboundChange
} from './engine/piholeSync';
import {
  analyzeListOptimization,
  COLOROS_TELEMETRY_CATALOG
} from './engine/powerShieldEngine';
import {
  applyPiHoleRemoteMaintenance,
  pausePiHoleRemote,
  resumePiHoleRemote,
  toggleUltraBatterySaver
} from './engine/remoteAndBatteryEngine';
import {
  addSimulatedSentinelApp,
  blockAllSentinelSdks,
  markSentinelAppTrusted
} from './engine/sentinelLeakBurstEngine';
import {
  analyzeClipboardLink,
  applyFamilyPresetPatch,
  createSelfHealingSession,
  EMAIL_SPY_PIXEL_PROVIDERS,
  type PortableFamilyProfile
} from './engine/nextLevelShieldEngine';
import type {
  AdAwayConfig,
  AntiPhishingInspectionResult,
  AntiPhishingSettings,
  AppCategory,
  AppFirewallMode,
  BatteryOptimizationSettings,
  ColorOsSettings,
  ColorOsTelemetrySettings,
  CosmeticFilterSettings,
  DnsBlockResponse,
  DnsLeakCheckRow,
  EmailClipboardGuardianSettings,
  EngineMode,
  FamilyPresetId,
  FamilyQrSettings,
  LinkCleanerSettings,
  ListOptimizationSettings,
  NewAppSentinelSettings,
  PiHoleRemoteMaintenanceAction,
  PiHoleRemotePauseMinutes,
  PiHoleSyncSettings,
  PrivacyReportSettings,
  TemporaryAllowDurationMinutes,
  TrackerBurstAlertSettings,
  TrafficLogEntry,
  UpstreamBenchmarkSettings,
  UpstreamDnsId,
  VpnCoexistenceSettings,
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
  { id: 'apps', label: 'App & Sentinel' },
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
      temporaryAllowlist: Array.isArray(parsed.temporaryAllowlist)
        ? parsed.temporaryAllowlist.filter(
            (r) => r && typeof r.host === 'string' && typeof r.expiresAtMs === 'number' && r.expiresAtMs > Date.now()
          )
        : [],
      colorOs: {
        ...DEFAULT_CONFIG.colorOs,
        ...(parsed.colorOs ?? {})
      },
      piHoleSync: {
        ...DEFAULT_CONFIG.piHoleSync,
        ...(parsed.piHoleSync ?? {}),
        // Never restore or persist API secrets from browser localStorage
        apiToken: '',
        pendingOutboundChanges: Array.isArray(parsed.piHoleSync?.pendingOutboundChanges)
          ? parsed.piHoleSync.pendingOutboundChanges
          : DEFAULT_CONFIG.piHoleSync.pendingOutboundChanges,
        syncHistory: Array.isArray(parsed.piHoleSync?.syncHistory)
          ? parsed.piHoleSync.syncHistory
          : DEFAULT_CONFIG.piHoleSync.syncHistory
      },
      wifiAutomation: {
        ...DEFAULT_CONFIG.wifiAutomation,
        ...(parsed.wifiAutomation ?? {})
      },
      piHoleRemote: {
        ...DEFAULT_CONFIG.piHoleRemote,
        ...(parsed.piHoleRemote ?? {})
      },
      batteryOptimization: {
        ...DEFAULT_CONFIG.batteryOptimization,
        ...(parsed.batteryOptimization ?? {})
      },
      upstreamBenchmark: {
        ...DEFAULT_CONFIG.upstreamBenchmark,
        ...(parsed.upstreamBenchmark ?? {})
      },
      linkCleaner: {
        ...DEFAULT_CONFIG.linkCleaner,
        ...(parsed.linkCleaner ?? {})
      },
      privacyReport: {
        ...DEFAULT_CONFIG.privacyReport,
        ...(parsed.privacyReport ?? {})
      },
      vpnCoexistence: {
        ...DEFAULT_CONFIG.vpnCoexistence,
        ...(parsed.vpnCoexistence ?? {})
      },
      listOptimization: {
        ...DEFAULT_CONFIG.listOptimization,
        ...(parsed.listOptimization ?? {})
      },
      cosmeticFilter: {
        ...DEFAULT_CONFIG.cosmeticFilter,
        ...(parsed.cosmeticFilter ?? {}),
        activeLists: Array.isArray(parsed.cosmeticFilter?.activeLists)
          ? parsed.cosmeticFilter.activeLists
          : DEFAULT_CONFIG.cosmeticFilter.activeLists
      },
      colorOsTelemetry: {
        ...DEFAULT_CONFIG.colorOsTelemetry,
        ...(parsed.colorOsTelemetry ?? {})
      },
      newAppSentinel: {
        ...DEFAULT_CONFIG.newAppSentinel,
        ...(parsed.newAppSentinel ?? {}),
        observedApps: Array.isArray(parsed.newAppSentinel?.observedApps)
          ? parsed.newAppSentinel.observedApps
          : DEFAULT_CONFIG.newAppSentinel.observedApps
      },
      dnsLeakDiagnostic: {
        ...DEFAULT_CONFIG.dnsLeakDiagnostic,
        ...(parsed.dnsLeakDiagnostic ?? {})
      },
      trackerBurstAlert: {
        ...DEFAULT_CONFIG.trackerBurstAlert,
        ...(parsed.trackerBurstAlert ?? {}),
        mitigatedAppPackages: Array.isArray(parsed.trackerBurstAlert?.mitigatedAppPackages)
          ? parsed.trackerBurstAlert.mitigatedAppPackages
          : DEFAULT_CONFIG.trackerBurstAlert.mitigatedAppPackages
      },
      antiPhishing: {
        ...DEFAULT_CONFIG.antiPhishing,
        ...(parsed.antiPhishing ?? {}),
        enabledFeedIds: Array.isArray(parsed.antiPhishing?.enabledFeedIds)
          ? parsed.antiPhishing.enabledFeedIds
          : DEFAULT_CONFIG.antiPhishing.enabledFeedIds,
        customProtectedBrands: Array.isArray(parsed.antiPhishing?.customProtectedBrands)
          ? parsed.antiPhishing.customProtectedBrands
          : DEFAULT_CONFIG.antiPhishing.customProtectedBrands,
        trustedDomains: Array.isArray(parsed.antiPhishing?.trustedDomains)
          ? parsed.antiPhishing.trustedDomains
          : DEFAULT_CONFIG.antiPhishing.trustedDomains,
        recentThreats: Array.isArray(parsed.antiPhishing?.recentThreats)
          ? parsed.antiPhishing.recentThreats
          : DEFAULT_CONFIG.antiPhishing.recentThreats
      },
      selfHealing: {
        ...DEFAULT_CONFIG.selfHealing,
        ...(parsed.selfHealing ?? {}),
        activeSession:
          parsed.selfHealing?.activeSession &&
          parsed.selfHealing.activeSession.expiresAtMs > Date.now()
            ? parsed.selfHealing.activeSession
            : null,
        savedExceptions: Array.isArray(parsed.selfHealing?.savedExceptions)
          ? parsed.selfHealing.savedExceptions
          : DEFAULT_CONFIG.selfHealing.savedExceptions
      },
      emailClipboardGuardian: {
        ...DEFAULT_CONFIG.emailClipboardGuardian,
        ...(parsed.emailClipboardGuardian ?? {})
      },
      familyQr: {
        ...DEFAULT_CONFIG.familyQr,
        ...(parsed.familyQr ?? {})
      },
      appPrivacyXray: {
        ...DEFAULT_CONFIG.appPrivacyXray,
        ...(parsed.appPrivacyXray ?? {}),
        perAppFirewall: {
          ...DEFAULT_CONFIG.appPrivacyXray.perAppFirewall,
          ...(parsed.appPrivacyXray?.perAppFirewall ?? {})
        }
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
  const sentinelSimCursorRef = useRef<number>(0);
  const phishingSimCursorRef = useRef<number>(0);
  const emailPixelCursorRef = useRef<number>(0);
  const [settingsSubTab, setSettingsSubTab] = useState<SettingsSubTab>('pihole');
  const [settingsViewKey, setSettingsViewKey] = useState<number>(0);
  const [appsSubTab, setAppsSubTab] = useState<AppsSubTab>('xray');
  const [appsViewKey, setAppsViewKey] = useState<number>(0);
  const [overviewSubTab, setOverviewSubTab] = useState<OverviewSubTab>('diagnostics');
  const [overviewViewKey, setOverviewViewKey] = useState<number>(0);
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
      // Keep Pi-hole API tokens in volatile runtime memory only; never persist secrets in localStorage
      const safeForStorage: AdAwayConfig = {
        ...config,
        piHoleSync: {
          ...config.piHoleSync,
          apiToken: ''
        }
      };
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(safeForStorage));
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

  useEffect(() => {
    if (config.temporaryAllowlist.length === 0) return;
    const timer = window.setInterval(() => {
      const now = Date.now();
      setConfig((prev) => {
        const remaining = prev.temporaryAllowlist.filter((item) => item.expiresAtMs > now);
        if (remaining.length === prev.temporaryAllowlist.length) return prev;
        const next = { ...prev, temporaryAllowlist: remaining };
        setLogs((prevLogs) =>
          prevLogs.map((entry) => {
            const res = evaluateDomain(entry.domain, next, entry.packageName, now);
            return {
              ...entry,
              verdict: res.verdict,
              reason: res.reason,
              resolvedIp: res.resolvedIp,
              latencyMs: res.latencyMs
            };
          })
        );
        return next;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [config.temporaryAllowlist.length]);

  const navigateTo = (
    section: NavSection,
    subTab?: SettingsSubTab,
    extraTab?: { apps?: AppsSubTab; overview?: OverviewSubTab }
  ) => {
    setActiveNav(section);
    if (section === 'mockup') {
      setPhonePreviewMode('mockup');
    } else {
      setPhonePreviewMode('live');
    }
    if (section === 'settings' && subTab) {
      setSettingsSubTab(subTab);
      setSettingsViewKey((k) => k + 1);
    }
    if (section === 'apps' && extraTab?.apps) {
      setAppsSubTab(extraTab.apps);
      setAppsViewKey((k) => k + 1);
    }
    if (section === 'overview' && extraTab?.overview) {
      setOverviewSubTab(extraTab.overview);
      setOverviewViewKey((k) => k + 1);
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
    const pushAction = list === 'whitelist' ? 'allow' : 'deny';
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
      ],
      piHoleSync: prev.piHoleSync.twoWayPushEnabled
        ? {
            ...prev.piHoleSync,
            pendingOutboundChanges: queuePiHoleOutboundChange(
              prev.piHoleSync.pendingOutboundChanges,
              host,
              pushAction,
              note ? 'custom_rule' : 'phone_log'
            )
          }
        : prev.piHoleSync
    }));
    showToast(
      list === 'whitelist'
        ? `${host} aggiunto alla Lista Consentiti${config.piHoleSync.twoWayPushEnabled ? ' (in coda per Pi-hole)' : ''}.`
        : `${host} aggiunto alla Lista Bloccati${config.piHoleSync.twoWayPushEnabled ? ' (in coda per Pi-hole)' : ''}.`
    );
  };

  const handleDeleteRule = (list: 'blacklist' | 'whitelist', id: string) => {
    updateConfigAndLogs((prev) => ({
      ...prev,
      [list]: prev[list].filter((r) => r.id !== id)
    }));
  };

  const handleAddTemporaryAllow = (
    host: string,
    durationMinutes: TemporaryAllowDurationMinutes
  ) => {
    const clean = normalizeDomain(host);
    if (!clean) return;
    const now = Date.now();
    const expiresAtMs = now + durationMinutes * 60_000;
    updateConfigAndLogs((prev) => ({
      ...prev,
      temporaryAllowlist: [
        {
          id: `tmp-${now}-${clean}`,
          host: clean,
          durationMinutes,
          createdAtMs: now,
          expiresAtMs
        },
        ...prev.temporaryAllowlist.filter((r) => normalizeDomain(r.host) !== clean)
      ]
    }));
    const label =
      durationMinutes === 15
        ? '15 minuti'
        : durationMinutes === 60
          ? '1 ora'
          : '4 ore';
    showToast(`${clean} consentito temporaneamente per ${label}.`);
  };

  const handleRemoveTemporaryAllow = (host: string) => {
    const clean = normalizeDomain(host);
    updateConfigAndLogs((prev) => ({
      ...prev,
      temporaryAllowlist: prev.temporaryAllowlist.filter((r) => normalizeDomain(r.host) !== clean)
    }));
    showToast(`${clean} ri-bloccato immediatamente.`);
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
    const shouldAutoPush =
      patch.simulatedNetwork === 'home_wifi' &&
      config.piHoleSync.twoWayPushEnabled &&
      config.piHoleSync.autoPushOnHomeWifi &&
      config.piHoleSync.pendingOutboundChanges.length > 0;
    const pendingPushCount = config.piHoleSync.pendingOutboundChanges.length;

    updateConfigAndLogs((prev) => ({
      ...prev,
      wifiAutomation: { ...prev.wifiAutomation, ...patch },
      piHoleSync: shouldAutoPush ? applyPiHolePushSuccess(prev.piHoleSync) : prev.piHoleSync
    }));

    if (patch.simulatedNetwork === 'home_wifi') {
      const ssid = nextAuto.trustedSsids[0] ?? 'Wi-Fi Casa';
      if (shouldAutoPush) {
        showToast(
          `Rientro su ${ssid}: inviate automaticamente ${pendingPushCount} modifiche al Pi-hole LAN.`
        );
      } else if (nextAuto.autoPauseOnHomeWifi && !nextAuto.overrideForceShieldOnHomeWifi) {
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

  const handlePushToPiHoleNow = () => {
    const count = config.piHoleSync.pendingOutboundChanges.length;
    if (count === 0) {
      showToast('Nessuna modifica in coda da inviare al Pi-hole.');
      return;
    }
    const apiTag = config.piHoleSync.apiVersion === 'v5' ? 'Pi-hole v5' : 'Pi-hole v6';
    updateConfigAndLogs((prev) => ({
      ...prev,
      piHoleSync: applyPiHolePushSuccess(prev.piHoleSync)
    }));
    showToast(
      `Push verso ${apiTag} completato: ${count} ${count === 1 ? 'regola sincronizzata' : 'regole sincronizzate'}.`
    );
  };

  const handleRemovePendingPiHoleChange = (idOrHost: string) => {
    updateConfigAndLogs((prev) => ({
      ...prev,
      piHoleSync: {
        ...prev.piHoleSync,
        pendingOutboundChanges: removePiHoleOutboundChange(
          prev.piHoleSync.pendingOutboundChanges,
          idOrHost
        )
      }
    }));
  };

  const handleSyncFromPiHoleNow = () => {
    const now = new Date().toTimeString().slice(0, 5);
    const bundle = buildPiHoleStudioPreviewBundle(config.piHoleSync);
    const diff = previewImportDiff(config, bundle, config.piHoleSync.mergeStrategy);
    const parts: string[] = [];
    if (diff.newSources > 0) parts.push(`+${diff.newSources} adlist`);
    if (diff.newBlocked > 0) parts.push(`+${diff.newBlocked} bloccati`);
    if (diff.newAllowed > 0) parts.push(`+${diff.newAllowed} consentiti`);
    const summaryText = parts.length > 0 ? parts.join(', ') : 'tutto già sincronizzato';
    const totalNew = diff.newSources + diff.newBlocked + diff.newAllowed;

    updateConfigAndLogs((prev) => {
      const merged = applyImportBundle(prev, bundle, prev.piHoleSync.mergeStrategy);
      return {
        ...merged,
        piHoleSync: {
          ...merged.piHoleSync,
          lastSyncedAt: now,
          lastSyncSummary: summaryText,
          syncHistory: [
            {
              id: `sh-pull-${Date.now()}`,
              timestamp: now,
              direction: 'pull' as const,
              summary: `Importate da Pi-hole (${prev.piHoleSync.apiVersion.toUpperCase()}): ${summaryText}`,
              count: totalNew,
              success: true
            },
            ...(merged.piHoleSync.syncHistory ?? [])
          ].slice(0, 12)
        }
      };
    });
    showToast(`Sync Pi-hole (${config.piHoleSync.apiVersion.toUpperCase()}) completato: ${summaryText}.`);
  };

  const handlePausePiHoleRemote = (minutes: PiHoleRemotePauseMinutes) => {
    setConfig((prev) => ({
      ...prev,
      piHoleRemote: pausePiHoleRemote(prev.piHoleRemote, minutes)
    }));
    const label = minutes === 60 ? '1 ora' : `${minutes} minuti`;
    showToast(`Pi-hole domestico in pausa per ${label} su tutta la rete LAN.`);
  };

  const handleResumePiHoleRemote = () => {
    setConfig((prev) => ({
      ...prev,
      piHoleRemote: resumePiHoleRemote(prev.piHoleRemote)
    }));
    showToast('Protezione DNS Pi-hole domestico riattivata.');
  };

  const handlePiHoleRemoteMaintenance = (action: PiHoleRemoteMaintenanceAction) => {
    const nowLabel = new Date().toTimeString().slice(0, 5);
    setConfig((prev) => ({
      ...prev,
      piHoleRemote: applyPiHoleRemoteMaintenance(prev.piHoleRemote, action, nowLabel)
    }));
    showToast(
      action === 'gravity'
        ? 'Comando Update Gravity inviato a Pi-hole v6.'
        : 'Servizio FTL DNS riavviato su Pi-hole v6.'
    );
  };

  const handleToggleUltraBatterySaver = () => {
    setConfig((prev) => {
      const nextUltra = !prev.batteryOptimization.ultraSaverEnabled;
      return {
        ...prev,
        batteryOptimization: toggleUltraBatterySaver(prev.batteryOptimization, nextUltra)
      };
    });
    showToast(
      !config.batteryOptimization.ultraSaverEnabled
        ? 'Modalità Ultra-Risparmio attivata: cache DNS 5 min e pausa log a schermo spento.'
        : 'Modalità batteria standard ripristinata (cache DNS 2 min).'
    );
  };

  const handleUpdateBatteryOptimization = (patch: Partial<BatteryOptimizationSettings>) => {
    setConfig((prev) => ({
      ...prev,
      batteryOptimization: {
        ...prev.batteryOptimization,
        ...patch
      }
    }));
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

  const handleUpdateUpstreamBenchmark = (patch: Partial<UpstreamBenchmarkSettings>) => {
    updateConfigAndLogs((prev) => ({
      ...prev,
      upstreamBenchmark: { ...prev.upstreamBenchmark, ...patch }
    }));
  };

  const handleUpdateLinkCleaner = (patch: Partial<LinkCleanerSettings>) => {
    updateConfigAndLogs((prev) => ({
      ...prev,
      linkCleaner: { ...prev.linkCleaner, ...patch }
    }));
  };

  const handleToggleCnameHostWhitelist = (host: string, currentlyBlocked: boolean) => {
    const clean = normalizeDomain(host);
    if (!clean) return;
    if (currentlyBlocked) {
      handleAddRule('whitelist', clean, 'Eccezione CNAME Cloaking');
    } else {
      updateConfigAndLogs((prev) => ({
        ...prev,
        whitelist: prev.whitelist.filter((r) => normalizeDomain(r.host) !== clean)
      }));
      showToast(`CNAME ${clean} ri-bloccato.`);
    }
  };

  const handleUpdatePrivacyReport = (patch: Partial<PrivacyReportSettings>) => {
    updateConfigAndLogs((prev) => ({
      ...prev,
      privacyReport: { ...prev.privacyReport, ...patch }
    }));
  };

  const handleCompactListIndex = () => {
    const nowLabel = new Date().toTimeString().slice(0, 5);
    const report = analyzeListOptimization(config);
    const savedMb = Math.max(0, report.ramBeforeMb - report.ramAfterMb);
    setConfig((prev) => ({
      ...prev,
      listOptimization: {
        ...prev.listOptimization,
        compactedIndex: true,
        lastCompactedAt: nowLabel
      }
    }));
    showToast(
      `Indice DNS compattato: -${savedMb.toFixed(1).replace('.', ',')} MB RAM (${report.ramBeforeMb.toFixed(1).replace('.', ',')} → ${report.ramAfterMb.toFixed(1).replace('.', ',')} MB).`
    );
  };

  const handleResolveListConflicts = () => {
    const report = analyzeListOptimization(config);
    if (report.conflicts.length === 0) {
      showToast('Nessun conflitto attivo tra Blacklist e Whitelist.');
      return;
    }
    const conflictHosts = new Set(report.conflicts.map((c) => normalizeDomain(c.host)));
    const preferWhitelist = config.listOptimization.preferWhitelistOnConflict;
    updateConfigAndLogs((prev) => ({
      ...prev,
      blacklist: preferWhitelist
        ? prev.blacklist.filter((r) => !conflictHosts.has(normalizeDomain(r.host)))
        : prev.blacklist,
      whitelist: !preferWhitelist
        ? prev.whitelist.filter((r) => !conflictHosts.has(normalizeDomain(r.host)))
        : prev.whitelist
    }));
    showToast(
      preferWhitelist
        ? `${report.conflicts.length} conflitti risolti mantenendo la priorità Whitelist.`
        : `${report.conflicts.length} conflitti risolti mantenendo la priorità Blacklist.`
    );
  };

  const handleUpdateListOptimization = (patch: Partial<ListOptimizationSettings>) => {
    setConfig((prev) => ({
      ...prev,
      listOptimization: { ...prev.listOptimization, ...patch }
    }));
  };

  const handleUpdateVpnCoexistence = (patch: Partial<VpnCoexistenceSettings>) => {
    updateConfigAndLogs((prev) => ({
      ...prev,
      vpnCoexistence: { ...prev.vpnCoexistence, ...patch }
    }));
  };

  const handleUpdateCosmeticFilter = (patch: Partial<CosmeticFilterSettings>) => {
    setConfig((prev) => ({
      ...prev,
      cosmeticFilter: { ...prev.cosmeticFilter, ...patch }
    }));
  };

  const handleToggleColorOsTelemetryModule = (key: keyof ColorOsTelemetrySettings) => {
    const mod = COLOROS_TELEMETRY_CATALOG.find((m) => m.id === key);
    const nextBlocked = !config.colorOsTelemetry[key];
    updateConfigAndLogs((prev) => ({
      ...prev,
      colorOsTelemetry: {
        ...prev.colorOsTelemetry,
        [key]: !prev.colorOsTelemetry[key]
      }
    }));
    if (mod) {
      showToast(
        `${mod.label}: ${nextBlocked ? 'telemetria bloccata su ColorOS 16.' : 'ripristinato in modalità consentita.'}`
      );
    }
  };

  const handleUpdateNewAppSentinel = (patch: Partial<NewAppSentinelSettings>) => {
    setConfig((prev) => ({
      ...prev,
      newAppSentinel: { ...prev.newAppSentinel, ...patch }
    }));
  };

  const handleBlockSentinelSdks = (appId: string) => {
    const target = config.newAppSentinel.observedApps.find((a) => a.id === appId);
    updateConfigAndLogs((prev) => blockAllSentinelSdks(prev, appId));
    if (target) {
      showToast(
        `${target.appName}: ${target.trackerDomains.length} domini SDK bloccati nella Blacklist.`
      );
    }
  };

  const handleTrustSentinelApp = (appId: string) => {
    const target = config.newAppSentinel.observedApps.find((a) => a.id === appId);
    setConfig((prev) => markSentinelAppTrusted(prev, appId));
    if (target) {
      showToast(`${target.appName} contrassegnata come app consentita.`);
    }
  };

  const handleSplitTunnelSentinelApp = (packageName: string, appName: string) => {
    updateConfigAndLogs((prev) => {
      const exists = prev.apps.some((a) => a.packageName === packageName);
      if (exists) {
        return {
          ...prev,
          apps: prev.apps.map((a) =>
            a.packageName === packageName ? { ...a, bypassed: !a.bypassed } : a
          )
        };
      }
      return {
        ...prev,
        apps: [
          {
            packageName,
            appName,
            category: 'Media e Browser',
            bypassed: true,
            reason: 'Aggiunta allo Split Tunnel da Sentinel Nuove App (24h).'
          },
          ...prev.apps
        ]
      };
    });
    showToast(`${appName}: stato Split Tunnel aggiornato.`);
  };

  const handleSimulateNewAppInstall = () => {
    const cursor = sentinelSimCursorRef.current;
    sentinelSimCursorRef.current += 1;
    setConfig((prev) => addSimulatedSentinelApp(prev, cursor));
    showToast('Nuova app rilevata da Sentinel 24h: monitoraggio primo avvio avviato.');
  };

  const handleApplyDnsLeakFix = (fixActionId: NonNullable<DnsLeakCheckRow['fixActionId']>) => {
    const nowTime = new Date().toTimeString().slice(0, 8);
    if (fixActionId === 'enable_protection') {
      updateConfigAndLogs((prev) => ({
        ...prev,
        protectionEnabled: true,
        dnsLeakDiagnostic: { ...prev.dnsLeakDiagnostic, lastRunAt: nowTime }
      }));
      showToast('Protezione DNS riattivata: leak IPv4 chiuso.');
    } else if (fixActionId === 'enable_ipv6') {
      setConfig((prev) => ({
        ...prev,
        colorOs: { ...prev.colorOs, ipv6DualStack: true },
        dnsLeakDiagnostic: { ...prev.dnsLeakDiagnostic, lastRunAt: nowTime }
      }));
      showToast('Dual-Stack IPv6 (::/0) attivato: fuga DNS 5G chiusa.');
    } else if (fixActionId === 'close_browser_doh') {
      setConfig((prev) => ({
        ...prev,
        dnsLeakDiagnostic: {
          ...prev.dnsLeakDiagnostic,
          chromeDohBypassClosed: true,
          braveDohBypassClosed: true,
          lastRunAt: nowTime
        }
      }));
      showToast('Bypass DoH Chrome/Brave chiuso: 0 Leak DNS verificati.');
    } else if (fixActionId === 'block_quic') {
      setConfig((prev) => ({
        ...prev,
        colorOs: { ...prev.colorOs, blockQuicHttp3Ads: true },
        dnsLeakDiagnostic: {
          ...prev.dnsLeakDiagnostic,
          blockWebRtcCarrierDns: true,
          lastRunAt: nowTime
        }
      }));
      showToast('Blocco QUIC UDP 443 e DNS Operatore attivati.');
    }
  };

  const handleRerunDnsLeakDiagnostic = () => {
    const nowTime = new Date().toTimeString().slice(0, 8);
    setConfig((prev) => ({
      ...prev,
      dnsLeakDiagnostic: { ...prev.dnsLeakDiagnostic, lastRunAt: nowTime }
    }));
    showToast('Diagnostica Leak DNS, IPv6 e Bypass Browser aggiornata.');
  };

  const handleUpdateTrackerBurstAlert = (patch: Partial<TrackerBurstAlertSettings>) => {
    setConfig((prev) => ({
      ...prev,
      trackerBurstAlert: { ...prev.trackerBurstAlert, ...patch }
    }));
  };

  const handleMitigateAppBurst = (packageName: string, appName: string) => {
    setConfig((prev) => {
      const nextList = prev.trackerBurstAlert.mitigatedAppPackages.includes(packageName)
        ? prev.trackerBurstAlert.mitigatedAppPackages
        : [...prev.trackerBurstAlert.mitigatedAppPackages, packageName];
      return {
        ...prev,
        dnsBlockResponse:
          prev.trackerBurstAlert.antiLoopPolicy === 'nxdomain_fast'
            ? 'nxdomain'
            : prev.dnsBlockResponse,
        trackerBurstAlert: {
          ...prev.trackerBurstAlert,
          mitigatedAppPackages: nextList
        }
      };
    });
    showToast(`${appName}: risposta Anti-Loop applicata, picco retry attenuato.`);
  };

  const handleMitigateAllBursts = () => {
    setConfig((prev) => ({
      ...prev,
      dnsBlockResponse:
        prev.trackerBurstAlert.antiLoopPolicy === 'nxdomain_fast'
          ? 'nxdomain'
          : prev.dnsBlockResponse,
      trackerBurstAlert: {
        ...prev.trackerBurstAlert,
        mitigatedAppPackages: [
          'com.instagram.android',
          'com.heytap.market',
          'com.einnovation.temu'
        ]
      }
    }));
    showToast('Tutti i loop di retry in background sono stati attenuati.');
  };

  const handleUpdateAntiPhishing = (patch: Partial<AntiPhishingSettings>) => {
    setConfig((prev) => ({
      ...prev,
      antiPhishing: { ...prev.antiPhishing, ...patch }
    }));
  };

  const handleSimulatePhishingThreat = () => {
    const nextThreat = createSimulatedPhishingThreat(phishingSimCursorRef.current);
    phishingSimCursorRef.current += 1;
    setConfig((prev) => ({
      ...prev,
      antiPhishing: {
        ...prev.antiPhishing,
        enabled: true,
        recentThreats: [
          nextThreat,
          ...prev.antiPhishing.recentThreats.filter((t) => t.domain !== nextThreat.domain)
        ].slice(0, 12)
      }
    }));
    const nowTime = new Date().toTimeString().slice(0, 8);
    setLogs((prev) => [
      {
        id: `log-phish-${Date.now()}`,
        timestamp: nowTime,
        domain: nextThreat.domain,
        packageName: 'com.android.chrome',
        appName: nextThreat.sourceChannel === 'WhatsApp' ? 'WhatsApp' : 'Google Chrome',
        protocol: 'DoH',
        verdict: 'blocked',
        reason: `Anti-Phishing & NRD: ${nextThreat.reason}`,
        resolvedIp: config.dnsBlockResponse === 'nxdomain' ? 'NXDOMAIN' : '0.0.0.0',
        latencyMs: 1
      },
      ...prev.slice(0, 59)
    ]);
    showToast(`Phishing bloccato: ${nextThreat.domain} (${nextThreat.impersonatedBrand ? `imita ${nextThreat.impersonatedBrand}` : 'NRD'})`);
  };

  const handleTrustPhishingDomain = (domain: string) => {
    const clean = extractDomainFromRawInput(domain);
    if (!clean) return;
    setConfig((prev) => ({
      ...prev,
      antiPhishing: {
        ...prev.antiPhishing,
        trustedDomains: prev.antiPhishing.trustedDomains.includes(clean)
          ? prev.antiPhishing.trustedDomains
          : [clean, ...prev.antiPhishing.trustedDomains],
        recentThreats: prev.antiPhishing.recentThreats.filter((t) => t.domain !== clean)
      }
    }));
    showToast(`${clean} aggiunto alle eccezioni sicure Anti-Phishing.`);
  };

  const handleRemoveTrustedPhishingDomain = (domain: string) => {
    setConfig((prev) => ({
      ...prev,
      antiPhishing: {
        ...prev.antiPhishing,
        trustedDomains: prev.antiPhishing.trustedDomains.filter((d) => d !== domain)
      }
    }));
    showToast(`Eccezione Anti-Phishing rimossa per ${domain}.`);
  };

  const handleAddCustomProtectedBrand = (domain: string) => {
    const clean = extractDomainFromRawInput(domain);
    if (!clean || !clean.includes('.')) return;
    setConfig((prev) => ({
      ...prev,
      antiPhishing: {
        ...prev.antiPhishing,
        customProtectedBrands: prev.antiPhishing.customProtectedBrands.includes(clean)
          ? prev.antiPhishing.customProtectedBrands
          : [clean, ...prev.antiPhishing.customProtectedBrands]
      }
    }));
    showToast(`Protezione typosquatting attivata per ${clean}.`);
  };

  const handleRemoveCustomProtectedBrand = (domain: string) => {
    setConfig((prev) => ({
      ...prev,
      antiPhishing: {
        ...prev.antiPhishing,
        customProtectedBrands: prev.antiPhishing.customProtectedBrands.filter((d) => d !== domain)
      }
    }));
  };

  const handleRecordInspectedPhishingThreat = (result: AntiPhishingInspectionResult) => {
    if (result.verdict !== 'blocked' || !result.domain) return;
    const now = new Date();
    const timestampLabel = `Oggi ${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    const event = {
      id: `phish-live-${Date.now()}`,
      domain: result.domain,
      category: result.category === 'safe' ? ('phishing_lure' as const) : result.category,
      impersonatedBrand: result.impersonatedBrand,
      domainAgeLabel: result.domainAgeLabel,
      riskScore: result.riskScore,
      reason: result.reason,
      timestampLabel,
      sourceChannel: 'SMS / Share Sheet' as const
    };
    setConfig((prev) => ({
      ...prev,
      antiPhishing: {
        ...prev.antiPhishing,
        recentThreats: [
          event,
          ...prev.antiPhishing.recentThreats.filter((t) => t.domain !== event.domain)
        ].slice(0, 12)
      }
    }));
    showToast(`Minaccia registrata e bloccata: ${result.defangedDomain}`);
  };

  const handleDismissPhishingThreat = (threatId: string) => {
    setConfig((prev) => ({
      ...prev,
      antiPhishing: {
        ...prev.antiPhishing,
        recentThreats: prev.antiPhishing.recentThreats.filter((t) => t.id !== threatId)
      }
    }));
  };

  // --- Idea 01: Auto-Guarisci App (Smart Self-Healing DNS) ---
  const handleStartSelfHealing = (appId: string) => {
    const session = createSelfHealingSession(appId, config.selfHealing.bypassMinutes);
    updateConfigAndLogs((prev) => ({
      ...prev,
      selfHealing: {
        ...prev.selfHealing,
        enabled: true,
        activeSession: session
      }
    }));
    showToast(
      `Bypass chirurgico ${config.selfHealing.bypassMinutes}m attivo per ${session.appName} (${session.essentialDomain} · ${session.keptBlockedCount} tracker ancora bloccati).`
    );
  };

  const handleConfirmSelfHealing = () => {
    const active = config.selfHealing.activeSession;
    if (!active) return;
    const today = new Date().toISOString().slice(0, 10);
    const cleanDomain = normalizeDomain(active.essentialDomain);
    updateConfigAndLogs((prev) => {
      const existingWhitelist = new Set(prev.whitelist.map((r) => normalizeDomain(r.host)));
      const newWhitelistEntries =
        cleanDomain && !existingWhitelist.has(cleanDomain)
          ? [
              {
                id: `heal-wl-${Date.now()}`,
                host: cleanDomain,
                note: `Auto-Guarisci (${active.appName})`,
                addedAt: today
              }
            ]
          : [];

      const existsSaved = prev.selfHealing.savedExceptions.some(
        (e) => e.packageName === active.packageName && normalizeDomain(e.domain) === cleanDomain
      );
      const newSavedExceptions = existsSaved
        ? []
        : [
            {
              id: `heal-ex-${Date.now()}`,
              appName: active.appName,
              packageName: active.packageName,
              domain: cleanDomain,
              savedAt: today
            }
          ];

      return {
        ...prev,
        whitelist: [...newWhitelistEntries, ...prev.whitelist],
        selfHealing: {
          ...prev.selfHealing,
          activeSession: null,
          savedExceptions: [...newSavedExceptions, ...prev.selfHealing.savedExceptions].slice(0, 20)
        }
      };
    });
    showToast(
      `Eccezione chirurgica salvata per ${active.appName}: i tracker pubblicitari restano bloccati.`
    );
  };

  const handleCancelSelfHealing = () => {
    updateConfigAndLogs((prev) => ({
      ...prev,
      selfHealing: {
        ...prev.selfHealing,
        activeSession: null
      }
    }));
    showToast('Bypass temporaneo annullato: protezione standard ripristinata.');
  };

  const handleRemoveSelfHealingException = (id: string, domain: string) => {
    const clean = normalizeDomain(domain);
    updateConfigAndLogs((prev) => ({
      ...prev,
      whitelist: prev.whitelist.filter((r) => normalizeDomain(r.host) !== clean),
      selfHealing: {
        ...prev.selfHealing,
        savedExceptions: prev.selfHealing.savedExceptions.filter((e) => e.id !== id)
      }
    }));
    showToast(`Eccezione Auto-Guarisci rimossa per ${clean}.`);
  };

  // --- Idea 03: Scudo Pixel Email & Appunti (Zero-Tracking Guardian) ---
  const handleUpdateEmailGuardian = (patch: Partial<EmailClipboardGuardianSettings>) => {
    updateConfigAndLogs((prev) => ({
      ...prev,
      emailClipboardGuardian: {
        ...prev.emailClipboardGuardian,
        ...patch
      }
    }));
  };

  const handleAnalyzeClipboardUrl = (rawUrl: string) => {
    const result = analyzeClipboardLink(rawUrl, config);
    setConfig((prev) => ({
      ...prev,
      emailClipboardGuardian: {
        ...prev.emailClipboardGuardian,
        cleanedLinksCount:
          prev.emailClipboardGuardian.cleanedLinksCount + (result.removedParams.length > 0 ? 1 : 0),
        lastAnalyzedLink: result
      }
    }));
    if (result.phishingVerdict === 'blocked') {
      showToast(`Link pericoloso bloccato negli appunti: ${result.phishingReason}`);
    } else if (result.removedParams.length > 0) {
      showToast(
        `Link pulito: rimossi ${result.removedParams.length} parametri traccianti (${result.removedParams.slice(0, 2).join(', ')}).`
      );
    } else {
      showToast('Link verificato: nessun parametro spia e dominio sicuro.');
    }
  };

  const handleSimulateEmailPixelBlock = () => {
    const spy =
      EMAIL_SPY_PIXEL_PROVIDERS[emailPixelCursorRef.current % EMAIL_SPY_PIXEL_PROVIDERS.length];
    emailPixelCursorRef.current += 1;
    const sampleDomain = spy.domains[0];
    const nowTime = new Date().toTimeString().slice(0, 8);
    setConfig((prev) => ({
      ...prev,
      emailClipboardGuardian: {
        ...prev.emailClipboardGuardian,
        blockEmailPixels: true,
        blockedPixelsCount: prev.emailClipboardGuardian.blockedPixelsCount + 1
      }
    }));
    setLogs((prev) => [
      {
        id: `log-pixel-${Date.now()}`,
        timestamp: nowTime,
        domain: sampleDomain,
        packageName: 'com.google.android.gm',
        appName: 'Gmail',
        protocol: 'DoH',
        verdict: 'blocked',
        reason: `Scudo Pixel Email 1×1: ${spy.provider}`,
        resolvedIp: config.dnsBlockResponse === 'nxdomain' ? 'NXDOMAIN' : '0.0.0.0',
        latencyMs: 1
      },
      ...prev.slice(0, 59)
    ]);
    showToast(`Pixel spia email neutralizzato: ${spy.provider} (${sampleDomain}).`);
  };

  // --- Idea 04: Modalità «Zero-Truffe» & Clone QR Cifrato (Famiglia) ---
  const handleUpdateFamilyQr = (patch: Partial<FamilyQrSettings>) => {
    setConfig((prev) => ({
      ...prev,
      familyQr: {
        ...prev.familyQr,
        ...patch
      }
    }));
    if (patch.simpleModeEnabled === true) {
      showToast('Modalità Semplice «Zero-Truffe» attiva: guarda l’anteprima OnePlus 15!');
    } else if (patch.simpleModeEnabled === false) {
      showToast('Modalità avanzata NextShield ripristinata.');
    }
  };

  const handleApplyFamilyPreset = (preset: FamilyPresetId) => {
    updateConfigAndLogs((prev) => ({
      ...prev,
      ...applyFamilyPresetPatch(prev, preset)
    }));
    const labels: Record<FamilyPresetId, string> = {
      parents_zero_scam: 'Genitori (Anti-Truffa + Modalità Semplice 1-tasto)',
      kids_safesearch: 'Bambini (SafeSearch & blocco contenuti adulti)',
      standard: 'Standard (Configurazione completa)'
    };
    showToast(`Preset Famiglia applicato: ${labels[preset]}.`);
  };

  const handleImportDecryptedFamilyProfile = (profile: PortableFamilyProfile) => {
    const today = new Date().toISOString().slice(0, 10);
    const enabledSet = new Set(profile.enabledSourceIds);
    updateConfigAndLogs((prev) => ({
      ...prev,
      upstreamDns: profile.upstreamDns,
      sources: prev.sources.map((s) => ({
        ...s,
        enabled: enabledSet.size > 0 ? enabledSet.has(s.id) : s.enabled
      })),
      familyQr: {
        ...prev.familyQr,
        activePreset: profile.preset,
        simpleModeEnabled: profile.simpleMode,
        lockAdvancedSettings: profile.lockAdvanced,
        lastExportedAt: today
      },
      antiPhishing: {
        ...prev.antiPhishing,
        enabled: true,
        nrdWindowDays: profile.nrdWindowDays,
        customProtectedBrands: Array.from(
          new Set([...profile.customBrands, ...prev.antiPhishing.customProtectedBrands])
        ),
        trustedDomains: Array.from(
          new Set([...profile.trustedDomains, ...prev.antiPhishing.trustedDomains])
        )
      },
      emailClipboardGuardian: {
        ...prev.emailClipboardGuardian,
        blockEmailPixels: profile.blockEmailPixels
      }
    }));
  };

  // --- Idea 05: Raggi X Privacy App & Firewall 3-Stati ---
  const handleSetAppFirewallMode = (
    packageName: string,
    appName: string,
    mode: AppFirewallMode
  ) => {
    updateConfigAndLogs((prev) => ({
      ...prev,
      appPrivacyXray: {
        ...prev.appPrivacyXray,
        perAppFirewall: {
          ...prev.appPrivacyXray.perAppFirewall,
          [packageName]: mode
        }
      }
    }));
    const label =
      mode === 'offline'
        ? 'Offline Totale (nessuna connessione)'
        : mode === 'wifi_only'
          ? 'Solo Wi-Fi (bloccata in 5G)'
          : 'Scudo DNS standard';
    showToast(`${appName}: modalità rete impostata su ${label}.`);
  };

  const handleToggleNightShield = (enabled: boolean) => {
    setConfig((prev) => ({
      ...prev,
      appPrivacyXray: {
        ...prev.appPrivacyXray,
        nightShieldEnabled: enabled
      }
    }));
    showToast(
      enabled
        ? 'Blocco ping notturni (00:00–06:00) attivato.'
        : 'Blocco ping notturni disattivato.'
    );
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
    triggerFileDownload(blob, 'nextshield.pac');
    showToast('File nextshield.pac scaricato per ColorOS 16 Wi-Fi Proxy.');
  };

  const handleExportJsonBackup = () => {
    const sanitizedConfig: AdAwayConfig = {
      ...config,
      piHoleSync: {
        ...config.piHoleSync,
        apiToken: ''
      }
    };
    const payload = {
      schema: 'adaway-next-backup-v7',
      exportedAt: new Date().toISOString(),
      targetAndroidApi: 36,
      deviceProfile: 'OnePlus 15 / ColorOS 16',
      config: sanitizedConfig
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    triggerFileDownload(blob, 'adaway-next-backup.json');
    showToast('Backup JSON esportato (token Pi-hole escluso per sicurezza).');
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
              NextShield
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
                Proposte Mockup (5)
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
                Console Live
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
                Proposte Mockup (5)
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
                setPhonePreviewMode('mockup');
              }}
              onOpenLiveConsole={() => navigateTo('overview')}
            />
          )}

          {activeNav === 'overview' && (
            <OverviewView
              key={`overview-${overviewViewKey}`}
              config={config}
              logs={logs}
              initialTab={overviewSubTab}
              onToggleProtection={handleToggleProtection}
              onChangeEngineMode={handleChangeEngineMode}
              onSimulatePacket={handleSimulatePacket}
              onClearLogs={handleClearLogs}
              onQuickAddRule={(list, domain) => handleAddRule(list, domain)}
              onAddTemporaryAllow={handleAddTemporaryAllow}
              onRemoveTemporaryAllow={handleRemoveTemporaryAllow}
              onToggleSource={handleToggleSource}
              onToggleAppBypass={handleToggleAppBypass}
              onUpdateWifiAutomation={handleUpdateWifiAutomation}
              onToggleUltraBatterySaver={handleToggleUltraBatterySaver}
              onUpdateBatteryOptimization={handleUpdateBatteryOptimization}
              onUpdatePrivacyReport={handleUpdatePrivacyReport}
              onApplyDnsLeakFix={handleApplyDnsLeakFix}
              onRerunDnsLeakDiagnostic={handleRerunDnsLeakDiagnostic}
              onUpdateTrackerBurstAlert={handleUpdateTrackerBurstAlert}
              onMitigateAppBurst={handleMitigateAppBurst}
              onMitigateAllBursts={handleMitigateAllBursts}
              onUpdateAntiPhishing={handleUpdateAntiPhishing}
              onSimulatePhishingThreat={handleSimulatePhishingThreat}
              onTrustPhishingDomain={handleTrustPhishingDomain}
              onRemoveTrustedPhishingDomain={handleRemoveTrustedPhishingDomain}
              onAddCustomProtectedBrand={handleAddCustomProtectedBrand}
              onRemoveCustomProtectedBrand={handleRemoveCustomProtectedBrand}
              onRecordInspectedPhishingThreat={handleRecordInspectedPhishingThreat}
              onDismissPhishingThreat={handleDismissPhishingThreat}
              onStartSelfHealing={handleStartSelfHealing}
              onConfirmSelfHealing={handleConfirmSelfHealing}
              onCancelSelfHealing={handleCancelSelfHealing}
              onRemoveSelfHealingException={handleRemoveSelfHealingException}
              onUpdateEmailGuardian={handleUpdateEmailGuardian}
              onAnalyzeClipboardUrl={handleAnalyzeClipboardUrl}
              onSimulateEmailPixelBlock={handleSimulateEmailPixelBlock}
              onNotify={showToast}
              onNavigateSection={(section) => {
                if (section === 'settings-pihole') navigateTo('settings', 'pihole');
                else if (section === 'settings-dns-privacy') navigateTo('settings', 'dns_privacy');
                else if (section === 'settings-family-qr') navigateTo('settings', 'family_qr');
                else if (section === 'settings-import') navigateTo('settings', 'import');
                else if (section === 'settings-coloros') navigateTo('settings', 'coloros');
                else if (section === 'apps-xray') navigateTo('apps', undefined, { apps: 'xray' });
                else if (section === 'apps-sentinel') navigateTo('apps', undefined, { apps: 'sentinel' });
                else if (section === 'apps') navigateTo('apps', undefined, { apps: 'split_tunnel' });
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
              onOpenImportSettings={() => navigateTo('settings', 'import')}
              onCompactListIndex={handleCompactListIndex}
              onResolveListConflicts={handleResolveListConflicts}
              onUpdateListOptimization={handleUpdateListOptimization}
            />
          )}

          {activeNav === 'apps' && (
            <AppsSplitTunnelView
              key={`apps-${appsViewKey}`}
              config={config}
              initialTab={appsSubTab}
              onToggleAppBypass={handleToggleAppBypass}
              onAddApp={handleAddApp}
              onUpdateNewAppSentinel={handleUpdateNewAppSentinel}
              onBlockSentinelSdks={handleBlockSentinelSdks}
              onTrustSentinelApp={handleTrustSentinelApp}
              onSplitTunnelSentinelApp={handleSplitTunnelSentinelApp}
              onSimulateNewAppInstall={handleSimulateNewAppInstall}
              onSetAppFirewallMode={handleSetAppFirewallMode}
              onToggleNightShield={handleToggleNightShield}
            />
          )}

          {activeNav === 'settings' && (
            <SettingsView
              key={`settings-${settingsViewKey}`}
              config={config}
              initialTab={settingsSubTab}
              onUpdatePiHoleSync={handleUpdatePiHoleSync}
              onSyncFromPiHoleNow={handleSyncFromPiHoleNow}
              onPushToPiHoleNow={handlePushToPiHoleNow}
              onRemovePendingPiHoleChange={handleRemovePendingPiHoleChange}
              onPausePiHoleRemote={handlePausePiHoleRemote}
              onResumePiHoleRemote={handleResumePiHoleRemote}
              onPiHoleRemoteMaintenance={handlePiHoleRemoteMaintenance}
              onUpdateUpstreamBenchmark={handleUpdateUpstreamBenchmark}
              onUpdateLinkCleaner={handleUpdateLinkCleaner}
              onToggleCnameHostWhitelist={handleToggleCnameHostWhitelist}
              onUpdateVpnCoexistence={handleUpdateVpnCoexistence}
              onUpdateCosmeticFilter={handleUpdateCosmeticFilter}
              onToggleColorOsTelemetryModule={handleToggleColorOsTelemetryModule}
              onUpdateWifiAutomation={handleUpdateWifiAutomation}
              onApplyImportBundle={handleApplyImportBundle}
              onExportFullBackup={handleExportJsonBackup}
              onRestoreFullBackup={handleRestoreFullBackup}
              onUpdateColorOs={handleUpdateColorOs}
              onChangeUpstreamDns={handleChangeUpstreamDns}
              onChangeDnsBlockResponse={handleChangeDnsBlockResponse}
              onDownloadPac={handleDownloadPac}
              onUpdateFamilyQr={handleUpdateFamilyQr}
              onApplyFamilyPreset={handleApplyFamilyPreset}
              onImportDecryptedFamilyProfile={handleImportDecryptedFamilyProfile}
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
            onPushToPiHoleNow={handlePushToPiHoleNow}
            onPausePiHoleRemote={handlePausePiHoleRemote}
            onResumePiHoleRemote={handleResumePiHoleRemote}
            onPiHoleRemoteMaintenance={handlePiHoleRemoteMaintenance}
            onToggleUltraBatterySaver={handleToggleUltraBatterySaver}
            onQuickAddRule={(list, domain) => handleAddRule(list, domain)}
            onAddTemporaryAllow={handleAddTemporaryAllow}
            onRemoveTemporaryAllow={handleRemoveTemporaryAllow}
            onClearLogs={handleClearLogs}
            onOpenSettingsTab={(tab) => navigateTo('settings', tab)}
            onOpenSection={(section) => navigateTo(section)}
            onUpdateWifiAutomation={handleUpdateWifiAutomation}
            onChangeUpstreamDns={handleChangeUpstreamDns}
            onExportFullBackup={handleExportJsonBackup}
            onCompactListIndex={handleCompactListIndex}
            onBlockSentinelSdks={handleBlockSentinelSdks}
            onApplyDnsLeakFix={handleApplyDnsLeakFix}
            onMitigateAllBursts={handleMitigateAllBursts}
            onUpdateAntiPhishing={handleUpdateAntiPhishing}
            onSimulatePhishingThreat={handleSimulatePhishingThreat}
            onStartSelfHealing={handleStartSelfHealing}
            onDisableSimpleMode={() => handleUpdateFamilyQr({ simpleModeEnabled: false })}
            onSetAppFirewallMode={handleSetAppFirewallMode}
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
              onPushToPiHoleNow={handlePushToPiHoleNow}
              onPausePiHoleRemote={handlePausePiHoleRemote}
              onResumePiHoleRemote={handleResumePiHoleRemote}
              onPiHoleRemoteMaintenance={handlePiHoleRemoteMaintenance}
              onToggleUltraBatterySaver={handleToggleUltraBatterySaver}
              onQuickAddRule={(list, domain) => handleAddRule(list, domain)}
              onAddTemporaryAllow={handleAddTemporaryAllow}
              onRemoveTemporaryAllow={handleRemoveTemporaryAllow}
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
              onExportFullBackup={handleExportJsonBackup}
              onCompactListIndex={handleCompactListIndex}
              onBlockSentinelSdks={handleBlockSentinelSdks}
              onApplyDnsLeakFix={handleApplyDnsLeakFix}
              onMitigateAllBursts={handleMitigateAllBursts}
              onUpdateAntiPhishing={handleUpdateAntiPhishing}
              onSimulatePhishingThreat={handleSimulatePhishingThreat}
              onStartSelfHealing={handleStartSelfHealing}
              onDisableSimpleMode={() => handleUpdateFamilyQr({ simpleModeEnabled: false })}
              onSetAppFirewallMode={handleSetAppFirewallMode}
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
