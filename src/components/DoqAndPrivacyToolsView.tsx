import React, { useMemo, useState } from 'react';
import {
  Check,
  Copy,
  Gauge,
  Link2,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Zap
} from 'lucide-react';
import { UPSTREAM_DNS_PROVIDERS } from '../engine/defaults';
import {
  buildCustomProfileEndpoint,
  cleanTrackingUrl,
  evaluateCnameCloakingList,
  runUpstreamLatencyBenchmark,
  SAMPLE_DIRTY_URLS
} from '../engine/nextGenShieldEngine';
import { ProDnsEngineCard } from './ProDnsEngineCard';
import type {
  AdAwayConfig,
  CustomDnsProfileProvider,
  LinkCleanerSettings,
  ProDnsEngineSettings,
  UpstreamBenchmarkSettings,
  UpstreamDnsId,
  UpstreamProtocol
} from '../engine/types';

interface DoqAndPrivacyToolsViewProps {
  config: AdAwayConfig;
  onChangeUpstreamDns: (id: UpstreamDnsId) => void;
  onUpdateUpstreamBenchmark: (patch: Partial<UpstreamBenchmarkSettings>) => void;
  onUpdateLinkCleaner: (patch: Partial<LinkCleanerSettings>) => void;
  onToggleCnameHostWhitelist: (host: string, currentlyBlocked: boolean) => void;
  onUpdateProDns: (patch: Partial<ProDnsEngineSettings>) => void;
  onNotify: (msg: string) => void;
}

const PROTOCOL_OPTIONS: { id: UpstreamProtocol; label: string; badge: string }[] = [
  { id: 'doq', label: 'DoQ (QUIC)', badge: 'UDP-853 · 0-RTT' },
  { id: 'doh', label: 'DoH (HTTP/2)', badge: 'TCP-443 · Pool' },
  { id: 'dot', label: 'DoT (TLS)', badge: 'TCP-853' }
];

export const DoqAndPrivacyToolsView: React.FC<DoqAndPrivacyToolsViewProps> = ({
  config,
  onChangeUpstreamDns,
  onUpdateUpstreamBenchmark,
  onUpdateLinkCleaner,
  onToggleCnameHostWhitelist,
  onUpdateProDns,
  onNotify
}) => {
  const [benchmarkRound, setBenchmarkRound] = useState(0);
  const [isBenchmarking, setIsBenchmarking] = useState(false);
  const [urlInput, setUrlInput] = useState<string>(SAMPLE_DIRTY_URLS[0].url);
  const [copiedClean, setCopiedClean] = useState(false);

  const benchmarkResults = useMemo(
    () => runUpstreamLatencyBenchmark(config, benchmarkRound),
    [config, benchmarkRound]
  );

  const maxLatency = useMemo(
    () => Math.max(20, ...benchmarkResults.map((e) => e.latencyMs)),
    [benchmarkResults]
  );

  const customProfileEndpoint = useMemo(
    () =>
      buildCustomProfileEndpoint(
        config.upstreamBenchmark.customProfileProvider,
        config.upstreamBenchmark.customProfileId,
        config.upstreamBenchmark.protocol
      ),
    [
      config.upstreamBenchmark.customProfileProvider,
      config.upstreamBenchmark.customProfileId,
      config.upstreamBenchmark.protocol
    ]
  );

  const cleanResult = useMemo(
    () =>
      cleanTrackingUrl(urlInput, {
        stripAmazonTags: config.linkCleaner.stripAmazonTags
      }),
    [urlInput, config.linkCleaner.stripAmazonTags]
  );

  const cnameDetections = useMemo(() => evaluateCnameCloakingList(config), [config]);
  const blockedCnameCount = cnameDetections.filter((c) => c.blocked).length;

  const handleRunBenchmark = () => {
    setIsBenchmarking(true);
    window.setTimeout(() => {
      const nextRound = benchmarkRound + 1;
      setBenchmarkRound(nextRound);
      const stamp = new Date().toTimeString().slice(0, 8);
      onUpdateUpstreamBenchmark({ lastBenchmarkedAt: stamp });
      setIsBenchmarking(false);
      onNotify(
        `Benchmark ${config.upstreamBenchmark.protocol.toUpperCase()} completato (${stamp}).`
      );
    }, 260);
  };

  const handleCopyCleanUrl = async () => {
    if (!cleanResult.cleanedUrl) return;
    try {
      await navigator.clipboard.writeText(cleanResult.cleanedUrl);
    } catch {
      // Clipboard API may be unavailable in headless contexts
    }
    setCopiedClean(true);
    onUpdateLinkCleaner({ cleanedCount: config.linkCleaner.cleanedCount + 1 });
    onNotify(
      cleanResult.removedParams.length > 0
        ? `Link pulito copiato (${cleanResult.removedParams.length} tracker rimossi).`
        : 'Link copiato negli appunti.'
    );
    window.setTimeout(() => setCopiedClean(false), 1600);
  };

  const failoverProvider = UPSTREAM_DNS_PROVIDERS.find(
    (p) => p.id === config.upstreamBenchmark.failoverUpstream
  );

  return (
    <div className="space-y-6">
      {/* UPGRADE 3: Motore DNS Android Pro (5G ~97%+ senza Pi-hole) */}
      <ProDnsEngineCard config={config} onUpdateProDns={onUpdateProDns} />

      {/* IDEA 02: DNS-over-QUIC (DoQ) & Multi-Upstream Latency Benchmark */}
      <section
        aria-label="DNS-over-QUIC e Benchmark Latenza Multi-Upstream"
        data-testid="doq-benchmark-card"
        className="bg-white dark:bg-[#142646] rounded-[26px] p-5 sm:p-6 space-y-5"
      >
        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
          <div className="flex items-start gap-3">
            <span className="w-10 h-10 rounded-full bg-[#E3ECF9] dark:bg-[#1E3764] text-[#2563EB] dark:text-[#93C5FD] inline-flex items-center justify-center shrink-0">
              <Gauge className="w-5 h-5" aria-hidden="true" />
            </span>
            <div>
              <h2 className="text-base font-semibold text-[#0F1C2E] dark:text-[#F1F5F9]">
                DNS-over-QUIC (DoQ) &amp; Benchmark Latenza
              </h2>
              <p className="mt-0.5 text-xs text-[#4B6384] dark:text-[#A3BBE0]">
                Confronta in millisecondi i resolver cifrati su 5G/Wi-Fi, attiva DoQ 0-RTT e imposta
                il failover automatico.
              </p>
            </div>
          </div>

          <button
            type="button"
            data-testid="run-upstream-benchmark-btn"
            disabled={isBenchmarking}
            onClick={handleRunBenchmark}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-full bg-[#3B82F6] hover:bg-[#2563EB] disabled:opacity-60 text-white whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 ${isBenchmarking ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
            <span>{isBenchmarking ? 'Test in corso...' : 'Avvia Benchmark Latenza'}</span>
          </button>
        </div>

        {/* Protocol Switcher + Failover Selector */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
          <div className="lg:col-span-6 rounded-[20px] bg-[#EEF4FC] dark:bg-[#0E1B33] p-4 space-y-2.5">
            <p className="text-xs font-semibold text-[#0F1C2E] dark:text-white">
              Protocollo Upstream Cifrato
            </p>
            <div
              role="group"
              aria-label="Seleziona protocollo DNS cifrato"
              className="grid grid-cols-3 gap-1.5"
            >
              {PROTOCOL_OPTIONS.map((opt) => {
                const active = config.upstreamBenchmark.protocol === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    data-testid={`protocol-btn-${opt.id}`}
                    aria-pressed={active}
                    onClick={() => {
                      onUpdateUpstreamBenchmark({ protocol: opt.id });
                      onNotify(`Protocollo DNS impostato su ${opt.label}.`);
                    }}
                    className={`px-3 py-2 rounded-[14px] text-center transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#C7DDFE] text-[#0B1528]'
                        : 'bg-white dark:bg-[#142646] text-[#4B6384] dark:text-[#A3BBE0] hover:text-[#0F1C2E] dark:hover:text-white'
                    }`}
                  >
                    <span className="block text-xs font-semibold whitespace-nowrap">{opt.label}</span>
                    <span className="block text-[10px] opacity-80 font-mono whitespace-nowrap">
                      {opt.badge}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="lg:col-span-6 rounded-[20px] bg-[#EEF4FC] dark:bg-[#0E1B33] p-4 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div>
                <p className="text-xs font-semibold text-[#0F1C2E] dark:text-white">
                  Failover Automatico Multi-Upstream
                </p>
                <p className="text-[11px] text-[#52698A] dark:text-[#A3BBE0]">
                  Se il primario supera 900 ms o cade, passa al secondario
                </p>
              </div>
              <button
                type="button"
                role="switch"
                data-testid="failover-toggle"
                aria-checked={config.upstreamBenchmark.failoverEnabled}
                aria-label="Attiva o disattiva failover automatico"
                onClick={() =>
                  onUpdateUpstreamBenchmark({
                    failoverEnabled: !config.upstreamBenchmark.failoverEnabled
                  })
                }
                className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors cursor-pointer ${
                  config.upstreamBenchmark.failoverEnabled
                    ? 'bg-[#3B82F6]'
                    : 'bg-[#CBD5E1] dark:bg-[#233963]'
                }`}
              >
                <span
                  className={`inline-block h-5 w-5 rounded-full bg-white transition-transform ${
                    config.upstreamBenchmark.failoverEnabled ? 'translate-x-6' : 'translate-x-1'
                  }`}
                />
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <label
                htmlFor="failover-upstream-select"
                className="text-[11px] font-medium text-[#4B6384] dark:text-[#A3BBE0]"
              >
                Server di riserva:
              </label>
              <select
                id="failover-upstream-select"
                value={config.upstreamBenchmark.failoverUpstream}
                disabled={!config.upstreamBenchmark.failoverEnabled}
                onChange={(e) =>
                  onUpdateUpstreamBenchmark({
                    failoverUpstream: e.target.value as UpstreamDnsId
                  })
                }
                className="px-3 py-1.5 rounded-xl bg-white dark:bg-[#142646] border border-[#C6D4E8] dark:border-[#243B61] text-xs font-medium text-[#0F1C2E] dark:text-white disabled:opacity-50"
              >
                {UPSTREAM_DNS_PROVIDERS.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name.replace(' (DoH)', '')} ({p.ipv4})
                  </option>
                ))}
              </select>
              {config.upstreamBenchmark.failoverEnabled && failoverProvider && (
                <span className="text-[11px] font-medium text-[#047857] dark:text-[#6EE7B7]">
                  Attivo su {failoverProvider.name.split(' ')[0]}
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Ranked Benchmark Results */}
        <div className="rounded-[20px] bg-[#EEF4FC] dark:bg-[#0E1B33] p-4 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs font-semibold text-[#0F1C2E] dark:text-white">
              Classifica Latenza Live ({config.upstreamBenchmark.protocol.toUpperCase()})
            </p>
            <span className="text-[11px] font-mono text-[#52698A] dark:text-[#8CA8D4]">
              {config.upstreamBenchmark.lastBenchmarkedAt
                ? `Ultimo test ${config.upstreamBenchmark.lastBenchmarkedAt}`
                : 'Valori stimati su rete 5G / Wi-Fi'}
            </span>
          </div>

          <div className="space-y-2" data-testid="benchmark-results-list">
            {benchmarkResults.map((entry, idx) => {
              const isSelected = entry.id === config.upstreamDns;
              const widthPct = Math.max(18, Math.round((entry.latencyMs / maxLatency) * 100));
              return (
                <div
                  key={entry.id}
                  data-testid={`benchmark-row-${entry.id}`}
                  className={`rounded-[16px] px-3.5 py-2.5 space-y-1.5 transition-colors ${
                    isSelected
                      ? 'bg-[#DCEAFE] dark:bg-[#1D3560] ring-1 ring-[#3B82F6]'
                      : 'bg-white dark:bg-[#142646]'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-[#0F1C2E] dark:text-white break-words leading-snug">
                        {idx + 1}. {entry.name}
                        {entry.recommended && (
                          <span className="ml-2 text-[11px] font-semibold text-[#047857] dark:text-[#6EE7B7]">
                            · Più veloce
                          </span>
                        )}
                        {entry.isFailover && (
                          <span className="ml-2 text-[11px] font-medium text-[#2563EB] dark:text-[#93C5FD]">
                            · Failover
                          </span>
                        )}
                      </p>
                      <p className="font-mono text-[10.5px] text-[#52698A] dark:text-[#8CA8D4] break-all leading-snug">
                        {entry.endpoint}
                      </p>
                    </div>

                    <div className="flex items-center gap-2.5 shrink-0">
                      <span className="font-mono text-xs font-bold tabular-nums text-[#047857] dark:text-[#6EE7B7]">
                        {entry.latencyMs} ms
                      </span>
                      {entry.id !== 'custom_profile' && (
                        <button
                          type="button"
                          onClick={() => {
                            onChangeUpstreamDns(entry.id as UpstreamDnsId);
                            onNotify(`Resolver primario impostato su ${entry.name}.`);
                          }}
                          className={`px-3 py-1 rounded-full text-[11px] font-semibold whitespace-nowrap cursor-pointer ${
                            isSelected
                              ? 'bg-[#3B82F6] text-white'
                              : 'bg-[#EEF4FC] dark:bg-[#1E3764] text-[#0F1C2E] dark:text-[#C7DDFE] hover:bg-[#DCEAFE] dark:hover:bg-[#27467D]'
                          }`}
                        >
                          {isSelected ? 'Attivo' : 'Usa questo'}
                        </button>
                      )}
                    </div>
                  </div>
                  <div className="h-1.5 rounded-full bg-[#DCE6F5] dark:bg-[#0B1528] overflow-hidden">
                    <div
                      className={`h-full rounded-full ${
                        entry.recommended ? 'bg-[#10B981] dark:bg-[#6EE7B7]' : 'bg-[#3B82F6]'
                      }`}
                      style={{ width: `${widthPct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Custom NextDNS / ControlD Profile ID */}
        <div className="rounded-[20px] bg-[#EEF4FC] dark:bg-[#0E1B33] p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-xs font-semibold text-[#0F1C2E] dark:text-white">
                Profilo Personalizzato NextDNS / ControlD
              </p>
              <p className="text-[11px] text-[#52698A] dark:text-[#A3BBE0]">
                Collega il tuo ID profilo cloud per sommare le regole cloud al motore locale
                NextShield.
              </p>
            </div>
            <div className="inline-flex p-1 rounded-full bg-white dark:bg-[#142646] gap-1">
              {(
                [
                  { id: 'none', label: 'Nessuno' },
                  { id: 'nextdns', label: 'NextDNS' },
                  { id: 'controld', label: 'ControlD' }
                ] as { id: CustomDnsProfileProvider; label: string }[]
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onUpdateUpstreamBenchmark({ customProfileProvider: opt.id })}
                  className={`px-3 py-1 text-[11px] font-semibold rounded-full whitespace-nowrap cursor-pointer ${
                    config.upstreamBenchmark.customProfileProvider === opt.id
                      ? 'bg-[#C7DDFE] text-[#0B1528]'
                      : 'text-[#52698A] dark:text-[#A3BBE0]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {config.upstreamBenchmark.customProfileProvider !== 'none' && (
            <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
              <input
                type="text"
                data-testid="custom-dns-profile-input"
                value={config.upstreamBenchmark.customProfileId}
                onChange={(e) =>
                  onUpdateUpstreamBenchmark({ customProfileId: e.target.value })
                }
                placeholder={
                  config.upstreamBenchmark.customProfileProvider === 'nextdns'
                    ? 'ID Profilo NextDNS (es. a1b2c3)'
                    : 'ID Profilo ControlD (es. p2-home)'
                }
                className="flex-1 px-3.5 py-2 rounded-xl bg-white dark:bg-[#142646] border border-[#C6D4E8] dark:border-[#243B61] text-xs font-mono text-[#0F1C2E] dark:text-white"
              />
              {customProfileEndpoint && (
                <span className="font-mono text-[11px] text-[#047857] dark:text-[#6EE7B7] break-all leading-snug">
                  {customProfileEndpoint}
                </span>
              )}
            </div>
          )}
        </div>
      </section>

      {/* IDEA 04: Pulizia Link (Share Sheet) & Scudo Anti-CNAME Cloaking */}
      <section
        aria-label="Pulizia Link e Scudo Anti-CNAME Cloaking"
        data-testid="link-cleaner-card"
        className="bg-white dark:bg-[#142646] rounded-[26px] p-5 sm:p-6 space-y-5"
      >
        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
          <div className="flex items-start gap-3">
            <span className="w-10 h-10 rounded-full bg-[#E3ECF9] dark:bg-[#1E3764] text-[#2563EB] dark:text-[#93C5FD] inline-flex items-center justify-center shrink-0">
              <Link2 className="w-5 h-5" aria-hidden="true" />
            </span>
            <div>
              <h2 className="text-base font-semibold text-[#0F1C2E] dark:text-[#F1F5F9]">
                Pulizia Link (Share Sheet Android) &amp; Anti-CNAME Cloaking
              </h2>
              <p className="mt-0.5 text-xs text-[#4B6384] dark:text-[#A3BBE0]">
                Rimuove parametri traccianti (utm_*, fbclid, gclid, igsh, tag Amazon) dal menu
                Condividi e blocca tracker CNAME nascosti.
              </p>
            </div>
          </div>

          <span className="text-xs font-mono font-semibold text-[#047857] dark:text-[#6EE7B7] shrink-0">
            {config.linkCleaner.cleanedCount} link puliti
          </span>
        </div>

        {/* Share Sheet & Amazon Tag Switches */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <button
            type="button"
            role="switch"
            aria-checked={config.linkCleaner.shareSheetEnabled}
            onClick={() =>
              onUpdateLinkCleaner({
                shareSheetEnabled: !config.linkCleaner.shareSheetEnabled
              })
            }
            className="rounded-[18px] bg-[#EEF4FC] dark:bg-[#0E1B33] px-4 py-3 flex items-center justify-between gap-3 text-left cursor-pointer"
          >
            <div>
              <p className="text-xs font-semibold text-[#0F1C2E] dark:text-white">
                Menu Condividi Android 16 (ACTION_SEND)
              </p>
              <p className="text-[11px] text-[#52698A] dark:text-[#A3BBE0]">
                Voce “Pulisci Link · NextShield” nella condivisione di sistema
              </p>
            </div>
            <span
              className={`text-xs font-bold shrink-0 ${
                config.linkCleaner.shareSheetEnabled
                  ? 'text-[#047857] dark:text-[#6EE7B7]'
                  : 'text-[#52698A] dark:text-[#8CA8D4]'
              }`}
            >
              {config.linkCleaner.shareSheetEnabled ? 'ON' : 'OFF'}
            </span>
          </button>

          <button
            type="button"
            role="switch"
            aria-checked={config.linkCleaner.stripAmazonTags}
            onClick={() =>
              onUpdateLinkCleaner({
                stripAmazonTags: !config.linkCleaner.stripAmazonTags
              })
            }
            className="rounded-[18px] bg-[#EEF4FC] dark:bg-[#0E1B33] px-4 py-3 flex items-center justify-between gap-3 text-left cursor-pointer"
          >
            <div>
              <p className="text-xs font-semibold text-[#0F1C2E] dark:text-white">
                Pulisci parametri Amazon (/ref= e tag)
              </p>
              <p className="text-[11px] text-[#52698A] dark:text-[#A3BBE0]">
                Accorcia link Amazon a /dp/ASIN senza referral traccianti
              </p>
            </div>
            <span
              className={`text-xs font-bold shrink-0 ${
                config.linkCleaner.stripAmazonTags
                  ? 'text-[#047857] dark:text-[#6EE7B7]'
                  : 'text-[#52698A] dark:text-[#8CA8D4]'
              }`}
            >
              {config.linkCleaner.stripAmazonTags ? 'ON' : 'OFF'}
            </span>
          </button>
        </div>

        {/* Live URL Cleaner Tester */}
        <div className="rounded-[20px] bg-[#EEF4FC] dark:bg-[#0E1B33] p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label
              htmlFor="url-cleaner-input"
              className="text-xs font-semibold text-[#0F1C2E] dark:text-white"
            >
              Test Pulizia URL in tempo reale
            </label>
            <div className="flex flex-wrap items-center gap-1.5">
              {SAMPLE_DIRTY_URLS.map((sample) => (
                <button
                  key={sample.label}
                  type="button"
                  data-testid={`sample-url-${sample.label.toLowerCase().replace(/[^a-z0-9]/g, '-')}`}
                  onClick={() => setUrlInput(sample.url)}
                  className="px-2.5 py-1 rounded-full bg-white dark:bg-[#142646] hover:bg-[#DCEAFE] dark:hover:bg-[#1E3764] text-[11px] font-medium text-[#2563EB] dark:text-[#C7DDFE] whitespace-nowrap cursor-pointer"
                >
                  {sample.label}
                </button>
              ))}
            </div>
          </div>

          <input
            id="url-cleaner-input"
            type="text"
            data-testid="url-cleaner-input"
            value={urlInput}
            onChange={(e) => setUrlInput(e.target.value)}
            placeholder="Incolla un link con parametri utm_, fbclid, igsh, gclid..."
            className="w-full px-3.5 py-2.5 rounded-xl bg-white dark:bg-[#142646] border border-[#C6D4E8] dark:border-[#243B61] text-xs font-mono text-[#0F1C2E] dark:text-white"
          />

          {cleanResult.error ? (
            <p className="text-xs text-[#E11D48] dark:text-[#FDA4AF]">{cleanResult.error}</p>
          ) : (
            <div
              data-testid="url-cleaner-output"
              className="rounded-[16px] bg-[#047857]/12 dark:bg-[#0E3335] border border-[#10B981]/30 p-3.5 space-y-2"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-semibold text-[#047857] dark:text-[#6EE7B7]">
                  <ShieldCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span data-testid="url-cleaner-removed-count">
                    {cleanResult.removedParams.length > 0
                      ? `Link pulito · ${cleanResult.removedParams.length} tracker rimossi`
                      : 'Link già pulito · Nessun parametro tracciante trovato'}
                  </span>
                </div>
                <button
                  type="button"
                  data-testid="url-cleaner-copy-btn"
                  onClick={handleCopyCleanUrl}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#C7DDFE] hover:bg-[#B2D1FD] text-[#0B1528] text-[11px] font-semibold whitespace-nowrap cursor-pointer"
                >
                  {copiedClean ? (
                    <Check className="w-3.5 h-3.5" aria-hidden="true" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                  )}
                  <span>{copiedClean ? 'Copiato' : 'Copia link pulito'}</span>
                </button>
              </div>

              <p
                data-testid="url-cleaner-result-url"
                className="font-mono text-xs text-[#0F1C2E] dark:text-[#F1F5F9] break-all"
              >
                {cleanResult.cleanedUrl}
              </p>

              {cleanResult.removedParams.length > 0 && (
                <p className="text-[11px] font-mono text-[#E11D48] dark:text-[#FDA4AF]">
                  Rimossi: {cleanResult.removedParams.join(' · ')}
                </p>
              )}
            </div>
          )}
        </div>

        {/* CNAME Cloaking Shield */}
        <div className="rounded-[20px] bg-[#EEF4FC] dark:bg-[#0E1B33] p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <ShieldAlert
                className="w-4 h-4 text-[#E11D48] dark:text-[#FB7185] shrink-0"
                aria-hidden="true"
              />
              <div>
                <p className="text-xs font-semibold text-[#0F1C2E] dark:text-white">
                  Rilevamento CNAME Cloaking (Ispezione Risposte DNS)
                </p>
                <p className="text-[11px] text-[#52698A] dark:text-[#A3BBE0]">
                  {blockedCnameCount} su {cnameDetections.length} tracker mascherati su sottodomini
                  first-party bloccati
                </p>
              </div>
            </div>

            <button
              type="button"
              role="switch"
              data-testid="cname-shield-toggle"
              aria-checked={config.linkCleaner.cnameCloakingShield}
              aria-label="Attiva o disattiva scudo CNAME Cloaking"
              onClick={() =>
                onUpdateLinkCleaner({
                  cnameCloakingShield: !config.linkCleaner.cnameCloakingShield
                })
              }
              className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors cursor-pointer ${
                config.linkCleaner.cnameCloakingShield
                  ? 'bg-[#3B82F6]'
                  : 'bg-[#CBD5E1] dark:bg-[#233963]'
              }`}
            >
              <span
                className={`inline-block h-5 w-5 rounded-full bg-white transition-transform ${
                  config.linkCleaner.cnameCloakingShield ? 'translate-x-6' : 'translate-x-1'
                }`}
              />
            </button>
          </div>

          <div className="space-y-1.5" data-testid="cname-detections-list">
            {cnameDetections.map((item) => (
              <div
                key={item.id}
                className="rounded-[14px] bg-white dark:bg-[#142646] px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <p className="font-mono text-xs text-[#0F1C2E] dark:text-white break-all leading-snug">
                    {item.firstPartyHost}{' '}
                    <span className="text-[#52698A] dark:text-[#8CA8D4]">→</span>{' '}
                    <span className="text-[#E11D48] dark:text-[#FDA4AF]">{item.cloakedTarget}</span>
                  </p>
                  <p className="text-[11px] text-[#52698A] dark:text-[#A3BBE0]">
                    {item.company}
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <span
                    className={`text-[11px] font-semibold ${
                      item.blocked
                        ? 'text-[#E11D48] dark:text-[#FDA4AF]'
                        : 'text-[#047857] dark:text-[#6EE7B7]'
                    }`}
                  >
                    {item.blocked ? 'Bloccato' : 'Consentito'}
                  </span>
                  <button
                    type="button"
                    onClick={() => onToggleCnameHostWhitelist(item.firstPartyHost, item.blocked)}
                    className="px-2.5 py-1 rounded-full bg-[#EEF4FC] dark:bg-[#1E3764] text-[11px] font-semibold text-[#0F1C2E] dark:text-[#C7DDFE] hover:bg-[#DCEAFE] dark:hover:bg-[#27467D] whitespace-nowrap cursor-pointer"
                  >
                    {item.blocked ? 'Consenti' : 'Riblocca'}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
};
