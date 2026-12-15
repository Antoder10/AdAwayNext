import React, { useMemo } from 'react';
import { CheckCircle2, Cpu, Layers, Sparkles } from 'lucide-react';
import { analyzeListOptimization } from '../engine/powerShieldEngine';
import type { AdAwayConfig, ListOptimizationSettings } from '../engine/types';

interface ListOptimizerCardProps {
  config: AdAwayConfig;
  onCompactListIndex: () => void;
  onResolveListConflicts: () => void;
  onUpdateListOptimization: (patch: Partial<ListOptimizationSettings>) => void;
}

export const ListOptimizerCard: React.FC<ListOptimizerCardProps> = ({
  config,
  onCompactListIndex,
  onResolveListConflicts,
  onUpdateListOptimization
}) => {
  const report = useMemo(() => analyzeListOptimization(config), [config]);
  const isCompacted = config.listOptimization.compactedIndex;

  return (
    <section
      aria-label="Ottimizzatore Liste, Duplicati e Impatto RAM"
      data-testid="list-optimizer-card"
      className="rounded-[26px] bg-white dark:bg-[#142646] p-6 space-y-5"
    >
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-full bg-[#DBEAFE] dark:bg-[#1E3764] flex items-center justify-center text-[#2563EB] dark:text-[#C7DDFE] shrink-0">
            <Layers className="w-4 h-4" aria-hidden="true" />
          </div>
          <div>
            <h2 className="text-base font-semibold text-[#0F1C2E] dark:text-[#F1F5F9]">
              Ottimizzatore Liste: Duplicati, Conflitti &amp; RAM
            </h2>
            <p className="text-xs text-[#52698A] dark:text-[#A3BBE0]">
              Deduplica in memoria tra HaGeZi, OISD, AdAway e Pi-hole per ridurre la RAM su OnePlus 15.
            </p>
          </div>
        </div>

        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#D1FAE5] dark:bg-[#0E3335] text-[#047857] dark:text-[#6EE7B7] text-xs font-semibold self-start sm:self-auto">
          <Cpu className="w-3.5 h-3.5" aria-hidden="true" />
          {isCompacted
            ? `Indice compattato (${config.listOptimization.lastCompactedAt ?? 'ora'})`
            : 'Compattazione disponibile'}
        </span>
      </div>

      {/* 3 KPI tiles */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="rounded-[18px] bg-[#EEF4FC] dark:bg-[#0E1B33] p-4">
          <p
            data-testid="optimizer-duplicates-count"
            className="text-xl font-semibold text-[#047857] dark:text-[#6EE7B7] tabular-nums"
          >
            {report.duplicatesRemoved.toLocaleString('it-IT')}
          </p>
          <p className="text-xs text-[#52698A] dark:text-[#A3BBE0] mt-0.5">
            Duplicati rilevati tra sorgenti
          </p>
        </div>

        <div className="rounded-[18px] bg-[#EEF4FC] dark:bg-[#0E1B33] p-4">
          <p
            data-testid="optimizer-ram-metric"
            className="text-xl font-semibold text-[#1E3A8A] dark:text-[#C7DDFE] tabular-nums"
          >
            {report.ramBeforeMb.toFixed(1).replace('.', ',')} MB →{' '}
            {report.ramAfterMb.toFixed(1).replace('.', ',')} MB
          </p>
          <p className="text-xs text-[#52698A] dark:text-[#A3BBE0] mt-0.5">
            RAM indice ({isCompacted ? 'attiva ora' : 'dopo compattazione'})
          </p>
        </div>

        <div className="rounded-[18px] bg-[#EEF4FC] dark:bg-[#0E1B33] p-4">
          <p
            data-testid="optimizer-conflicts-count"
            className="text-xl font-semibold text-[#BE123C] dark:text-[#FB7185] tabular-nums"
          >
            {report.conflicts.length}
          </p>
          <p className="text-xs text-[#52698A] dark:text-[#A3BBE0] mt-0.5">
            {report.conflicts.length === 0
              ? 'Nessun conflitto Blacklist/Whitelist'
              : 'Conflitti Blacklist vs Whitelist'}
          </p>
        </div>
      </div>

      {/* Cross-source overlap bars */}
      <div className="rounded-[20px] bg-[#EEF4FC] dark:bg-[#0E1B33] p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <p className="text-xs font-semibold text-[#0F1C2E] dark:text-[#F1F5F9]">
            Sovrapposizione tra sorgenti attive ({report.sourceOverlaps.length})
          </p>
          <span className="text-[11px] font-mono text-[#52698A] dark:text-[#A3BBE0]">
            {report.uniqueEntries.toLocaleString('it-IT')} domini unici su{' '}
            {report.rawTotalEntries.toLocaleString('it-IT')}
          </span>
        </div>

        <div className="space-y-2.5" data-testid="optimizer-overlap-list">
          {report.sourceOverlaps.map((src) => (
            <div key={src.id} className="space-y-1">
              <div className="flex items-center justify-between text-xs gap-2">
                <span className="font-medium text-[#0F1C2E] dark:text-[#F1F5F9] break-words leading-snug">
                  {src.name}
                </span>
                <span className="text-[11px] font-mono text-[#52698A] dark:text-[#C7DDFE] shrink-0">
                  {src.overlapSummary}
                </span>
              </div>
              <div className="h-2 rounded-full bg-[#D5E4FA] dark:bg-[#1E3764] overflow-hidden">
                <div
                  style={{ width: `${src.uniquePercent}%` }}
                  className={`h-full rounded-full transition-all ${
                    src.uniquePercent >= 75
                      ? 'bg-[#3B82F6] dark:bg-[#C7DDFE]'
                      : 'bg-[#FB7185]'
                  }`}
                />
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Action footer */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            data-testid="compact-list-index-btn"
            onClick={onCompactListIndex}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#3B82F6] hover:bg-[#2563EB] text-white text-xs font-semibold transition-colors cursor-pointer"
          >
            {isCompacted ? (
              <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
            ) : (
              <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
            )}
            <span>
              {isCompacted
                ? `Indice compattato (${report.ramAfterMb.toFixed(1).replace('.', ',')} MB)`
                : 'Compatta indice in memoria'}
            </span>
          </button>

          {report.conflicts.length > 0 && (
            <button
              type="button"
              data-testid="resolve-conflicts-btn"
              onClick={onResolveListConflicts}
              className="px-3.5 py-2 rounded-full bg-[#FFE4E6] dark:bg-[#3A1B2E] text-[#BE123C] dark:text-[#FDA4AF] text-xs font-semibold cursor-pointer"
            >
              Risolvi {report.conflicts.length} conflitti
            </button>
          )}
        </div>

        <button
          type="button"
          role="switch"
          aria-checked={config.listOptimization.preferWhitelistOnConflict}
          data-testid="prefer-whitelist-conflict-toggle"
          onClick={() =>
            onUpdateListOptimization({
              preferWhitelistOnConflict: !config.listOptimization.preferWhitelistOnConflict
            })
          }
          className="inline-flex items-center gap-2.5 px-3.5 py-2 rounded-full bg-[#EEF4FC] dark:bg-[#0E1B33] text-xs font-medium text-[#0F1C2E] dark:text-[#F1F5F9] cursor-pointer self-start sm:self-auto"
        >
          <span>Risolvi conflitti a favore della Whitelist</span>
          <span
            className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
              config.listOptimization.preferWhitelistOnConflict
                ? 'bg-[#3B82F6] text-white'
                : 'bg-[#CBD5E1] dark:bg-[#1E3764] text-[#475569] dark:text-[#A3BBE0]'
            }`}
          >
            {config.listOptimization.preferWhitelistOnConflict ? 'ON' : 'OFF'}
          </span>
        </button>
      </div>
    </section>
  );
};
