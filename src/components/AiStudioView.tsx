import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Cpu,
  Database,
  FileWarning,
  Layers,
  Loader2,
  Send,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Upload,
  Wand2,
  Wrench,
  Zap
} from 'lucide-react';
import {
  buildWeeklyDigestRequestPayload,
  extractRecentBlockedForApp,
  runParallelWithConcurrency,
  type AiDomainExplanation,
  type AiGeneratedRulePack,
  type AiPhishingScanResult,
  type AiPrivacyDigestResult,
  type AiRepairDiagnosis,
  type AiServerCacheTelemetry
} from '../engine/aiShieldEngine';
import type {
  AdAwayConfig,
  TemporaryAllowDurationMinutes,
  TrafficLogEntry
} from '../engine/types';

export type AiToolTabId = 'explain' | 'repair' | 'phishing' | 'rules' | 'digest';

interface AiStudioViewProps {
  config: AdAwayConfig;
  logs: TrafficLogEntry[];
  initialTool?: AiToolTabId;
  onQuickAddRule: (list: 'blacklist' | 'whitelist', domain: string) => void;
  onAddTemporaryAllow: (domain: string, durationMinutes: TemporaryAllowDurationMinutes) => void;
  onApplyAiRulePack: (rules: Array<{ action: 'block' | 'allow'; domain: string }>, syncPiHole: boolean) => void;
  onApplyDigestOptimization: () => void;
  onNotify: (message: string) => void;
}

const EXPLAIN_PRESETS = [
  'metrics-eu.edge-trk.net',
  'graph.instagram.com',
  'breeno-telemetry.heytap.com'
];

const RULE_PROMPT_CHIPS = [
  'Blocca Reels e Shorts dopo le 22:00 ma lascia attivi i video normali e WhatsApp',
  'Blocca tutti gli SDK pubblicitari dei giochi mobile senza rompere il multiplayer',
  'Stop telemetria OEM ColorOS e tracking tastiera'
];

async function postAiEndpoint<T>(url: string, body: unknown): Promise<T> {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body)
  });
  const data = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) {
    throw new Error(data.error || `Errore server AI (${res.status})`);
  }
  return data;
}

export const AiStudioView: React.FC<AiStudioViewProps> = ({
  config,
  logs,
  initialTool = 'repair',
  onQuickAddRule,
  onAddTemporaryAllow,
  onApplyAiRulePack,
  onApplyDigestOptimization,
  onNotify
}) => {
  const [activeTool, setActiveTool] = useState<AiToolTabId>(initialTool);
  const [cacheTelemetry, setCacheTelemetry] = useState<AiServerCacheTelemetry | null>(null);

  // 01 — AI Spiega-Dominio
  const [domainInput, setDomainInput] = useState('metrics-eu.edge-trk.net');
  const [explainLoading, setExplainLoading] = useState(false);
  const [explainError, setExplainError] = useState<string | null>(null);
  const [explainResult, setExplainResult] = useState<AiDomainExplanation | null>(null);
  const [recentExplanations, setRecentExplanations] = useState<AiDomainExplanation[]>([]);

  // 02 — AI Ripara-App (Diff 15s)
  const [repairAppInput, setRepairAppInput] = useState('Zalando');
  const [repairLoading, setRepairLoading] = useState(false);
  const [repairError, setRepairError] = useState<string | null>(null);
  const [repairResult, setRepairResult] = useState<AiRepairDiagnosis | null>(null);

  // 03 — AI Anti-Truffa SMS / Link / Screenshot
  const [phishText, setPhishText] = useState(
    'Il tuo pacco Poste è bloccato al centro smistamento. Paga 1,99 EUR su https://poste-ritiro-veloce.xyz per evitare il reso.'
  );
  const [phishUrl, setPhishUrl] = useState('poste-ritiro-veloce.xyz');
  const [phishImageData, setPhishImageData] = useState<{
    base64: string;
    mimeType: string;
    fileName: string;
  } | null>(null);
  const [phishLoading, setPhishLoading] = useState(false);
  const [phishError, setPhishError] = useState<string | null>(null);
  const [phishResult, setPhishResult] = useState<AiPhishingScanResult | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // 04 — AI Regole Smart
  const [rulePrompt, setRulePrompt] = useState(RULE_PROMPT_CHIPS[0]);
  const [syncPiHoleRules, setSyncPiHoleRules] = useState(true);
  const [rulesLoading, setRulesLoading] = useState(false);
  const [rulesError, setRulesError] = useState<string | null>(null);
  const [rulesResult, setRulesResult] = useState<AiGeneratedRulePack | null>(null);

  // 05 — AI Digest Privacy & Ottimizzatore
  const [digestLoading, setDigestLoading] = useState(false);
  const [digestError, setDigestError] = useState<string | null>(null);
  const [digestResult, setDigestResult] = useState<AiPrivacyDigestResult | null>(null);
  const [digestApplied, setDigestApplied] = useState(false);

  const refreshCacheTelemetry = useCallback(async () => {
    try {
      const res = await fetch('/api/ai/cache-stats');
      if (res.ok) {
        const data = (await res.json()) as AiServerCacheTelemetry;
        setCacheTelemetry(data);
      }
    } catch {
      // Ignore transient telemetry fetch issues
    }
  }, []);

  useEffect(() => {
    void refreshCacheTelemetry();
  }, [refreshCacheTelemetry]);

  const recentBlockedPreview = useMemo(
    () => extractRecentBlockedForApp(logs, repairAppInput),
    [logs, repairAppInput]
  );

  // Handlers
  const handleExplainDomain = async (targetDomain?: string) => {
    const query = (targetDomain ?? domainInput).trim();
    if (!query) {
      setExplainError('Inserisci un dominio DNS da analizzare.');
      return;
    }
    setDomainInput(query);
    setExplainLoading(true);
    setExplainError(null);
    try {
      const data = await postAiEndpoint<AiDomainExplanation>('/api/ai/explain-domain', {
        domain: query
      });
      setExplainResult(data);
      setRecentExplanations((prev) => {
        const filtered = prev.filter((item) => item.domain !== data.domain);
        return [data, ...filtered].slice(0, 5);
      });
      void refreshCacheTelemetry();
    } catch (err) {
      setExplainError(err instanceof Error ? err.message : 'Errore analisi dominio.');
    } finally {
      setExplainLoading(false);
    }
  };

  const handleBatchParallelExplain = async () => {
    setExplainLoading(true);
    setExplainError(null);
    try {
      const results = await runParallelWithConcurrency(EXPLAIN_PRESETS, 3, async (host) =>
        postAiEndpoint<AiDomainExplanation>('/api/ai/explain-domain', { domain: host })
      );
      if (results[0]) setExplainResult(results[0]);
      setRecentExplanations(results);
      onNotify(`Analizzati ${results.length} domini in parallelo (worker pool ×3 + cache LRU).`);
      void refreshCacheTelemetry();
    } catch (err) {
      setExplainError(err instanceof Error ? err.message : 'Errore analisi parallela.');
    } finally {
      setExplainLoading(false);
    }
  };

  const handleRepairApp = async () => {
    setRepairLoading(true);
    setRepairError(null);
    try {
      const payload = extractRecentBlockedForApp(logs, repairAppInput);
      const data = await postAiEndpoint<AiRepairDiagnosis>('/api/ai/repair-app', payload);
      setRepairResult(data);
      void refreshCacheTelemetry();
    } catch (err) {
      setRepairError(err instanceof Error ? err.message : 'Errore diagnosi app.');
    } finally {
      setRepairLoading(false);
    }
  };

  const handleScreenshotUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
      setPhishError('Seleziona un’immagine PNG, JPG o WEBP.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const base64 = result.includes(',') ? result.split(',')[1] ?? '' : result;
      setPhishImageData({ base64, mimeType: file.type, fileName: file.name });
      setPhishError(null);
    };
    reader.readAsDataURL(file);
  };

  const handleScanPhishing = async () => {
    setPhishLoading(true);
    setPhishError(null);
    try {
      const data = await postAiEndpoint<AiPhishingScanResult>('/api/ai/scan-phishing', {
        text: phishText,
        url: phishUrl,
        imageBase64: phishImageData?.base64,
        imageMimeType: phishImageData?.mimeType
      });
      setPhishResult(data);
      void refreshCacheTelemetry();
    } catch (err) {
      setPhishError(err instanceof Error ? err.message : 'Errore scansione anti-truffa.');
    } finally {
      setPhishLoading(false);
    }
  };

  const handleGenerateRules = async (customPrompt?: string) => {
    const prompt = (customPrompt ?? rulePrompt).trim();
    if (prompt.length < 4) {
      setRulesError('Scrivi una descrizione chiara di ciò che vuoi bloccare o consentire.');
      return;
    }
    setRulePrompt(prompt);
    setRulesLoading(true);
    setRulesError(null);
    try {
      const data = await postAiEndpoint<AiGeneratedRulePack>('/api/ai/generate-rules', {
        prompt,
        syncPiHole: syncPiHoleRules
      });
      setRulesResult(data);
      void refreshCacheTelemetry();
    } catch (err) {
      setRulesError(err instanceof Error ? err.message : 'Errore generazione regole.');
    } finally {
      setRulesLoading(false);
    }
  };

  const handleGenerateDigest = async () => {
    setDigestLoading(true);
    setDigestError(null);
    setDigestApplied(false);
    try {
      const payload = buildWeeklyDigestRequestPayload(config, logs);
      const data = await postAiEndpoint<AiPrivacyDigestResult>('/api/ai/privacy-digest', payload);
      setDigestResult(data);
      void refreshCacheTelemetry();
    } catch (err) {
      setDigestError(err instanceof Error ? err.message : 'Errore generazione digest.');
    } finally {
      setDigestLoading(false);
    }
  };

  const tools: Array<{ id: AiToolTabId; code: string; label: string; icon: React.ReactNode }> = [
    { id: 'explain', code: '01', label: 'Spiega-Dominio', icon: <Sparkles className="w-3.5 h-3.5" /> },
    { id: 'repair', code: '02', label: 'Ripara-App 15s', icon: <Wrench className="w-3.5 h-3.5" /> },
    { id: 'phishing', code: '03', label: 'Anti-Truffa SMS', icon: <FileWarning className="w-3.5 h-3.5" /> },
    { id: 'rules', code: '04', label: 'Regole Smart', icon: <Wand2 className="w-3.5 h-3.5" /> },
    { id: 'digest', code: '05', label: 'Digest Privacy', icon: <Layers className="w-3.5 h-3.5" /> }
  ];

  return (
    <div className="space-y-6" data-testid="ai-studio-view">
      {/* Stile 03 (Schermata 03) — Cobalt Gradient Hero: Ripara un'app che non carica */}
      <section
        data-testid="style3-ai-hero"
        className="rounded-[26px] bg-gradient-to-br from-[#2563EB] via-[#1D4ED8] to-[#1E3A8A] border border-[#3B82F6]/60 p-6 text-white space-y-4"
      >
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="space-y-1.5 max-w-xl">
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#DBEAFE]">
              <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
              <span>NextShield AI Studio · On-Demand</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-white">
              Ripara un’app che non carica
            </h1>
            <p className="text-xs sm:text-sm text-[#DBEAFE] leading-relaxed">
              Analisi istantanea degli ultimi 15 secondi di query DNS bloccate: individua il singolo
              dominio da sbloccare senza disattivare lo scudo.
            </p>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              setActiveTool('repair');
              void handleRepairApp();
            }}
            className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 w-full lg:w-auto"
          >
            <input
              type="text"
              value={repairAppInput}
              onChange={(e) => setRepairAppInput(e.target.value)}
              aria-label="Nome app da riparare"
              placeholder="Es. Zalando, RaiPlay, Poste..."
              className="px-4 py-2.5 rounded-full bg-[#0B1528]/45 border border-white/20 text-sm text-white placeholder:text-[#BFDBFE] focus:outline-none focus:border-[#C7DDFE] sm:w-56"
            />
            <button
              type="submit"
              disabled={repairLoading}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-full bg-[#C7DDFE] hover:bg-white text-[#0B1528] text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer disabled:opacity-60"
            >
              {repairLoading ? (
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
              ) : (
                <Wrench className="w-4 h-4" aria-hidden="true" />
              )}
              <span>Analizza e ripara</span>
            </button>
          </form>
        </div>
      </section>

      {/* Stile 03 — 2x2 Tactile Squircle AI Tool Grid + Ripara-App Quick Pill */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        {(
          [
            {
              id: 'phishing' as AiToolTabId,
              title: 'Controlla SMS e Link',
              subtitle: 'Scansione anti-truffa testo e screenshot',
              icon: FileWarning,
              accent: 'bg-[#F59E0B]/15 text-[#FCD34D]'
            },
            {
              id: 'digest' as AiToolTabId,
              title: 'Audit Privacy',
              subtitle: 'Digest settimanale & ottimizzazioni 1 tap',
              icon: Layers,
              accent: 'bg-[#10B981]/15 text-[#34D399]'
            },
            {
              id: 'explain' as AiToolTabId,
              title: 'Spiega Dominio',
              subtitle: 'Verdetto immediato + batch parallelo ×3',
              icon: Sparkles,
              accent: 'bg-[#3B82F6]/20 text-[#93C5FD]'
            },
            {
              id: 'rules' as AiToolTabId,
              title: 'Regole in Italiano',
              subtitle: 'Genera blocchi smart sincronizzati Pi-hole',
              icon: Wand2,
              accent: 'bg-[#818CF8]/20 text-[#C7DDFE]'
            }
          ] as const
        ).map((card) => {
          const Icon = card.icon;
          const active = activeTool === card.id;
          return (
            <button
              key={card.id}
              type="button"
              onClick={() => setActiveTool(card.id)}
              className={`rounded-[22px] p-4 text-left transition-all cursor-pointer border flex flex-col justify-between min-h-[124px] ${
                active
                  ? 'bg-[#C7DDFE] border-[#DBEAFE] text-[#0B1528]'
                  : 'bg-[#142646] border-[#1E3764] text-[#F1F5F9] hover:bg-[#192F57]'
              }`}
            >
              <span
                className={`w-9 h-9 rounded-2xl inline-flex items-center justify-center ${
                  active ? 'bg-[#0B1528]/12 text-[#1D4ED8]' : card.accent
                }`}
              >
                <Icon className="w-4 h-4" aria-hidden="true" />
              </span>
              <div className="mt-3">
                <p className="text-sm font-semibold tracking-tight">{card.title}</p>
                <p
                  className={`mt-0.5 text-[11px] leading-snug ${
                    active ? 'text-[#1E3A5F]' : 'text-[#93B4E2]'
                  }`}
                >
                  {card.subtitle}
                </p>
              </div>
            </button>
          );
        })}
      </div>

      {/* Parallelism & Caching Telemetry Cards */}
      <div
        data-testid="parallelism-caching-strip"
        className="grid grid-cols-1 sm:grid-cols-3 gap-3"
      >
        <div className="rounded-[20px] bg-[#142646] border border-[#1E3764] p-4 flex items-start gap-3">
          <Database className="w-4 h-4 text-[#3B82F6] shrink-0 mt-0.5" aria-hidden="true" />
          <div className="min-w-0">
            <p className="text-[11px] font-semibold text-[#93C5FD]">Cache AI TTL-LRU (15m)</p>
            <p
              data-testid="ai-cache-hit-rate"
              className="text-sm font-bold font-mono tabular-nums text-white mt-0.5"
            >
              {cacheTelemetry
                ? `${cacheTelemetry.size}/${cacheTelemetry.maxEntries} voci · ${cacheTelemetry.hitRatePercent}% hit`
                : 'Attiva (128 voci max)'}
            </p>
            <p className="text-[11px] text-[#A3BBE0]">Risposte ripetute servite in &lt;1ms da RAM</p>
          </div>
        </div>

        <div className="rounded-[20px] bg-[#142646] border border-[#1E3764] p-4 flex items-start gap-3">
          <Zap className="w-4 h-4 text-[#10B981] shrink-0 mt-0.5" aria-hidden="true" />
          <div className="min-w-0">
            <p className="text-[11px] font-semibold text-[#93C5FD]">Parallelismo Android 16</p>
            <p className="text-sm font-bold font-mono text-white mt-0.5">
              DoH Racing ×2 · Sync Liste ×4
            </p>
            <p className="text-[11px] text-[#A3BBE0]">Happy Eyeballs DNS + Coroutine Pool I/O</p>
          </div>
        </div>

        <div className="rounded-[20px] bg-[#142646] border border-[#1E3764] p-4 flex items-start gap-3">
          <Cpu className="w-4 h-4 text-[#818CF8] shrink-0 mt-0.5" aria-hidden="true" />
          <div className="min-w-0">
            <p className="text-[11px] font-semibold text-[#93C5FD]">
              Cache DNS Serve-Stale (OnePlus 15)
            </p>
            <p className="text-sm font-bold font-mono text-white mt-0.5">
              4.096 host · ETag HTTP 304
            </p>
            <p className="text-[11px] text-[#A3BBE0]">Refresh in background + zero re-download</p>
          </div>
        </div>
      </div>

      {/* 5-Tool Segmented Selector */}
      <div
        role="tablist"
        aria-label="Strumenti AI NextShield"
        className="inline-flex flex-wrap p-1.5 rounded-2xl md:rounded-full bg-[#142646] border border-[#1E3764] gap-1"
      >
        {tools.map((tool) => {
          const active = activeTool === tool.id;
          return (
            <button
              key={tool.id}
              type="button"
              role="tab"
              aria-selected={active}
              data-testid={`ai-tab-${tool.id}`}
              onClick={() => setActiveTool(tool.id)}
              className={`inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-full whitespace-nowrap transition-colors cursor-pointer ${
                active
                  ? 'bg-[#C7DDFE] text-[#0B1528]'
                  : 'text-[#A3BBE0] hover:text-white'
              }`}
            >
              {tool.icon}
              <span className="font-mono text-[10.5px] opacity-75">{tool.code}</span>
              <span>{tool.label}</span>
            </button>
          );
        })}
      </div>

      {/* 01 — AI Spiega-Dominio & Verdetto 1 Tap */}
      {activeTool === 'explain' && (
        <section
          data-testid="ai-panel-explain"
          className="rounded-[26px] bg-white dark:bg-[#142646] border border-[#DCE7F7] dark:border-[#1E3764] p-6 space-y-5"
        >
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-[#0F1C2E] dark:text-white">
                01 · AI Spiega-Dominio &amp; Verdetto 1 Tap
              </h2>
              <p className="text-xs text-[#52698A] dark:text-[#A3BBE0]">
                Chiedi cos’è un host criptico del registro DNS prima di bloccarlo o sbloccarlo.
              </p>
            </div>
            <button
              type="button"
              data-testid="ai-explain-parallel-btn"
              disabled={explainLoading}
              onClick={handleBatchParallelExplain}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-semibold bg-[#EEF4FC] dark:bg-[#1E3764] hover:bg-[#DCE7F7] dark:hover:bg-[#27467C] text-[#0F1C2E] dark:text-[#F1F5F9] cursor-pointer disabled:opacity-60 self-start"
            >
              <Zap className="w-3.5 h-3.5 text-[#3B82F6]" aria-hidden="true" />
              <span>Analizza 3 host in parallelo</span>
            </button>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void handleExplainDomain();
            }}
            className="flex flex-col sm:flex-row gap-3"
          >
            <label htmlFor="ai-explain-domain-input" className="sr-only">
              Dominio da spiegare con AI
            </label>
            <input
              id="ai-explain-domain-input"
              type="text"
              value={domainInput}
              onChange={(e) => setDomainInput(e.target.value)}
              placeholder="es. metrics-eu.edge-trk.net"
              className="flex-1 px-4 py-2.5 text-sm font-mono bg-[#EEF4FC] dark:bg-[#0E1B33] rounded-full text-[#0F1C2E] dark:text-white placeholder:text-[#6B83A6] focus:outline-none focus:ring-2 focus:ring-[#3B82F6]"
            />
            <button
              type="submit"
              data-testid="ai-explain-submit-btn"
              disabled={explainLoading}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-full text-xs font-semibold bg-[#3B82F6] hover:bg-[#2563EB] text-white cursor-pointer disabled:opacity-60"
            >
              {explainLoading ? (
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
              ) : (
                <Sparkles className="w-4 h-4" aria-hidden="true" />
              )}
              <span>Analizza Host</span>
            </button>
          </form>

          <div className="flex flex-wrap items-center gap-2 text-xs text-[#52698A] dark:text-[#A3BBE0]">
            <span>Prova subito:</span>
            {EXPLAIN_PRESETS.map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => void handleExplainDomain(preset)}
                className="px-3 py-1 rounded-full bg-[#EEF4FC] dark:bg-[#0E1B33] hover:bg-[#DCE7F7] dark:hover:bg-[#1E3764] font-mono text-[11px] text-[#0F1C2E] dark:text-[#C7DDFE] cursor-pointer"
              >
                {preset}
              </button>
            ))}
          </div>

          {explainError && (
            <div
              role="alert"
              data-testid="ai-explain-error"
              className="rounded-[18px] bg-[#FFF1F2] dark:bg-[#FB7185]/15 border border-[#FECDD3] dark:border-[#FB7185]/35 px-4 py-3 text-xs text-[#9F1239] dark:text-[#FECDD3]"
            >
              {explainError}
            </div>
          )}

          {explainResult && (
            <div
              data-testid="ai-explain-result"
              className="rounded-[22px] bg-[#EEF4FC] dark:bg-[#0E1B33] border border-[#3B82F6]/30 p-5 space-y-4"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="font-mono text-base font-bold text-[#0F1C2E] dark:text-white">
                    {explainResult.domain}
                  </p>
                  <p className="text-xs text-[#52698A] dark:text-[#A3BBE0] mt-0.5">
                    {explainResult.owner} · {explainResult.category}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`px-3 py-1 rounded-full text-xs font-semibold ${
                      explainResult.verdict === 'safe_to_block'
                        ? 'bg-[#10B981]/15 text-[#047857] dark:text-[#34D399]'
                        : explainResult.verdict === 'caution'
                          ? 'bg-[#F59E0B]/15 text-[#B45309] dark:text-[#FBBF24]'
                          : 'bg-[#3B82F6]/15 text-[#1D4ED8] dark:text-[#93C5FD]'
                    }`}
                  >
                    Rischio Rottura: {explainResult.breakRiskPercent}%
                  </span>
                  {explainResult.cached !== undefined && (
                    <span className="px-2.5 py-1 rounded-full text-[11px] font-mono bg-white dark:bg-[#142646] text-[#52698A] dark:text-[#93C5FD]">
                      {explainResult.cached ? 'Cache RAM' : 'Motore AI'} · {explainResult.latencyMs ?? 1}ms
                    </span>
                  )}
                </div>
              </div>

              <p className="text-sm text-[#0F1C2E] dark:text-[#DCE8F8] leading-relaxed">
                {explainResult.summary}
              </p>

              <div className="flex flex-wrap gap-2.5">
                <button
                  type="button"
                  data-testid="ai-explain-block-btn"
                  onClick={() => onQuickAddRule('blacklist', explainResult.domain)}
                  className="px-4 py-2 rounded-full text-xs font-semibold bg-[#FB7185] hover:bg-[#E11D48] text-white cursor-pointer transition-colors"
                >
                  Blocca Ora
                </button>
                <button
                  type="button"
                  data-testid="ai-explain-allow5m-btn"
                  onClick={() => onAddTemporaryAllow(explainResult.domain, 5)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-semibold bg-white dark:bg-[#1E3764] hover:bg-[#DCE7F7] dark:hover:bg-[#27467C] text-[#0F1C2E] dark:text-white cursor-pointer transition-colors"
                >
                  <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Consenti 5m</span>
                </button>
                <button
                  type="button"
                  onClick={() => onQuickAddRule('whitelist', explainResult.domain)}
                  className="px-4 py-2 rounded-full text-xs font-semibold bg-white dark:bg-[#142646] border border-[#DCE7F7] dark:border-[#233B66] text-[#0F1C2E] dark:text-[#C7DDFE] cursor-pointer"
                >
                  Aggiungi a Whitelist
                </button>
              </div>
            </div>
          )}

          {recentExplanations.length > 0 && (
            <div className="space-y-2">
              <p className="text-xs font-semibold text-[#52698A] dark:text-[#93C5FD]">
                Analizzati di recente (in cache)
              </p>
              <div className="divide-y divide-[#DCE7F7] dark:divide-[#1E3764] rounded-[18px] bg-[#F7FAFF] dark:bg-[#0E1B33] overflow-hidden">
                {recentExplanations.map((item) => (
                  <button
                    key={item.domain}
                    type="button"
                    onClick={() => setExplainResult(item)}
                    className="w-full px-4 py-2.5 flex items-center justify-between gap-2 text-left hover:bg-[#EEF4FC] dark:hover:bg-[#142646] cursor-pointer"
                  >
                    <span className="font-mono text-xs text-[#0F1C2E] dark:text-white break-all leading-snug">
                      {item.domain}
                    </span>
                    <span className="text-[11px] font-semibold text-[#2563EB] dark:text-[#93C5FD] shrink-0">
                      Rischio {item.breakRiskPercent}%
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </section>
      )}

      {/* 02 — AI Ripara-App & Sito Rotto (Diff DNS 15s) */}
      {activeTool === 'repair' && (
        <section
          data-testid="ai-panel-repair"
          className="rounded-[26px] bg-white dark:bg-[#142646] border border-[#DCE7F7] dark:border-[#1E3764] p-6 space-y-5"
        >
          <div>
            <h2 className="text-base font-semibold text-[#0F1C2E] dark:text-white">
              02 · AI Ripara-App &amp; Sito Rotto (Diff DNS 15s)
            </h2>
            <p className="text-xs text-[#52698A] dark:text-[#A3BBE0]">
              L’AI analizza i domini bloccati negli ultimi 15 secondi, scarta i veri tracker e isola
              l’unico dominio tecnico colpevole.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row gap-3">
            <label htmlFor="ai-repair-app-input" className="sr-only">
              Nome app o sito da riparare
            </label>
            <input
              id="ai-repair-app-input"
              type="text"
              value={repairAppInput}
              onChange={(e) => setRepairAppInput(e.target.value)}
              placeholder="es. Zalando, DAZN, PosteID"
              className="flex-1 px-4 py-2.5 text-sm bg-[#EEF4FC] dark:bg-[#0E1B33] rounded-full text-[#0F1C2E] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#3B82F6]"
            />
            <button
              type="button"
              data-testid="ai-repair-run-btn"
              disabled={repairLoading}
              onClick={handleRepairApp}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-full text-xs font-semibold bg-[#3B82F6] hover:bg-[#2563EB] text-white cursor-pointer disabled:opacity-60"
            >
              {repairLoading ? (
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
              ) : (
                <Wrench className="w-4 h-4" aria-hidden="true" />
              )}
              <span>Diagnostica ultimi 15s ({recentBlockedPreview.blockedDomains.length} host)</span>
            </button>
          </div>

          {repairError && (
            <div
              role="alert"
              className="rounded-[18px] bg-[#FFF1F2] dark:bg-[#FB7185]/15 border border-[#FECDD3] dark:border-[#FB7185]/35 px-4 py-3 text-xs text-[#9F1239] dark:text-[#FECDD3]"
            >
              {repairError}
            </div>
          )}

          {repairResult && (
            <div data-testid="ai-repair-result" className="space-y-4">
              <div className="rounded-[22px] bg-[#ECFDF5] dark:bg-[#10B981]/15 border border-[#A7F3D0] dark:border-[#34D399]/40 p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[#065F46] dark:text-[#34D399]">
                    Dominio tecnico necessario · Confidenza {repairResult.confidencePercent}%
                  </span>
                  <span className="text-[11px] font-mono text-[#047857] dark:text-[#A7F3D0]">
                    {repairResult.analyzedCount} bloccati analizzati → 1 causa isolata
                  </span>
                </div>
                <p className="font-mono text-base font-bold text-[#0F1C2E] dark:text-white">
                  {repairResult.culpritDomain}
                </p>
                <p className="text-xs text-[#065F46] dark:text-[#D1FAE5]">
                  {repairResult.culpritReason}
                </p>
                <div className="flex flex-wrap gap-2.5 pt-1">
                  <button
                    type="button"
                    data-testid="ai-repair-apply-btn"
                    onClick={() => onQuickAddRule('whitelist', repairResult.culpritDomain)}
                    className="px-4 py-2 rounded-full text-xs font-semibold bg-[#3B82F6] hover:bg-[#2563EB] text-white cursor-pointer"
                  >
                    Applica Whitelist Chirurgica
                  </button>
                  <button
                    type="button"
                    onClick={() => onAddTemporaryAllow(repairResult.culpritDomain, 5)}
                    className="px-4 py-2 rounded-full text-xs font-semibold bg-white dark:bg-[#142646] text-[#0F1C2E] dark:text-white cursor-pointer"
                  >
                    Sblocca solo 5 minuti
                  </button>
                </div>
              </div>

              {repairResult.discardedTrackers.length > 0 && (
                <div className="rounded-[20px] bg-[#EEF4FC] dark:bg-[#0E1B33] p-4 space-y-2">
                  <p className="text-xs font-semibold text-[#52698A] dark:text-[#93C5FD]">
                    {repairResult.discardedTrackers.length} tracker scartati (restano bloccati)
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {repairResult.discardedTrackers.map((host) => (
                      <span
                        key={host}
                        className="px-2.5 py-1 rounded-full bg-[#FFF1F2] dark:bg-[#FB7185]/15 text-[#9F1239] dark:text-[#FDA4AF] font-mono text-[11px]"
                      >
                        {host}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </section>
      )}

      {/* 03 — AI Anti-Truffa SMS, Link & Screenshot */}
      {activeTool === 'phishing' && (
        <section
          data-testid="ai-panel-phishing"
          className="rounded-[26px] bg-white dark:bg-[#142646] border border-[#DCE7F7] dark:border-[#1E3764] p-6 space-y-5"
        >
          <div>
            <h2 className="text-base font-semibold text-[#0F1C2E] dark:text-white">
              03 · AI Anti-Truffa SMS, Link &amp; Screenshot
            </h2>
            <p className="text-xs text-[#52698A] dark:text-[#A3BBE0]">
              Incolla un messaggio sospetto, un link o carica uno screenshot SMS/WhatsApp: l’AI
              smaschera il phishing e lo blocca su Telefono &amp; Pi-hole.
            </p>
          </div>

          <div className="space-y-3">
            <label htmlFor="ai-phish-text" className="sr-only">
              Testo SMS o WhatsApp sospetto
            </label>
            <textarea
              id="ai-phish-text"
              rows={3}
              value={phishText}
              onChange={(e) => setPhishText(e.target.value)}
              placeholder="Incolla qui il testo dell'SMS o email sospetta..."
              className="w-full px-4 py-3 text-sm bg-[#EEF4FC] dark:bg-[#0E1B33] rounded-[18px] text-[#0F1C2E] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#3B82F6]"
            />

            <div className="flex flex-col sm:flex-row gap-3">
              <label htmlFor="ai-phish-url" className="sr-only">
                Link sospetto opzionale
              </label>
              <input
                id="ai-phish-url"
                type="text"
                value={phishUrl}
                onChange={(e) => setPhishUrl(e.target.value)}
                placeholder="URL sospetto (opzionale)"
                className="flex-1 px-4 py-2.5 text-sm font-mono bg-[#EEF4FC] dark:bg-[#0E1B33] rounded-full text-[#0F1C2E] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#3B82F6]"
              />

              <input
                ref={fileInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={handleScreenshotUpload}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-full text-xs font-semibold bg-[#EEF4FC] dark:bg-[#1E3764] text-[#0F1C2E] dark:text-[#F1F5F9] cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{phishImageData ? phishImageData.fileName : 'Carica screenshot'}</span>
              </button>

              <button
                type="button"
                data-testid="ai-phish-scan-btn"
                disabled={phishLoading}
                onClick={handleScanPhishing}
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-full text-xs font-semibold bg-[#3B82F6] hover:bg-[#2563EB] text-white cursor-pointer disabled:opacity-60"
              >
                {phishLoading ? (
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                ) : (
                  <ShieldAlert className="w-4 h-4" aria-hidden="true" />
                )}
                <span>Scansiona Truffa</span>
              </button>
            </div>
          </div>

          {phishError && (
            <div
              role="alert"
              className="rounded-[18px] bg-[#FFF1F2] dark:bg-[#FB7185]/15 border border-[#FECDD3] dark:border-[#FB7185]/35 px-4 py-3 text-xs text-[#9F1239] dark:text-[#FECDD3]"
            >
              {phishError}
            </div>
          )}

          {phishResult && (
            <div
              data-testid="ai-phish-result"
              className={`rounded-[22px] p-5 border space-y-4 ${
                phishResult.verdict === 'phishing'
                  ? 'bg-[#FFF1F2] dark:bg-[#FB7185]/15 border-[#FECDD3] dark:border-[#FB7185]/40'
                  : phishResult.verdict === 'suspicious'
                    ? 'bg-[#FFFBEB] dark:bg-[#F59E0B]/15 border-[#FDE68A] dark:border-[#F59E0B]/40'
                    : 'bg-[#ECFDF5] dark:bg-[#10B981]/15 border-[#A7F3D0] dark:border-[#34D399]/40'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <AlertTriangle className="w-5 h-5 text-[#E11D48] dark:text-[#FB7185]" aria-hidden="true" />
                  <p className="text-sm font-bold text-[#0F1C2E] dark:text-white">
                    {phishResult.verdict === 'phishing'
                      ? `TRUFFA RILEVATA · ${phishResult.confidencePercent}% Phishing`
                      : phishResult.verdict === 'suspicious'
                        ? `SOSPETTO · ${phishResult.confidencePercent}% Rischio`
                        : `NESSUNA TRUFFA RILEVATA (${phishResult.confidencePercent}%)`}
                  </p>
                </div>
                {phishResult.detectedUrl && (
                  <span className="font-mono text-xs font-bold px-3 py-1 rounded-full bg-white/80 dark:bg-[#0B1528] text-[#0F1C2E] dark:text-[#FDA4AF]">
                    {phishResult.detectedUrl}
                  </span>
                )}
              </div>

              <ul className="space-y-1.5 text-xs text-[#0F1C2E] dark:text-[#F1F5F9]">
                {phishResult.findings.map((finding) => (
                  <li key={finding} className="flex items-start gap-2">
                    <span className="mt-1 w-1.5 h-1.5 rounded-full bg-current shrink-0" />
                    <span>{finding}</span>
                  </li>
                ))}
              </ul>

              {phishResult.detectedUrl && (
                <div className="flex flex-wrap gap-2.5">
                  <button
                    type="button"
                    data-testid="ai-phish-block-btn"
                    onClick={() => {
                      onQuickAddRule('blacklist', phishResult.detectedUrl);
                      onNotify(
                        `Dominio truffa ${phishResult.detectedUrl} bloccato su Smartphone e accodato per Pi-hole.`
                      );
                    }}
                    className="px-4 py-2 rounded-full text-xs font-semibold bg-[#3B82F6] hover:bg-[#2563EB] text-white cursor-pointer"
                  >
                    Blocca su Telefono &amp; Pi-hole
                  </button>
                </div>
              )}
            </div>
          )}
        </section>
      )}

      {/* 04 — AI Regole Smart in Italiano Naturale */}
      {activeTool === 'rules' && (
        <section
          data-testid="ai-panel-rules"
          className="rounded-[26px] bg-white dark:bg-[#142646] border border-[#DCE7F7] dark:border-[#1E3764] p-6 space-y-5"
        >
          <div>
            <h2 className="text-base font-semibold text-[#0F1C2E] dark:text-white">
              04 · AI Regole Smart in Italiano Naturale
            </h2>
            <p className="text-xs text-[#52698A] dark:text-[#A3BBE0]">
              Descrivi cosa vuoi filtrare in italiano: l’AI genera il pacchetto di regole DNS/Adblock
              pronto per NextShield e Pi-hole v6.
            </p>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void handleGenerateRules();
            }}
            className="flex flex-col sm:flex-row gap-3"
          >
            <label htmlFor="ai-rules-prompt" className="sr-only">
              Richiesta regole in italiano naturale
            </label>
            <input
              id="ai-rules-prompt"
              type="text"
              value={rulePrompt}
              onChange={(e) => setRulePrompt(e.target.value)}
              placeholder="es. Blocca Reels e Shorts dopo le 22:00 ma lascia attivi i video normali"
              className="flex-1 px-4 py-2.5 text-sm bg-[#EEF4FC] dark:bg-[#0E1B33] rounded-full text-[#0F1C2E] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#3B82F6]"
            />
            <button
              type="submit"
              data-testid="ai-rules-generate-btn"
              disabled={rulesLoading}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-full text-xs font-semibold bg-[#3B82F6] hover:bg-[#2563EB] text-white cursor-pointer disabled:opacity-60"
            >
              {rulesLoading ? (
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
              ) : (
                <Send className="w-4 h-4" aria-hidden="true" />
              )}
              <span>Genera Regole</span>
            </button>
          </form>

          <div className="flex flex-wrap gap-2">
            {RULE_PROMPT_CHIPS.map((chip) => (
              <button
                key={chip}
                type="button"
                onClick={() => void handleGenerateRules(chip)}
                className="px-3 py-1.5 rounded-full bg-[#EEF4FC] dark:bg-[#0E1B33] hover:bg-[#DCE7F7] dark:hover:bg-[#1E3764] text-[11px] text-[#0F1C2E] dark:text-[#C7DDFE] cursor-pointer text-left"
              >
                {chip}
              </button>
            ))}
          </div>

          {rulesError && (
            <div
              role="alert"
              className="rounded-[18px] bg-[#FFF1F2] dark:bg-[#FB7185]/15 border border-[#FECDD3] dark:border-[#FB7185]/35 px-4 py-3 text-xs text-[#9F1239] dark:text-[#FECDD3]"
            >
              {rulesError}
            </div>
          )}

          {rulesResult && (
            <div
              data-testid="ai-rules-result"
              className="rounded-[22px] bg-[#EEF4FC] dark:bg-[#0E1B33] border border-[#3B82F6]/30 p-5 space-y-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-semibold text-[#0F1C2E] dark:text-white">
                    {rulesResult.summary}
                  </h3>
                  <p className="text-xs text-[#52698A] dark:text-[#93C5FD]">
                    {rulesResult.rules.length} regole DNS · {rulesResult.scheduleLabel}
                  </p>
                </div>
                <label className="inline-flex items-center gap-2 text-xs text-[#0F1C2E] dark:text-[#C7DDFE] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={syncPiHoleRules}
                    onChange={(e) => setSyncPiHoleRules(e.target.checked)}
                    className="accent-[#10B981]"
                  />
                  <span>Sincronizza anche su Pi-hole v6</span>
                </label>
              </div>

              <div className="rounded-[16px] bg-white dark:bg-[#0B1528] p-3.5 space-y-2 font-mono text-xs">
                {rulesResult.rules.map((r) => (
                  <div
                    key={`${r.action}-${r.domain}`}
                    className="flex flex-wrap items-center justify-between gap-2"
                  >
                    <span
                      className={
                        r.action === 'allow'
                          ? 'text-[#047857] dark:text-[#34D399]'
                          : 'text-[#E11D48] dark:text-[#FB7185]'
                      }
                    >
                      {r.action === 'allow' ? 'ALLOW ' : 'BLOCK '} {r.adblockRule}
                    </span>
                    <span className="font-sans text-[11px] text-[#52698A] dark:text-[#A3BBE0]">
                      {r.reason}
                    </span>
                  </div>
                ))}
              </div>

              <button
                type="button"
                data-testid="ai-rules-apply-btn"
                onClick={() =>
                  onApplyAiRulePack(
                    rulesResult.rules.map((r) => ({ action: r.action, domain: r.domain })),
                    syncPiHoleRules
                  )
                }
                className="px-5 py-2.5 rounded-full text-xs font-semibold bg-[#3B82F6] hover:bg-[#2563EB] text-white cursor-pointer"
              >
                Attiva Regole (1 Tap)
              </button>
            </div>
          )}
        </section>
      )}

      {/* 05 — AI Digest Privacy Settimanale & Ottimizzatore Liste */}
      {activeTool === 'digest' && (
        <section
          data-testid="ai-panel-digest"
          className="rounded-[26px] bg-white dark:bg-[#142646] border border-[#DCE7F7] dark:border-[#1E3764] p-6 space-y-5"
        >
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-[#0F1C2E] dark:text-white">
                05 · AI Digest Privacy Settimanale &amp; Ottimizzatore Liste
              </h2>
              <p className="text-xs text-[#52698A] dark:text-[#A3BBE0]">
                Analizza statistiche 7g, app più rumorose e liste attive per risparmiare RAM senza
                perdere copertura.
              </p>
            </div>
            <button
              type="button"
              data-testid="ai-digest-run-btn"
              disabled={digestLoading}
              onClick={handleGenerateDigest}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full text-xs font-semibold bg-[#3B82F6] hover:bg-[#2563EB] text-white cursor-pointer disabled:opacity-60 self-start"
            >
              {digestLoading ? (
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
              ) : (
                <Sparkles className="w-4 h-4" aria-hidden="true" />
              )}
              <span>Genera Digest AI</span>
            </button>
          </div>

          {digestError && (
            <div
              role="alert"
              className="rounded-[18px] bg-[#FFF1F2] dark:bg-[#FB7185]/15 border border-[#FECDD3] dark:border-[#FB7185]/35 px-4 py-3 text-xs text-[#9F1239] dark:text-[#FECDD3]"
            >
              {digestError}
            </div>
          )}

          {digestResult && (
            <div data-testid="ai-digest-result" className="space-y-4">
              <div className="rounded-[22px] bg-[#EEF4FC] dark:bg-[#0E1B33] p-5 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[#52698A] dark:text-[#93C5FD]">
                    {digestResult.weekLabel}
                  </span>
                  <span className="px-3 py-1 rounded-full bg-[#10B981]/15 text-[#047857] dark:text-[#34D399] font-mono text-xs font-bold">
                    Voto {digestResult.grade}
                  </span>
                </div>
                <p className="text-sm text-[#0F1C2E] dark:text-[#DCE8F8] leading-relaxed">
                  {digestResult.executiveSummary}
                </p>
                {digestResult.anomalies.length > 0 && (
                  <ul className="space-y-1 text-xs text-[#52698A] dark:text-[#A3BBE0]">
                    {digestResult.anomalies.map((anomaly) => (
                      <li key={anomaly}>• {anomaly}</li>
                    ))}
                  </ul>
                )}
              </div>

              <div className="rounded-[22px] bg-[#F7FAFF] dark:bg-[#0E1B33] border border-[#DCE7F7] dark:border-[#1E3764] p-5 space-y-3">
                <h3 className="text-xs font-semibold uppercase tracking-wide text-[#52698A] dark:text-[#93C5FD]">
                  Piano di Ottimizzazione AI ({digestResult.optimizations.length} azioni)
                </h3>
                <div className="space-y-2">
                  {digestResult.optimizations.map((opt) => (
                    <div
                      key={opt.id}
                      className="rounded-[14px] bg-white dark:bg-[#142646] px-4 py-3 flex items-start justify-between gap-3"
                    >
                      <div className="flex items-start gap-2.5 min-w-0">
                        <CheckCircle2
                          className="w-4 h-4 text-[#10B981] shrink-0 mt-0.5"
                          aria-hidden="true"
                        />
                        <div className="text-xs">
                          <p className="font-semibold text-[#0F1C2E] dark:text-white">{opt.title}</p>
                          <p className="text-[#52698A] dark:text-[#A3BBE0]">{opt.impact}</p>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>

                <button
                  type="button"
                  data-testid="ai-digest-apply-btn"
                  disabled={digestApplied}
                  onClick={() => {
                    onApplyDigestOptimization();
                    setDigestApplied(true);
                  }}
                  className={`inline-flex items-center gap-2 px-5 py-2.5 rounded-full text-xs font-semibold transition-colors ${
                    digestApplied
                      ? 'bg-[#10B981]/15 text-[#047857] dark:text-[#6EE7B7] cursor-default'
                      : 'bg-[#3B82F6] hover:bg-[#2563EB] text-white cursor-pointer'
                  }`}
                >
                  <ShieldCheck className="w-4 h-4" aria-hidden="true" />
                  <span>
                    {digestApplied
                      ? 'Ottimizzazione Applicata'
                      : 'Applica Ottimizzazione (1 Tap)'}
                  </span>
                </button>
              </div>
            </div>
          )}
        </section>
      )}
    </div>
  );
};
