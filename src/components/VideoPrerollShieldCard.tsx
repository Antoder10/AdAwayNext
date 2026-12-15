import React, { useMemo } from 'react';
import { Clapperboard, ShieldCheck, Sparkles } from 'lucide-react';
import { evaluateVideoPrerollShield } from '../engine/wave4ShieldsEngine';
import type { AdAwayConfig, VideoShieldModuleId } from '../engine/types';

interface VideoPrerollShieldCardProps {
  config: AdAwayConfig;
  onToggleMaster: (enabled: boolean) => void;
  onToggleZeroBlackScreenGuard: (enabled: boolean) => void;
  onToggleModule: (moduleId: VideoShieldModuleId) => void;
  onSimulateBlock: () => void;
}

export const VideoPrerollShieldCard: React.FC<VideoPrerollShieldCardProps> = ({
  config,
  onToggleMaster,
  onToggleZeroBlackScreenGuard,
  onToggleModule,
  onSimulateBlock
}) => {
  const summary = useMemo(() => evaluateVideoPrerollShield(config), [config]);

  return (
    <section
      aria-label="Scudo Video e Pre-Roll Web (Zero Schermo Nero)"
      data-testid="video-preroll-shield-section"
      className="rounded-[26px] bg-white dark:bg-[#142646] border border-[#DCE7F7] dark:border-[#1E3764] p-6 space-y-5"
    >
      {/* Header + Controls */}
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2 text-xs text-[#52698A] dark:text-[#93C5FD]">
            <span className="inline-flex items-center gap-1 font-semibold text-[#2563EB] dark:text-[#60A5FA]">
              <Clapperboard className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Teads · Taboola · Freewheel · IMA</span>
            </span>
            <span aria-hidden="true">·</span>
            <span>Protezione Stream CDN</span>
          </div>
          <h2 className="text-base font-semibold text-[#0F1C2E] dark:text-[#F1F5F9]">
            Scudo Video &amp; Pre-Roll Web (Zero Schermo Nero)
          </h2>
          <p className="text-xs text-[#52698A] dark:text-[#A3BBE0] max-w-2xl">
            Ferma i player outstream autoplay e i beacon pubblicitari VAST/DAI nei browser mobile,
            mantenendo sempre aperti i CDN dei flussi video principali per evitare schermate nere.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0 self-start">
          <button
            type="button"
            data-testid="video-shield-simulate-btn"
            onClick={onSimulateBlock}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[#EEF4FC] dark:bg-[#1E3764] hover:bg-[#DCE7F7] dark:hover:bg-[#27467C] text-[#0F1C2E] dark:text-[#F1F5F9] text-xs font-semibold cursor-pointer transition-colors whitespace-nowrap"
          >
            <Sparkles className="w-3.5 h-3.5 text-[#2563EB] dark:text-[#93C5FD]" aria-hidden="true" />
            <span>Simula Spot</span>
          </button>

          <button
            type="button"
            role="switch"
            aria-checked={config.videoPrerollShield.enabled}
            data-testid="video-shield-master-toggle"
            onClick={() => onToggleMaster(!config.videoPrerollShield.enabled)}
            className={`px-3.5 py-2 rounded-full text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
              config.videoPrerollShield.enabled
                ? 'bg-[#3B82F6] hover:bg-[#2563EB] text-white'
                : 'bg-[#E3ECF9] dark:bg-[#0E1B33] text-[#4B6384] dark:text-[#93A9C8]'
            }`}
          >
            {config.videoPrerollShield.enabled ? 'Scudo Attivo' : 'Scudo Spento'}
          </button>
        </div>
      </div>

      {/* 3 KPI Tiles */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="rounded-[20px] bg-[#EEF4FC] dark:bg-[#0E1B33] p-4">
          <p className="text-xs text-[#52698A] dark:text-[#A3BBE0]">Spot video bloccati oggi</p>
          <p
            data-testid="video-shield-total-blocked"
            className="mt-1 text-2xl font-bold font-mono tabular-nums text-[#0F1C2E] dark:text-white"
          >
            {summary.totalSpotsBlockedToday}
          </p>
          <p className="mt-0.5 text-[11px] text-[#52698A] dark:text-[#A3BBE0]">
            Outstream e pre-roll intercettati
          </p>
        </div>

        <div className="rounded-[20px] bg-[#EEF4FC] dark:bg-[#0E1B33] p-4">
          <p className="text-xs text-[#52698A] dark:text-[#A3BBE0]">Filtri video attivi</p>
          <p className="mt-1 text-2xl font-bold font-mono tabular-nums text-[#2563EB] dark:text-[#93C5FD]">
            {summary.activeModuleCount}/{summary.totalModuleCount}
          </p>
          <p className="mt-0.5 text-[11px] text-[#52698A] dark:text-[#A3BBE0]">
            Chrome, Brave e WebView Android
          </p>
        </div>

        <div className="rounded-[20px] bg-[#EEF4FC] dark:bg-[#0E1B33] p-4 flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs text-[#52698A] dark:text-[#A3BBE0]">Zero Schermo Nero</p>
            <button
              type="button"
              role="switch"
              aria-checked={summary.zeroBlackScreenCdnGuard}
              data-testid="video-shield-cdn-guard-toggle"
              onClick={() => onToggleZeroBlackScreenGuard(!summary.zeroBlackScreenCdnGuard)}
              className={`px-2.5 py-1 rounded-full text-[11px] font-semibold cursor-pointer transition-colors ${
                summary.zeroBlackScreenCdnGuard
                  ? 'bg-[#10B981]/20 text-[#047857] dark:text-[#6EE7B7]'
                  : 'bg-[#DCE7F7] dark:bg-[#1E3764] text-[#4B6384] dark:text-[#A3BBE0]'
              }`}
            >
              {summary.zeroBlackScreenCdnGuard ? 'CDN Protetti' : 'Spento'}
            </button>
          </div>
          <p className="text-[11px] font-mono text-[#52698A] dark:text-[#A3BBE0] break-all leading-snug">
            {summary.protectedCdnCount} CDN streaming salvaguardati
          </p>
        </div>
      </div>

      {/* Video Ad Module Switches */}
      <div className="divide-y divide-[#DCE7F7] dark:divide-[#1E3764] rounded-[20px] bg-[#F7FAFF] dark:bg-[#0E1B33] overflow-hidden">
        {summary.modules.map((mod) => (
          <div
            key={mod.id}
            data-testid={`video-module-row-${mod.id}`}
            className="px-4 py-3.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
          >
            <div className="min-w-0">
              <p className="text-xs font-semibold text-[#0F1C2E] dark:text-white">{mod.label}</p>
              <p className="text-[11px] text-[#52698A] dark:text-[#A3BBE0] mt-0.5">
                {mod.description}
              </p>
              <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[10.5px] text-[#52698A] dark:text-[#93A9C8]">
                <span className="font-mono">{mod.domains.join(' · ')}</span>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums font-medium">{mod.blockedToday} oggi</span>
              </div>
            </div>

            <button
              type="button"
              role="switch"
              aria-checked={mod.enabled}
              data-testid={`video-module-toggle-${mod.id}`}
              onClick={() => onToggleModule(mod.id)}
              className={`relative w-12 h-7 rounded-full p-1 transition-colors cursor-pointer shrink-0 self-start sm:self-center ${
                mod.enabled
                  ? 'bg-[#3B82F6]'
                  : 'bg-[#CBD8EC] dark:bg-[#1E3764]'
              }`}
            >
              <span
                className={`block w-5 h-5 rounded-full transition-transform ${
                  mod.enabled
                    ? 'translate-x-5 bg-[#C7DDFE]'
                    : 'translate-x-0 bg-white dark:bg-[#93B4E2]'
                }`}
              />
            </button>
          </div>
        ))}
      </div>

      <div className="flex items-center gap-2 text-[11px] text-[#047857] dark:text-[#6EE7B7]">
        <ShieldCheck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        <span>
          Flussi media CDN protetti: {config.videoPrerollShield.protectedStreamCdns.join(', ')}.
        </span>
      </div>
    </section>
  );
};
