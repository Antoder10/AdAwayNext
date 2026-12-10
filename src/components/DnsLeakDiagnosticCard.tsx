import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  RefreshCw,
  ShieldAlert,
  ShieldCheck
} from 'lucide-react';
import { runDnsLeakDiagnostic } from '../engine/sentinelLeakBurstEngine';
import type { AdAwayConfig, DnsLeakCheckRow } from '../engine/types';

interface DnsLeakDiagnosticCardProps {
  config: AdAwayConfig;
  onApplyFix: (fixActionId: NonNullable<DnsLeakCheckRow['fixActionId']>) => void;
  onRerunDiagnostic: () => void;
}

export const DnsLeakDiagnosticCard: React.FC<DnsLeakDiagnosticCardProps> = ({
  config,
  onApplyFix,
  onRerunDiagnostic
}) => {
  const [running, setRunning] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);

  const report = useMemo(() => runDnsLeakDiagnostic(config), [config]);
  const totalIssues = report.leakCount + report.warningCount;

  const handleRerun = () => {
    setRunning(true);
    window.setTimeout(() => {
      onRerunDiagnostic();
      setRunning(false);
    }, 260);
  };

  return (
    <section
      aria-label="Test Leak DNS, IPv6 e Bypass Browser"
      data-testid="dns-leak-diagnostic-section"
      className="rounded-[26px] bg-white dark:bg-[#142646] p-6 space-y-5"
    >
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span
            className={`w-9 h-9 rounded-full inline-flex items-center justify-center shrink-0 ${
              totalIssues === 0
                ? 'bg-[#D1FAE5] dark:bg-[#0E3335] text-[#047857] dark:text-[#6EE7B7]'
                : 'bg-[#FEF3C7] dark:bg-[#3A2B11] text-[#B45309] dark:text-[#FCD34D]'
            }`}
          >
            {totalIssues === 0 ? (
              <ShieldCheck className="w-4 h-4" aria-hidden="true" />
            ) : (
              <ShieldAlert className="w-4 h-4" aria-hidden="true" />
            )}
          </span>
          <div>
            <h2 className="text-base font-semibold text-[#0F1C2E] dark:text-[#F1F5F9]">
              Test Leak DNS, IPv6 &amp; Bypass Browser (Chrome / Brave)
            </h2>
            <p className="text-xs text-[#52698A] dark:text-[#A3BBE0]">
              Verifica fughe IPv6 5G, DoH interno dei browser e QUIC UDP 443 · Ultimo test{' '}
              {report.testedAt}
            </p>
          </div>
        </div>

        <button
          type="button"
          data-testid="dns-leak-rerun-btn"
          onClick={handleRerun}
          className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-full bg-[#3B82F6] hover:bg-[#2563EB] text-white text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors"
        >
          <RefreshCw
            className={`w-3.5 h-3.5 ${running ? 'animate-spin' : ''}`}
            aria-hidden="true"
          />
          <span>{running ? 'Verifica in corso...' : 'Riesegui Test Completo'}</span>
        </button>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        {/* Left: Integrity Ring + Chrome/Brave Quick Guide */}
        <div className="xl:col-span-5 rounded-[20px] bg-[#EEF4FC] dark:bg-[#0E1B33] p-4 flex flex-col justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="relative w-24 h-24 shrink-0 flex items-center justify-center">
              <svg className="w-24 h-24 -rotate-90" viewBox="0 0 96 96" aria-hidden="true">
                <circle
                  cx="48"
                  cy="48"
                  r="40"
                  fill="none"
                  strokeWidth="8"
                  className="stroke-[#D7E4F8] dark:stroke-[#1E3764]"
                />
                <circle
                  cx="48"
                  cy="48"
                  r="40"
                  fill="none"
                  strokeWidth="8"
                  strokeLinecap="round"
                  strokeDasharray={251.2}
                  strokeDashoffset={251.2 * (1 - report.integrityPercent / 100)}
                  className={
                    totalIssues === 0
                      ? 'stroke-[#10B981] transition-all duration-300'
                      : report.leakCount > 0
                        ? 'stroke-[#FB7185] transition-all duration-300'
                        : 'stroke-[#F59E0B] transition-all duration-300'
                  }
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                <span
                  data-testid="dns-leak-count"
                  className="font-mono text-2xl font-bold tabular-nums text-[#0F1C2E] dark:text-white leading-none"
                >
                  {totalIssues}
                </span>
                <span className="text-[10px] text-[#52698A] dark:text-[#8CA8D4] mt-1">
                  {totalIssues === 1 ? 'Avviso' : 'Leak'}
                </span>
              </div>
            </div>

            <div className="min-w-0 space-y-1">
              <p
                data-testid="dns-leak-headline"
                className={`text-sm font-semibold ${
                  totalIssues === 0
                    ? 'text-[#047857] dark:text-[#6EE7B7]'
                    : 'text-[#B45309] dark:text-[#FCD34D]'
                }`}
              >
                {report.headline}
              </p>
              <p className="text-xs text-[#52698A] dark:text-[#A3BBE0] leading-relaxed">
                {report.subtitle}
              </p>
              <p className="text-[11px] font-mono text-[#2563EB] dark:text-[#93C5FD]">
                Tenuta tunnel: {report.integrityPercent}%
              </p>
            </div>
          </div>

          <div className="rounded-[16px] bg-white dark:bg-[#142646] p-3.5 space-y-2.5">
            <button
              type="button"
              onClick={() => setGuideOpen((prev) => !prev)}
              aria-expanded={guideOpen}
              className="w-full flex items-center justify-between gap-2 text-left text-xs font-semibold text-[#0F1C2E] dark:text-white cursor-pointer"
            >
              <span>Guida rapida: disattiva DoH interno in Chrome / Brave</span>
              {guideOpen ? (
                <ChevronUp className="w-4 h-4 text-[#52698A] dark:text-[#93C5FD] shrink-0" />
              ) : (
                <ChevronDown className="w-4 h-4 text-[#52698A] dark:text-[#93C5FD] shrink-0" />
              )}
            </button>

            {guideOpen && (
              <ol className="list-decimal list-inside space-y-1.5 text-[11.5px] text-[#4B6384] dark:text-[#C7DDFE] leading-relaxed">
                <li>
                  Apri <strong>Chrome</strong> o <strong>Brave</strong> →{' '}
                  <span className="font-mono">Impostazioni → Privacy e sicurezza</span>.
                </li>
                <li>
                  Tocca <strong>Usa DNS sicuro</strong> e imposta su <strong>Disattivato</strong>{' '}
                  (oppure «Usa il tuo fornitore attuale»): così tutte le query passano da
                  NextShield.
                </li>
                <li>
                  In <strong>ColorOS 16</strong> verifica che <em>DNS Privato di sistema</em> sia
                  su <strong>Disattivato</strong> quando usi NextShield in modalità VPN API 36.
                </li>
              </ol>
            )}
          </div>
        </div>

        {/* Right: 4 Diagnostic Check Rows */}
        <div className="xl:col-span-7 space-y-2.5">
          {report.checks.map((check) => {
            const isOk = check.status === 'protected';
            const isWarn = check.status === 'warning';

            return (
              <div
                key={check.id}
                data-testid={`dns-leak-check-${check.id}`}
                className="rounded-[18px] bg-[#EEF4FC] dark:bg-[#0E1B33] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs sm:text-sm font-semibold text-[#0F1C2E] dark:text-white">
                      {check.label}
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10.5px] font-semibold ${
                        isOk
                          ? 'bg-[#D1FAE5] dark:bg-[#0E3335] text-[#047857] dark:text-[#6EE7B7]'
                          : isWarn
                            ? 'bg-[#FEF3C7] dark:bg-[#3A2B11] text-[#B45309] dark:text-[#FCD34D]'
                            : 'bg-[#FFE4E8] dark:bg-[#3A1627] text-[#BE123C] dark:text-[#FDA4AF]'
                      }`}
                    >
                      {isOk ? (
                        <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
                      ) : (
                        <AlertTriangle className="w-3 h-3" aria-hidden="true" />
                      )}
                      <span>{check.badgeText}</span>
                    </span>
                  </div>
                  <p className="text-xs text-[#52698A] dark:text-[#A3BBE0] leading-relaxed">
                    {check.detail}
                  </p>
                </div>

                {check.fixActionId && check.fixLabel && (
                  <button
                    type="button"
                    data-testid={`dns-leak-fix-${check.id}`}
                    onClick={() => onApplyFix(check.fixActionId!)}
                    className="px-3.5 py-2 rounded-full bg-[#C7DDFE] hover:bg-[#B2D1FD] text-[#0B1528] text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer self-start sm:self-center transition-colors"
                  >
                    {check.fixLabel}
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
};
