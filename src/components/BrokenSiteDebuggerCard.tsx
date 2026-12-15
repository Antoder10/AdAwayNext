import React, { useMemo, useState } from 'react';
import { Activity, CheckCircle2, RotateCcw, ShieldAlert } from 'lucide-react';
import { analyzeBrokenSiteCandidates } from '../engine/powerShieldEngine';
import type {
  AdAwayConfig,
  TemporaryAllowDurationMinutes,
  TrafficLogEntry
} from '../engine/types';

interface BrokenSiteDebuggerCardProps {
  config: AdAwayConfig;
  logs: TrafficLogEntry[];
  onAddTemporaryAllow: (domain: string, durationMinutes: TemporaryAllowDurationMinutes) => void;
  onRemoveTemporaryAllow: (domain: string) => void;
  onQuickAddRule: (list: 'blacklist' | 'whitelist', domain: string) => void;
}

const APP_FILTERS = ['Fineco / Chrome', 'Instagram', 'Tutte'] as const;

export const BrokenSiteDebuggerCard: React.FC<BrokenSiteDebuggerCardProps> = ({
  config,
  logs,
  onAddTemporaryAllow,
  onRemoveTemporaryAllow,
  onQuickAddRule
}) => {
  const [appFilter, setAppFilter] = useState<(typeof APP_FILTERS)[number]>('Fineco / Chrome');
  const [isRecording, setIsRecording] = useState(false);
  const [capturedAt, setCapturedAt] = useState<string>('14:22');
  const [testingDomain, setTestingDomain] = useState<string | null>(null);

  const candidates = useMemo(
    () => analyzeBrokenSiteCandidates(config, logs, appFilter),
    [config, logs, appFilter]
  );

  const handleStartCapture = () => {
    setIsRecording(true);
    window.setTimeout(() => {
      setIsRecording(false);
      setCapturedAt(
        new Date().toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' })
      );
    }, 350);
  };

  const handleTryDomain = (domain: string) => {
    onAddTemporaryAllow(domain, 15);
    setTestingDomain(domain);
  };

  const handleCommitWhitelist = () => {
    if (!testingDomain) return;
    onQuickAddRule('whitelist', testingDomain);
    onRemoveTemporaryAllow(testingDomain);
    setTestingDomain(null);
  };

  const handleReblock = () => {
    if (!testingDomain) return;
    onRemoveTemporaryAllow(testingDomain);
    setTestingDomain(null);
  };

  return (
    <section
      aria-label="Diagnostica Sito Rotto e Diff DNS 15 secondi"
      data-testid="broken-site-debugger-card"
      className="rounded-[26px] bg-white dark:bg-[#142646] p-6 space-y-4"
    >
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-full bg-[#FFE4E6] dark:bg-[#3A1B2E] flex items-center justify-center text-[#BE123C] dark:text-[#FB7185] shrink-0">
            <ShieldAlert className="w-4 h-4" aria-hidden="true" />
          </div>
          <div>
            <h2 className="text-base font-semibold text-[#0F1C2E] dark:text-[#F1F5F9]">
              Diagnostica &ldquo;Sito Rotto?&rdquo; · Diff DNS 15s
            </h2>
            <p className="text-xs text-[#52698A] dark:text-[#A3BBE0]">
              Isola i domini bloccati negli ultimi 15s per l&rsquo;app in primo piano e prova lo sblocco sicuro.
            </p>
          </div>
        </div>

        <button
          type="button"
          data-testid="broken-site-record-btn"
          onClick={handleStartCapture}
          disabled={isRecording}
          className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-full bg-[#3B82F6] hover:bg-[#2563EB] disabled:opacity-60 text-white text-xs font-semibold transition-colors cursor-pointer shrink-0"
        >
          <Activity className={`w-3.5 h-3.5 ${isRecording ? 'animate-pulse' : ''}`} aria-hidden="true" />
          <span>{isRecording ? 'Cattura 15s in corso...' : 'Registra 15s · Trova cosa si rompe'}</span>
        </button>
      </div>

      {/* App target selector + capture summary */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-[18px] bg-[#EEF4FC] dark:bg-[#0E1B33] px-4 py-2.5">
        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="App da analizzare">
          {APP_FILTERS.map((app) => {
            const active = appFilter === app;
            return (
              <button
                key={app}
                type="button"
                onClick={() => setAppFilter(app)}
                className={`px-3 py-1 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#C7DDFE] text-[#0B1528]'
                    : 'text-[#52698A] dark:text-[#A3BBE0] hover:text-[#0F1C2E] dark:hover:text-white'
                }`}
              >
                {app}
              </button>
            );
          })}
        </div>
        <span className="text-[11px] font-mono text-[#52698A] dark:text-[#A3BBE0]">
          Finestra 15s ({capturedAt}) · {candidates.length} domini isolati
        </span>
      </div>

      {/* Ranked candidate rows */}
      <div className="space-y-2" data-testid="broken-site-candidates-list">
        {candidates.map((item) => {
          const isHigh = item.probabilityPercent >= 85;
          const isMed = item.probabilityPercent >= 50 && item.probabilityPercent < 85;
          const badgeClass = isHigh
            ? 'bg-[#FFE4E6] dark:bg-[#3A1B2E] text-[#BE123C] dark:text-[#FB7185]'
            : isMed
              ? 'bg-[#DBEAFE] dark:bg-[#1E3764] text-[#1D4ED8] dark:text-[#C7DDFE]'
              : 'bg-[#E2E8F0] dark:bg-[#162744] text-[#475569] dark:text-[#94A3B8]';

          return (
            <div
              key={item.domain}
              data-testid={`broken-site-row-${item.domain}`}
              className="rounded-[18px] bg-[#EEF4FC] dark:bg-[#0E1B33] px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-xs font-semibold text-[#0F1C2E] dark:text-[#F1F5F9] break-all leading-snug">
                    {item.domain}
                  </span>
                  <span className={`px-2 py-0.5 rounded-full text-[10.5px] font-semibold ${badgeClass}`}>
                    Probabilità {item.probabilityPercent}% · {item.category}
                  </span>
                </div>
                <p className="text-[11px] text-[#52698A] dark:text-[#A3BBE0] break-words leading-snug">
                  {item.appName} · {item.reason}
                </p>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {item.currentlyAllowed ? (
                  <span className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[#D1FAE5] dark:bg-[#0E3335] text-[#047857] dark:text-[#6EE7B7] text-xs font-semibold">
                    <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                    In prova (15m)
                  </span>
                ) : item.recommendedAction === 'try' ? (
                  <button
                    type="button"
                    data-testid={`broken-site-try-${item.domain}`}
                    onClick={() => handleTryDomain(item.domain)}
                    className="px-3.5 py-1.5 rounded-full bg-[#C7DDFE] hover:bg-[#93C5FD] text-[#0B1528] text-xs font-semibold transition-colors cursor-pointer"
                  >
                    Prova
                  </button>
                ) : (
                  <span className="px-2.5 py-1 text-[11px] font-medium text-[#64748B] dark:text-[#8EA9D4]">
                    Lascia bloccato
                  </span>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Confirmation workflow bar after clicking "Prova" */}
      {testingDomain && (
        <div
          data-testid="broken-site-confirm-bar"
          className="rounded-[20px] bg-[#D1FAE5] dark:bg-[#0E3335] border border-[#34D399]/40 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        >
          <div className="text-xs text-[#065F46] dark:text-[#A7F3D0]">
            <span className="font-semibold">Ha funzionato?</span>{' '}
            <code className="font-mono font-semibold">{testingDomain}</code> è sbloccato temporaneamente per 15 minuti.
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              data-testid="broken-site-save-btn"
              onClick={handleCommitWhitelist}
              className="px-3.5 py-1.5 rounded-full bg-[#059669] hover:bg-[#047857] dark:bg-[#6EE7B7] dark:hover:bg-[#34D399] text-white dark:text-[#0B1528] text-xs font-semibold cursor-pointer"
            >
              Salva in Whitelist + Pi-hole
            </button>
            <button
              type="button"
              data-testid="broken-site-reblock-btn"
              onClick={handleReblock}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-white/80 dark:bg-[#142646] text-[#0F1C2E] dark:text-[#F1F5F9] text-xs font-semibold cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" aria-hidden="true" />
              Riblocca
            </button>
          </div>
        </div>
      )}
    </section>
  );
};
