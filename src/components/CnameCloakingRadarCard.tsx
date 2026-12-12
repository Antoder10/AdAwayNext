import React, { useMemo } from 'react';
import { ArrowRight, Radar, ShieldCheck, Sparkles } from 'lucide-react';
import { evaluateCnameRadarEntries } from '../engine/cnameRadarEngine';
import type { AdAwayConfig } from '../engine/types';

interface CnameCloakingRadarCardProps {
  config: AdAwayConfig;
  onToggleRadar: (enabled: boolean) => void;
  onToggleException: (firstPartyHost: string) => void;
  onSimulateDetection: () => void;
}

export const CnameCloakingRadarCard: React.FC<CnameCloakingRadarCardProps> = ({
  config,
  onToggleRadar,
  onToggleException,
  onSimulateDetection
}) => {
  const summary = useMemo(() => evaluateCnameRadarEntries(config), [config]);

  return (
    <section
      aria-label="Radar CNAME Cloaking — Smaschera Tracker Nascosti"
      data-testid="cname-cloaking-radar-section"
      className="rounded-[26px] bg-white dark:bg-[#142646] border border-[#DCE7F7] dark:border-[#1E3764] p-6 space-y-5"
    >
      {/* Header + Controls */}
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2 text-xs text-[#52698A] dark:text-[#93C5FD]">
            <span className="inline-flex items-center gap-1 font-semibold text-[#2563EB] dark:text-[#60A5FA]">
              <Radar className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Ispezione CNAME Multi-Hop</span>
            </span>
            <span aria-hidden="true">·</span>
            <span>Sottodomini di prima parte</span>
            <span aria-hidden="true">·</span>
            <span>Eccezione 1-tap</span>
          </div>
          <h2 className="text-base font-semibold text-[#0F1C2E] dark:text-[#F1F5F9]">
            Radar CNAME Cloaking (Smaschera Tracker Nascosti)
          </h2>
          <p className="text-xs text-[#52698A] dark:text-[#A3BBE0] max-w-2xl">
            Ispeziona le risposte DNS prima di consegnarle alle app per individuare tracker
            pubblicitari travestiti da sottodomini innocui del sito visitato.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0 self-start">
          <button
            type="button"
            data-testid="cname-radar-simulate-btn"
            onClick={onSimulateDetection}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[#EEF4FC] dark:bg-[#1E3764] hover:bg-[#DCE7F7] dark:hover:bg-[#27467C] text-[#0F1C2E] dark:text-[#F1F5F9] text-xs font-semibold cursor-pointer transition-colors whitespace-nowrap"
          >
            <Sparkles className="w-3.5 h-3.5 text-[#2563EB] dark:text-[#93C5FD]" aria-hidden="true" />
            <span>Simula CNAME</span>
          </button>

          <button
            type="button"
            role="switch"
            aria-checked={config.cnameRadar.enabled}
            aria-label="Attiva o disattiva Radar CNAME Cloaking"
            data-testid="cname-radar-master-toggle"
            onClick={() => onToggleRadar(!config.cnameRadar.enabled)}
            className={`px-4 py-2 rounded-full text-xs font-semibold cursor-pointer transition-colors whitespace-nowrap ${
              config.cnameRadar.enabled
                ? 'bg-[#3B82F6] text-white hover:bg-[#2563EB]'
                : 'bg-[#E3ECF9] dark:bg-[#0E1B33] text-[#4B6384] dark:text-[#A3BBE0]'
            }`}
          >
            {config.cnameRadar.enabled ? 'Radar Attivo' : 'Radar in Pausa'}
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="rounded-[20px] bg-[#EEF4FC] dark:bg-[#0E1B33] p-4 space-y-1">
          <p className="text-xs text-[#52698A] dark:text-[#A3BBE0]">
            Tracker camuffati bloccati oggi
          </p>
          <p
            data-testid="cname-radar-total-blocked"
            className="text-2xl font-bold font-mono tabular-nums text-[#0F1C2E] dark:text-white"
          >
            {summary.totalBlockedToday}
          </p>
          <p className="text-[11px] text-[#52698A] dark:text-[#8CA8D4]">
            {summary.active
              ? 'Ispezione catena CNAME multi-hop attiva'
              : 'Ispezione attualmente in pausa'}
          </p>
        </div>

        <div className="rounded-[20px] bg-[#EEF4FC] dark:bg-[#0E1B33] p-4 space-y-1">
          <p className="text-xs text-[#52698A] dark:text-[#A3BBE0]">Catene bloccate</p>
          <p
            data-testid="cname-radar-blocked-chains"
            className="text-2xl font-bold font-mono tabular-nums text-[#E11D48] dark:text-[#FB7185]"
          >
            {summary.activeBlockedChains}
          </p>
          <p className="text-[11px] text-[#52698A] dark:text-[#8CA8D4]">
            Su {summary.entries.length} domini prima parte rilevati
          </p>
        </div>

        <div className="rounded-[20px] bg-[#EEF4FC] dark:bg-[#0E1B33] p-4 space-y-1">
          <p className="text-xs text-[#52698A] dark:text-[#A3BBE0]">Eccezioni consentite</p>
          <p
            data-testid="cname-radar-allowed-count"
            className="text-2xl font-bold font-mono tabular-nums text-[#047857] dark:text-[#6EE7B7]"
          >
            {summary.allowedExceptions}
          </p>
          <p className="text-[11px] text-[#52698A] dark:text-[#8CA8D4]">
            Gestite automaticamente nella Whitelist
          </p>
        </div>
      </div>

      {/* CNAME Chain Inspection List */}
      <div className="divide-y divide-[#E4EDF9] dark:divide-[#1E3764] rounded-[20px] bg-[#EEF4FC] dark:bg-[#0E1B33] overflow-hidden">
        {summary.entries.map((entry) => {
          const isBlocked = entry.verdict === 'blocked';
          return (
            <div
              key={entry.id}
              data-testid={`cname-radar-row-${entry.firstPartyHost}`}
              className="px-4 py-3.5 flex flex-col md:flex-row md:items-center justify-between gap-3"
            >
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-1.5 font-mono text-xs sm:text-sm">
                  <span className="font-semibold text-[#0F1C2E] dark:text-[#F1F5F9] break-all">
                    {entry.firstPartyHost}
                  </span>
                  <ArrowRight
                    className="w-3.5 h-3.5 text-[#52698A] dark:text-[#93C5FD] shrink-0"
                    aria-hidden="true"
                  />
                  <span
                    className={`font-semibold break-all ${
                      isBlocked
                        ? 'text-[#E11D48] dark:text-[#FB7185]'
                        : 'text-[#047857] dark:text-[#6EE7B7]'
                    }`}
                  >
                    {entry.hiddenTracker}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-[#52698A] dark:text-[#A3BBE0] tabular-nums">
                  <span
                    className={`font-semibold ${
                      isBlocked
                        ? 'text-[#E11D48] dark:text-[#FB7185]'
                        : 'text-[#047857] dark:text-[#6EE7B7]'
                    }`}
                  >
                    {isBlocked ? 'Bloccato' : 'Consentito'}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{entry.trackerVendor}</span>
                  <span aria-hidden="true">·</span>
                  <span>{entry.hops} hop CNAME</span>
                  <span aria-hidden="true">·</span>
                  <span>{entry.appName}</span>
                  <span aria-hidden="true">·</span>
                  <span>
                    {entry.hitsToday} tentativi · {entry.lastSeenAt}
                  </span>
                </div>
              </div>

              <button
                type="button"
                data-testid={`cname-radar-toggle-${entry.firstPartyHost}`}
                onClick={() => onToggleException(entry.firstPartyHost)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-semibold cursor-pointer transition-colors whitespace-nowrap shrink-0 self-start md:self-center ${
                  isBlocked
                    ? 'bg-white dark:bg-[#142646] border border-[#CBD8EC] dark:border-[#2C4A7E] text-[#0F1C2E] dark:text-[#F1F5F9] hover:border-[#3B82F6]'
                    : 'bg-[#3B82F6] hover:bg-[#2563EB] text-white'
                }`}
              >
                {isBlocked ? 'Consenti' : 'Riblocca'}
              </button>
            </div>
          );
        })}
      </div>

      {/* Bottom Reassurance */}
      <div className="flex items-center gap-2 text-xs text-[#047857] dark:text-[#6EE7B7]">
        <ShieldCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
        <p>
          Le eccezioni «Consenti» sbloccano solo il sottodominio scelto, lasciando attiva
          l&apos;ispezione CNAME su tutti gli altri siti e app.
        </p>
      </div>
    </section>
  );
};
