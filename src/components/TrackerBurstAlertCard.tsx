import React, { useMemo } from 'react';
import {
  Activity,
  BatteryCharging,
  CheckCircle2,
  Clock,
  ShieldAlert,
  Zap
} from 'lucide-react';
import { evaluateTrackerBursts } from '../engine/sentinelLeakBurstEngine';
import type {
  AdAwayConfig,
  BurstAntiLoopPolicy,
  BurstRetryThreshold,
  TemporaryAllowDurationMinutes,
  TrackerBurstAlertSettings
} from '../engine/types';

interface TrackerBurstAlertCardProps {
  config: AdAwayConfig;
  onUpdateBurstSettings: (patch: Partial<TrackerBurstAlertSettings>) => void;
  onMitigateAppBurst: (packageName: string, appName: string) => void;
  onMitigateAllBursts: () => void;
  onAddTemporaryAllow: (domain: string, durationMinutes: TemporaryAllowDurationMinutes) => void;
}

const THRESHOLD_OPTIONS: BurstRetryThreshold[] = [40, 60, 90];

const POLICY_OPTIONS: { id: BurstAntiLoopPolicy; label: string }[] = [
  { id: 'nxdomain_fast', label: 'NXDOMAIN Anti-Loop' },
  { id: 'null_zero_ip', label: '0.0.0.0 · TTL 180s' },
  { id: 'throttle_5s', label: 'Throttle 5s' }
];

export const TrackerBurstAlertCard: React.FC<TrackerBurstAlertCardProps> = ({
  config,
  onUpdateBurstSettings,
  onMitigateAppBurst,
  onMitigateAllBursts,
  onAddTemporaryAllow
}) => {
  const summary = useMemo(() => evaluateTrackerBursts(config), [config]);

  return (
    <section
      aria-label="Allarme Picchi e Loop Batteria Tracker Burst Alert"
      data-testid="tracker-burst-alert-section"
      className="rounded-[26px] bg-white dark:bg-[#142646] p-6 space-y-5"
    >
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span
            className={`w-9 h-9 rounded-full inline-flex items-center justify-center shrink-0 ${
              summary.activeBurstCount > 0
                ? 'bg-[#FFE4E8] dark:bg-[#3A1627] text-[#BE123C] dark:text-[#FDA4AF]'
                : 'bg-[#D1FAE5] dark:bg-[#0E3335] text-[#047857] dark:text-[#6EE7B7]'
            }`}
          >
            <Activity className="w-4 h-4" aria-hidden="true" />
          </span>
          <div>
            <h2 className="text-base font-semibold text-[#0F1C2E] dark:text-[#F1F5F9]">
              Allarme Picchi &amp; Loop Batteria («Tracker Burst Alert»)
            </h2>
            <p className="text-xs text-[#52698A] dark:text-[#A3BBE0]">
              {summary.activeBurstCount > 0
                ? `${summary.activeBurstCount} app in loop di retry oltre ${config.trackerBurstAlert.retryThresholdPerMin} req/min · Rischio drain 5G`
                : `Nessun loop attivo · +${summary.estimatedBatterySavedMinutesDay} min/giorno batteria preservati`}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {summary.activeBurstCount > 0 && (
            <button
              type="button"
              data-testid="burst-mitigate-all-btn"
              onClick={onMitigateAllBursts}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#3B82F6] hover:bg-[#2563EB] text-white text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors"
            >
              <Zap className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Attenua tutti i loop</span>
            </button>
          )}
          <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#D1FAE5] dark:bg-[#0E3335] text-[#047857] dark:text-[#6EE7B7] text-xs font-semibold">
            <BatteryCharging className="w-3.5 h-3.5" aria-hidden="true" />
            <span>+{summary.estimatedBatterySavedMinutesDay}m batteria/g</span>
          </span>
        </div>
      </div>

      {/* Controls Strip: Threshold + Anti-Loop Policy + Auto-Throttle Switch */}
      <div className="rounded-[20px] bg-[#EEF4FC] dark:bg-[#0E1B33] p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3.5">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold text-[#0F1C2E] dark:text-white">
            Soglia allarme:
          </span>
          <div role="group" aria-label="Soglia retry al minuto" className="inline-flex gap-1">
            {THRESHOLD_OPTIONS.map((threshold) => {
              const active = config.trackerBurstAlert.retryThresholdPerMin === threshold;
              return (
                <button
                  key={threshold}
                  type="button"
                  onClick={() => onUpdateBurstSettings({ retryThresholdPerMin: threshold })}
                  className={`px-2.5 py-1 rounded-full text-xs font-mono font-semibold cursor-pointer ${
                    active
                      ? 'bg-[#C7DDFE] text-[#0B1528]'
                      : 'bg-white dark:bg-[#142646] text-[#52698A] dark:text-[#A3BBE0]'
                  }`}
                >
                  &gt;{threshold}/min
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold text-[#0F1C2E] dark:text-white">Risposta:</span>
          <div role="group" aria-label="Strategia anti-loop" className="inline-flex flex-wrap gap-1">
            {POLICY_OPTIONS.map((pol) => {
              const active = config.trackerBurstAlert.antiLoopPolicy === pol.id;
              return (
                <button
                  key={pol.id}
                  type="button"
                  onClick={() => onUpdateBurstSettings({ antiLoopPolicy: pol.id })}
                  className={`px-2.5 py-1 rounded-full text-[11px] font-semibold cursor-pointer ${
                    active
                      ? 'bg-[#3B82F6] text-white'
                      : 'bg-white dark:bg-[#142646] text-[#52698A] dark:text-[#A3BBE0]'
                  }`}
                >
                  {pol.label}
                </button>
              );
            })}
          </div>
        </div>

        <button
          type="button"
          role="switch"
          aria-checked={config.trackerBurstAlert.autoThrottleBackgroundLoops}
          onClick={() =>
            onUpdateBurstSettings({
              autoThrottleBackgroundLoops: !config.trackerBurstAlert.autoThrottleBackgroundLoops
            })
          }
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap cursor-pointer self-start lg:self-auto ${
            config.trackerBurstAlert.autoThrottleBackgroundLoops
              ? 'bg-[#C7DDFE] text-[#0B1528]'
              : 'bg-white dark:bg-[#142646] text-[#52698A] dark:text-[#A3BBE0]'
          }`}
        >
          <span>Auto-Throttle</span>
          <span className="font-mono text-[10.5px]">
            {config.trackerBurstAlert.autoThrottleBackgroundLoops ? 'ON' : 'OFF'}
          </span>
        </button>
      </div>

      {/* Burst Events Grid with Real-Time Spike Bars */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-3.5">
        {summary.events.map((ev) => {
          const isBursting =
            !ev.mitigated && ev.retriesPerMin >= config.trackerBurstAlert.retryThresholdPerMin;
          const maxBar = Math.max(ev.baselineRetriesPerMin, 100);

          return (
            <article
              key={ev.id}
              data-testid={`burst-event-${ev.packageName}`}
              className={`rounded-[20px] p-4 flex flex-col justify-between gap-3.5 ${
                isBursting
                  ? 'bg-[#FFF1F3] dark:bg-[#23142B] ring-1 ring-[#FB7185]/40'
                  : 'bg-[#EEF4FC] dark:bg-[#0E1B33]'
              }`}
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-[#0F1C2E] dark:text-white break-words leading-snug">
                      {ev.appName}
                    </p>
                    <p className="font-mono text-[11px] text-[#52698A] dark:text-[#A3BBE0] break-all leading-snug">
                      {ev.domain}
                    </p>
                  </div>

                  {isBursting ? (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#FFE4E8] dark:bg-[#3A1627] text-[#BE123C] dark:text-[#FDA4AF] text-[10.5px] font-semibold shrink-0">
                      <ShieldAlert className="w-3 h-3" aria-hidden="true" />
                      Picco anomalo
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#D1FAE5] dark:bg-[#0E3335] text-[#047857] dark:text-[#6EE7B7] text-[10.5px] font-semibold shrink-0">
                      <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
                      {ev.mitigated ? 'Attenuato' : 'Normale'}
                    </span>
                  )}
                </div>

                {/* Live Spike Sparkline */}
                <div
                  aria-label={`Grafico picchi retry per ${ev.appName}`}
                  className="rounded-[14px] bg-white dark:bg-[#142646] p-3 space-y-2"
                >
                  <div className="flex items-baseline justify-between gap-2">
                    <span
                      data-testid={`burst-rate-${ev.packageName}`}
                      className={`font-mono text-base font-bold tabular-nums ${
                        isBursting
                          ? 'text-[#E11D48] dark:text-[#FB7185]'
                          : 'text-[#047857] dark:text-[#6EE7B7]'
                      }`}
                    >
                      {ev.retriesPerMin} retry/min
                    </span>
                    <span className="text-[10.5px] text-[#52698A] dark:text-[#A3BBE0]">
                      Drain ~{ev.estimatedBatteryDrainPercentHr.toFixed(1).replace('.', ',')}%/h
                    </span>
                  </div>

                  <div className="grid grid-cols-12 items-end gap-1 h-12">
                    {ev.sparkline.map((val, idx) => {
                      const heightPct = Math.max(10, Math.min(100, Math.round((val / maxBar) * 100)));
                      const hot = !ev.mitigated && val >= config.trackerBurstAlert.retryThresholdPerMin;
                      return (
                        <div
                          key={idx}
                          className={`rounded-t-sm transition-all duration-300 ${
                            hot
                              ? 'bg-[#FB7185]'
                              : ev.mitigated && idx >= 8
                                ? 'bg-[#10B981]'
                                : 'bg-[#3B82F6]/65'
                          }`}
                          style={{ height: `${heightPct}%` }}
                        />
                      );
                    })}
                  </div>

                  {ev.mitigationLabel && (
                    <p className="text-[10.5px] text-[#047857] dark:text-[#6EE7B7] font-medium">
                      {ev.mitigationLabel}
                    </p>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  data-testid={`burst-mitigate-${ev.packageName}`}
                  onClick={() => onMitigateAppBurst(ev.packageName, ev.appName)}
                  disabled={ev.mitigated}
                  className={`flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-full text-xs font-semibold whitespace-nowrap transition-colors ${
                    ev.mitigated
                      ? 'bg-[#D1FAE5] dark:bg-[#0E3335] text-[#047857] dark:text-[#6EE7B7] cursor-default'
                      : 'bg-[#3B82F6] hover:bg-[#2563EB] text-white cursor-pointer'
                  }`}
                >
                  <Zap className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>{ev.mitigated ? 'Anti-Loop attivo' : 'Applica Anti-Loop'}</span>
                </button>

                {!ev.mitigated && (
                  <button
                    type="button"
                    onClick={() => onAddTemporaryAllow(ev.domain, 15)}
                    className="inline-flex items-center gap-1 px-3 py-2 rounded-full bg-white dark:bg-[#142646] hover:bg-[#DCE8F8] dark:hover:bg-[#1E3764] text-[#4B6384] dark:text-[#C7DDFE] text-xs font-semibold whitespace-nowrap cursor-pointer"
                  >
                    <Clock className="w-3 h-3" aria-hidden="true" />
                    <span>Pausa 15m</span>
                  </button>
                )}
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
};
