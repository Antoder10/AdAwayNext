import React, { useEffect, useMemo, useState } from 'react';
import { Building2, Plane, ShieldCheck, Timer, TrainFront, Wifi } from 'lucide-react';
import {
  CAPTIVE_PORTAL_PRESETS,
  evaluateCaptivePortalPass
} from '../engine/wave4ShieldsEngine';
import type { AdAwayConfig, CaptivePortalCategory } from '../engine/types';

interface CaptivePortalPassCardProps {
  config: AdAwayConfig;
  onStartPass: (presetId: string) => void;
  onEndPass: () => void;
  onChangeDuration: (seconds: 60 | 90 | 180) => void;
  onToggleAutoDetect: (enabled: boolean) => void;
  onToggleLanScanShield: (enabled: boolean) => void;
}

const CATEGORY_ICON: Record<CaptivePortalCategory, React.FC<{ className?: string }>> = {
  train: TrainFront,
  hotel: Building2,
  airport: Plane
};

export const CaptivePortalPassCard: React.FC<CaptivePortalPassCardProps> = ({
  config,
  onStartPass,
  onEndPass,
  onChangeDuration,
  onToggleAutoDetect,
  onToggleLanScanShield
}) => {
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  useEffect(() => {
    if (!config.captivePortalPass.activePass) return;
    const timer = window.setInterval(() => setNowMs(Date.now()), 500);
    return () => window.clearInterval(timer);
  }, [config.captivePortalPass.activePass]);

  const summary = useMemo(() => evaluateCaptivePortalPass(config, nowMs), [config, nowMs]);

  return (
    <section
      aria-label="Pass Captive Portal 90s per Treni, Hotel e Aeroporti"
      data-testid="captive-portal-pass-section"
      className="rounded-[26px] bg-white dark:bg-[#142646] border border-[#DCE7F7] dark:border-[#1E3764] p-6 space-y-5"
    >
      {/* Header + Duration Selector */}
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2 text-xs text-[#52698A] dark:text-[#93C5FD]">
            <span className="inline-flex items-center gap-1 font-semibold text-[#2563EB] dark:text-[#60A5FA]">
              <Wifi className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Wi-Fi Pubblici</span>
            </span>
            <span aria-hidden="true">·</span>
            <span>Treni · Hotel · Aeroporti</span>
            <span aria-hidden="true">·</span>
            <span>Ritorno automatico a DoH</span>
          </div>
          <h2 className="text-base font-semibold text-[#0F1C2E] dark:text-[#F1F5F9]">
            Pass Captive Portal {summary.defaultDurationSeconds}s (Zero Spegnimento VPN)
          </h2>
          <p className="text-xs text-[#52698A] dark:text-[#A3BBE0] max-w-2xl">
            Apre un pass-through DNS temporaneo solo per completare la pagina di login su Wi-Fi
            pubblici, riattivando subito DNS cifrato DoH e blocco tracker appena scade il timer.
          </p>
        </div>

        <div
          role="group"
          aria-label="Durata predefinita pass captive portal"
          className="inline-flex p-1 rounded-full bg-[#EEF4FC] dark:bg-[#0E1B33] gap-1 shrink-0 self-start"
        >
          {([60, 90, 180] as const).map((sec) => (
            <button
              key={sec}
              type="button"
              data-testid={`captive-duration-${sec}`}
              onClick={() => onChangeDuration(sec)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-full transition-colors cursor-pointer whitespace-nowrap ${
                summary.defaultDurationSeconds === sec
                  ? 'bg-[#3B82F6] text-white'
                  : 'text-[#4B6384] dark:text-[#A3BBE0] hover:text-[#0F1C2E] dark:hover:text-white'
              }`}
            >
              {sec}s
            </button>
          ))}
        </div>
      </div>

      {/* Live Countdown Banner OR Quick Portal Launcher */}
      {summary.isPassActive ? (
        <div
          data-testid="captive-portal-active-banner"
          className="rounded-[22px] bg-[#EEF4FC] dark:bg-[#0E1B33] border border-[#3B82F6]/50 p-5 space-y-4"
        >
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div className="flex items-center gap-4">
              <div className="w-16 h-16 rounded-full bg-[#3B82F6]/15 dark:bg-[#1E3764] border-2 border-[#3B82F6] flex flex-col items-center justify-center shrink-0">
                <span
                  data-testid="captive-portal-countdown"
                  className="font-mono text-sm font-bold tabular-nums text-[#0F1C2E] dark:text-white"
                >
                  {summary.formattedCountdown}
                </span>
                <span className="text-[9.5px] text-[#2563EB] dark:text-[#93C5FD] font-semibold">
                  PASS ON
                </span>
              </div>
              <div className="space-y-0.5 min-w-0">
                <p className="text-xs font-semibold text-[#2563EB] dark:text-[#93C5FD]">
                  Pass-through Captive Portal attivo
                </p>
                <p className="text-sm font-semibold text-[#0F1C2E] dark:text-white break-words leading-snug">
                  {summary.activeNetworkName}
                </p>
                <p className="font-mono text-[11px] text-[#52698A] dark:text-[#A3BBE0] break-all leading-snug">
                  {summary.activePortalHost} · VPN locale resta attiva
                </p>
              </div>
            </div>

            <button
              type="button"
              data-testid="captive-portal-end-btn"
              onClick={onEndPass}
              className="px-4 py-2 rounded-full bg-[#3B82F6] hover:bg-[#2563EB] text-white text-xs font-semibold cursor-pointer transition-colors whitespace-nowrap shrink-0 self-start sm:self-center"
            >
              Login completato · Riattiva Scudo
            </button>
          </div>

          <div className="w-full h-2 rounded-full bg-[#DCE7F7] dark:bg-[#1E3764] overflow-hidden">
            <div
              className="h-full rounded-full bg-[#3B82F6] transition-all duration-500"
              style={{ width: `${summary.progressPercent}%` }}
            />
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {CAPTIVE_PORTAL_PRESETS.map((preset) => {
            const Icon = CATEGORY_ICON[preset.category];
            return (
              <button
                key={preset.id}
                type="button"
                data-testid={`captive-portal-start-${preset.id}`}
                onClick={() => onStartPass(preset.id)}
                className="text-left rounded-[20px] bg-[#EEF4FC] dark:bg-[#0E1B33] hover:bg-[#DCE7F7] dark:hover:bg-[#1A2F57] p-4 space-y-2 transition-colors cursor-pointer"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="w-8 h-8 rounded-full bg-[#3B82F6]/15 dark:bg-[#1E3764] text-[#2563EB] dark:text-[#93C5FD] inline-flex items-center justify-center">
                    <Icon className="w-4 h-4" aria-hidden="true" />
                  </span>
                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#2563EB] dark:text-[#93C5FD]">
                    <Timer className="w-3 h-3" aria-hidden="true" />
                    <span>Pass {summary.defaultDurationSeconds}s</span>
                  </span>
                </div>
                <div>
                  <p className="text-xs font-semibold text-[#0F1C2E] dark:text-white break-words leading-snug">
                    {preset.networkName}
                  </p>
                  <p className="font-mono text-[10.5px] text-[#52698A] dark:text-[#A3BBE0] break-all leading-snug">
                    {preset.portalHost}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      )}

      {/* Safety switches */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pt-1">
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            role="switch"
            aria-checked={summary.autoDetectEnabled}
            data-testid="captive-autodetect-toggle"
            onClick={() => onToggleAutoDetect(!summary.autoDetectEnabled)}
            className={`px-3 py-1.5 rounded-full text-xs font-semibold cursor-pointer transition-colors ${
              summary.autoDetectEnabled
                ? 'bg-[#C7DDFE] text-[#0B1528]'
                : 'bg-[#EEF4FC] dark:bg-[#0E1B33] text-[#52698A] dark:text-[#A3BBE0]'
            }`}
          >
            Rilevamento automatico: {summary.autoDetectEnabled ? 'ON' : 'OFF'}
          </button>

          <button
            type="button"
            role="switch"
            aria-checked={summary.blockPublicLanScansAfterLogin}
            data-testid="captive-lanscan-toggle"
            onClick={() => onToggleLanScanShield(!summary.blockPublicLanScansAfterLogin)}
            className={`px-3 py-1.5 rounded-full text-xs font-semibold cursor-pointer transition-colors ${
              summary.blockPublicLanScansAfterLogin
                ? 'bg-[#10B981]/15 text-[#047857] dark:text-[#6EE7B7]'
                : 'bg-[#EEF4FC] dark:bg-[#0E1B33] text-[#52698A] dark:text-[#A3BBE0]'
            }`}
          >
            Blocco scansioni LAN pubblica: {summary.blockPublicLanScansAfterLogin ? 'ON' : 'OFF'}
          </button>
        </div>

        {summary.lastCompletedPortal && (
          <div className="flex items-center gap-1.5 text-[11px] text-[#52698A] dark:text-[#A3BBE0]">
            <ShieldCheck className="w-3.5 h-3.5 text-[#047857] dark:text-[#6EE7B7] shrink-0" aria-hidden="true" />
            <span>Ultimo accesso protetto: {summary.lastCompletedPortal}</span>
          </div>
        )}
      </div>
    </section>
  );
};
