import React, { useEffect, useMemo, useState } from 'react';
import { Clock, RotateCcw, ShieldCheck, Zap } from 'lucide-react';
import {
  buildQuickUnblockCandidates,
  countRemainingProtectedTrackers
} from '../engine/wave2FeaturesEngine';
import type { AdAwayConfig, TrafficLogEntry } from '../engine/types';

interface QuickUnblock5mCardProps {
  config: AdAwayConfig;
  logs: TrafficLogEntry[];
  onUnblock5m: (domain: string) => void;
  onRevokeUnblock: (domain: string) => void;
}

function formatCountdownMmSs(expiresAtMs: number, nowMs: number): string {
  const remainingSeconds = Math.max(0, Math.ceil((expiresAtMs - nowMs) / 1000));
  const mins = Math.floor(remainingSeconds / 60);
  const secs = remainingSeconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export const QuickUnblock5mCard: React.FC<QuickUnblock5mCardProps> = ({
  config,
  logs,
  onUnblock5m,
  onRevokeUnblock
}) => {
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  const hasActiveTempAllow = config.temporaryAllowlist.some((r) => r.expiresAtMs > nowMs);

  useEffect(() => {
    if (!hasActiveTempAllow) return;
    const timer = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => window.clearInterval(timer);
  }, [hasActiveTempAllow]);

  const candidates = useMemo(
    () => buildQuickUnblockCandidates(config, logs, nowMs),
    [config, logs, nowMs]
  );

  const remainingProtected = useMemo(
    () => countRemainingProtectedTrackers(config, logs, nowMs),
    [config, logs, nowMs]
  );

  const activeCount = candidates.filter(
    (c) => c.activeUnblockExpiresAtMs !== null && c.activeUnblockExpiresAtMs > nowMs
  ).length;

  return (
    <section
      aria-label="Sblocco Lampo 5 Minuti per ultimi domini bloccati"
      data-testid="quick-unblock-5m-section"
      className="rounded-[26px] bg-white dark:bg-[#142646] border border-[#DCE7F7] dark:border-[#1E3764] p-6 space-y-4"
    >
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2 text-xs text-[#52698A] dark:text-[#93C5FD]">
            <span className="inline-flex items-center gap-1 font-semibold text-[#2563EB] dark:text-[#60A5FA]">
              <Zap className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Sblocco Chirurgico</span>
            </span>
            <span aria-hidden="true">·</span>
            <span>Ultimi {config.quickUnblock.windowSeconds}s</span>
            <span aria-hidden="true">·</span>
            <span>Auto-riblocco 5:00</span>
          </div>
          <h2 className="text-base font-semibold text-[#0F1C2E] dark:text-[#F1F5F9]">
            Sblocco Lampo «5 Minuti» (Ultimi Domini Bloccati)
          </h2>
          <p className="text-xs text-[#52698A] dark:text-[#A3BBE0] max-w-2xl">
            Se un checkout 3DS, un login SPID o un link non si apre, sblocca in 1 tap il singolo
            dominio bloccato negli ultimi secondi: scaduti i 5 minuti si richiude da solo.
          </p>
        </div>

        <div className="text-left sm:text-right shrink-0">
          <p className="text-xs font-medium text-[#52698A] dark:text-[#A3BBE0]">
            Eccezioni lampo attive
          </p>
          <p
            data-testid="quick-unblock-active-count"
            className="text-lg font-bold font-mono tabular-nums text-[#0F1C2E] dark:text-white"
          >
            {activeCount} / {candidates.length}
          </p>
        </div>
      </div>

      {/* Candidate Domains List */}
      <div className="divide-y divide-[#E4EDF9] dark:divide-[#1E3764] rounded-[20px] bg-[#EEF4FC] dark:bg-[#0E1B33] overflow-hidden">
        {candidates.map((item) => {
          const isUnblocked =
            item.activeUnblockExpiresAtMs !== null && item.activeUnblockExpiresAtMs > nowMs;
          const countdown =
            isUnblocked && item.activeUnblockExpiresAtMs
              ? formatCountdownMmSs(item.activeUnblockExpiresAtMs, nowMs)
              : null;

          return (
            <div
              key={item.domain}
              data-testid={`quick-unblock-row-${item.domain}`}
              className="px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <div className="min-w-0 space-y-0.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-xs sm:text-sm font-semibold text-[#0F1C2E] dark:text-[#F1F5F9] break-all">
                    {item.domain}
                  </span>
                  <span className="text-[11px] text-[#52698A] dark:text-[#93C5FD]">
                    {item.appName}
                  </span>
                </div>
                <p className="text-[11px] text-[#52698A] dark:text-[#A3BBE0] tabular-nums">
                  {item.categoryLabel} · bloccato {item.secondsAgo}s fa
                </p>
              </div>

              <div className="flex items-center gap-2.5 shrink-0">
                {isUnblocked && countdown ? (
                  <>
                    <div
                      data-testid={`quick-unblock-timer-${item.domain}`}
                      className="inline-flex items-center gap-1.5 text-xs font-mono font-bold tabular-nums text-[#047857] dark:text-[#6EE7B7]"
                    >
                      <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{countdown}</span>
                    </div>
                    <button
                      type="button"
                      data-testid={`quick-unblock-revoke-${item.domain}`}
                      onClick={() => onRevokeUnblock(item.domain)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-white dark:bg-[#142646] border border-[#CBD8EC] dark:border-[#2C4A7E] text-xs font-semibold text-[#0F1C2E] dark:text-[#F1F5F9] hover:border-[#FB7185] hover:text-[#BE123C] dark:hover:text-[#FDA4AF] cursor-pointer transition-colors"
                    >
                      <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Riblocca ora</span>
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    data-testid={`quick-unblock-btn-${item.domain}`}
                    onClick={() => {
                      setNowMs(Date.now());
                      onUnblock5m(item.domain);
                    }}
                    className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-[#3B82F6] hover:bg-[#2563EB] text-white text-xs font-semibold cursor-pointer transition-colors whitespace-nowrap"
                  >
                    <Zap className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Sblocca 5 min</span>
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Bottom Reassurance Line */}
      <div className="flex items-center gap-2 text-xs text-[#047857] dark:text-[#6EE7B7]">
        <ShieldCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
        <p className="tabular-nums">
          <strong>{remainingProtected} altri domini pubblicitari e tracker</strong> restano bloccati
          al 100% mentre usi lo sblocco temporaneo.
        </p>
      </div>
    </section>
  );
};
