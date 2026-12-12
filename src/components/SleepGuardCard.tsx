import React, { useMemo } from 'react';
import { BatteryCharging, Moon } from 'lucide-react';
import { computeSleepGuardReport } from '../engine/wave2FeaturesEngine';
import type { AdAwayConfig } from '../engine/types';

interface SleepGuardCardProps {
  config: AdAwayConfig;
  onToggleSleepGuard: (enabled: boolean) => void;
  onToggleVampireDomain: (domain: string) => void;
}

export const SleepGuardCard: React.FC<SleepGuardCardProps> = ({
  config,
  onToggleSleepGuard,
  onToggleVampireDomain
}) => {
  const report = useMemo(() => computeSleepGuardReport(config), [config]);
  const sg = config.sleepGuard;
  const maxBucket = Math.max(1, ...report.hourlyBuckets.map((b) => b.blockedPings));

  return (
    <section
      aria-label="Sleep-Guard: Tracker a Schermo Spento e Standby 5G"
      data-testid="sleep-guard-section"
      className="rounded-[26px] bg-white dark:bg-[#142646] border border-[#DCE7F7] dark:border-[#1E3764] p-6 space-y-5"
    >
      {/* Header + Master Toggle */}
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2 text-xs text-[#52698A] dark:text-[#93C5FD]">
            <span className="inline-flex items-center gap-1 font-semibold text-[#2563EB] dark:text-[#60A5FA]">
              <Moon className="w-3.5 h-3.5" aria-hidden="true" />
              <span>PowerManager.isInteractive</span>
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">
              {String(sg.startHour).padStart(2, '0')}:00 – {String(sg.endHour).padStart(2, '0')}:00
            </span>
            <span aria-hidden="true">·</span>
            <span>Standby 5G OnePlus 15</span>
          </div>
          <h2 className="text-base font-semibold text-[#0F1C2E] dark:text-[#F1F5F9]">
            Sleep-Guard: Tracker a Schermo Spento
          </h2>
          <p className="text-xs text-[#52698A] dark:text-[#A3BBE0] max-w-2xl">
            Intercetta e registra i domini che tentano richieste DNS mentre lo schermo è spento,
            evitando i risvegli del modem 5G in tasca o sul comodino.
          </p>
        </div>

        <button
          type="button"
          role="switch"
          aria-checked={sg.enabled}
          aria-label="Attiva o disattiva Sleep-Guard a schermo spento"
          data-testid="sleep-guard-master-toggle"
          onClick={() => onToggleSleepGuard(!sg.enabled)}
          className={`inline-flex items-center gap-2.5 px-4 py-2 rounded-full text-xs font-semibold cursor-pointer transition-colors shrink-0 self-start ${
            sg.enabled
              ? 'bg-[#3B82F6] text-white hover:bg-[#2563EB]'
              : 'bg-[#E3ECF9] dark:bg-[#1E3764] text-[#4B6384] dark:text-[#A3BBE0]'
          }`}
        >
          <span>{sg.enabled ? 'Sleep-Guard Attivo' : 'Sleep-Guard in Pausa'}</span>
        </button>
      </div>

      {/* KPIs + Hourly Wakeup Chart */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        <div className="xl:col-span-4 grid grid-cols-2 xl:grid-cols-1 gap-3">
          <div className="rounded-[20px] bg-[#EEF4FC] dark:bg-[#0E1B33] p-4 space-y-1">
            <p className="text-xs text-[#52698A] dark:text-[#A3BBE0]">
              Ping bloccati (00:00–07:00)
            </p>
            <p
              data-testid="sleep-guard-total-pings"
              className="text-2xl font-bold font-mono tabular-nums text-[#0F1C2E] dark:text-white"
            >
              {report.totalBlockedPings}
            </p>
            <p className="text-[11px] text-[#52698A] dark:text-[#8CA8D4] tabular-nums">
              {report.activeVampireBlocks} / {report.totalVampires} tracker vampiro bloccati
            </p>
          </div>

          <div className="rounded-[20px] bg-[#EEF4FC] dark:bg-[#0E1B33] p-4 space-y-1">
            <div className="flex items-center gap-1.5 text-xs text-[#047857] dark:text-[#6EE7B7]">
              <BatteryCharging className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Standby 5G risparmiato</span>
            </div>
            <p
              data-testid="sleep-guard-saved-minutes"
              className="text-2xl font-bold font-mono tabular-nums text-[#047857] dark:text-[#6EE7B7]"
            >
              +{report.estimatedStandbyMinutesSaved} min
            </p>
            <p className="text-[11px] text-[#52698A] dark:text-[#8CA8D4]">
              Meno transizioni 5G RRC_CONNECTED a schermo spento
            </p>
          </div>
        </div>

        {/* 00:00 - 07:00 Hourly Bar Chart */}
        <div className="xl:col-span-8 rounded-[20px] bg-[#EEF4FC] dark:bg-[#0E1B33] p-4 flex flex-col justify-between gap-4">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-semibold text-[#0F1C2E] dark:text-[#F1F5F9]">
              Risvegli DNS notturni intercettati per fascia oraria
            </p>
            <span className="text-[11px] text-[#52698A] dark:text-[#93C5FD] tabular-nums">
              Schermo OFF · Solo blocco locale
            </span>
          </div>

          <div
            className="grid grid-cols-8 gap-2 sm:gap-3 items-end h-36 pt-4"
            aria-label="Grafico orario ping bloccati da mezzanotte alle sette"
          >
            {report.hourlyBuckets.map((bucket) => {
              const heightPct = sg.enabled
                ? Math.max(14, Math.round((bucket.blockedPings / maxBucket) * 100))
                : 8;
              return (
                <div
                  key={bucket.hourLabel}
                  className="flex flex-col items-center justify-end h-full gap-1.5"
                >
                  <span className="text-[10px] font-mono tabular-nums text-[#4B6384] dark:text-[#A3BBE0]">
                    {bucket.blockedPings}
                  </span>
                  <div className="w-full flex-1 flex items-end justify-center">
                    <div
                      style={{ height: `${heightPct}%` }}
                      className={`w-full max-w-[34px] rounded-t-lg transition-all duration-300 ${
                        sg.enabled
                          ? bucket.wakeupPeaks > 0
                            ? 'bg-gradient-to-t from-[#2563EB] to-[#60A5FA]'
                            : 'bg-[#3B82F6]/75'
                          : 'bg-[#94A3B8]/40'
                      }`}
                    />
                  </div>
                  <span className="text-[10px] font-mono tabular-nums text-[#52698A] dark:text-[#8CA8D4]">
                    {bucket.hourLabel.slice(0, 2)}h
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Vampire Domains List with 1-tap Blocca in Standby toggles */}
      <div className="space-y-2">
        <p className="text-xs font-semibold text-[#0F1C2E] dark:text-[#F1F5F9]">
          Tracker «Vampiro» rilevati a schermo spento
        </p>
        <div className="divide-y divide-[#E4EDF9] dark:divide-[#1E3764] rounded-[20px] bg-[#EEF4FC] dark:bg-[#0E1B33] overflow-hidden">
          {sg.vampireDomains.map((item) => (
            <div
              key={item.domain}
              className="px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
            >
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-xs sm:text-sm font-semibold text-[#0F1C2E] dark:text-[#F1F5F9] break-all">
                    {item.domain}
                  </span>
                  <span className="text-[11px] text-[#52698A] dark:text-[#93C5FD]">
                    {item.appName}
                  </span>
                </div>
                <p className="text-[11px] text-[#52698A] dark:text-[#A3BBE0] tabular-nums">
                  {item.pingsPerNight} ping notturni/notte a schermo spento
                </p>
              </div>

              <button
                type="button"
                role="switch"
                aria-checked={item.blockedInStandby}
                data-testid={`sleep-guard-domain-${item.domain}`}
                onClick={() => onToggleVampireDomain(item.domain)}
                className={`inline-flex items-center justify-center px-3.5 py-1.5 rounded-full text-xs font-semibold cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
                  item.blockedInStandby
                    ? 'bg-[#047857] dark:bg-[#0E3335] text-white dark:text-[#6EE7B7] hover:opacity-90'
                    : 'bg-white dark:bg-[#142646] border border-[#CBD8EC] dark:border-[#2C4A7E] text-[#4B6384] dark:text-[#C7DDFE] hover:border-[#3B82F6]'
                }`}
              >
                {item.blockedInStandby ? 'Bloccato in Standby' : 'Blocca in Standby'}
              </button>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};
