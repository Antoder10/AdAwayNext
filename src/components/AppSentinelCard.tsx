import React, { useMemo } from 'react';
import {
  CheckCircle2,
  Plus,
  Radar,
  ShieldAlert,
  ShieldCheck,
  Waypoints
} from 'lucide-react';
import { evaluateObservedApps } from '../engine/sentinelLeakBurstEngine';
import type { AdAwayConfig, NewAppSentinelSettings } from '../engine/types';

interface AppSentinelCardProps {
  config: AdAwayConfig;
  onUpdateSentinel: (patch: Partial<NewAppSentinelSettings>) => void;
  onBlockAllSdks: (appId: string) => void;
  onTrustApp: (appId: string) => void;
  onSplitTunnelApp: (packageName: string, appName: string) => void;
  onSimulateInstall: () => void;
}

export const AppSentinelCard: React.FC<AppSentinelCardProps> = ({
  config,
  onUpdateSentinel,
  onBlockAllSdks,
  onTrustApp,
  onSplitTunnelApp,
  onSimulateInstall
}) => {
  const apps = useMemo(() => evaluateObservedApps(config), [config]);
  const activeObservingCount = apps.filter((a) => a.status === 'observing').length;

  return (
    <section
      aria-label="Sentinel Nuove App Monitor 24h"
      data-testid="app-sentinel-section"
      className="rounded-[26px] bg-white dark:bg-[#142646] p-6 space-y-5"
    >
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span className="w-9 h-9 rounded-full bg-[#E3ECF9] dark:bg-[#1E3764] text-[#2563EB] dark:text-[#93C5FD] inline-flex items-center justify-center shrink-0">
            <Radar className="w-4 h-4" aria-hidden="true" />
          </span>
          <div>
            <h2 className="text-base font-semibold text-[#0F1C2E] dark:text-[#F1F5F9]">
              Sentinel Nuove App (Monitor 24h al 1° Avvio)
            </h2>
            <p className="text-xs text-[#52698A] dark:text-[#A3BBE0]">
              {activeObservingCount > 0
                ? `${activeObservingCount} app sotto osservazione nelle prime 24 ore · Rilevamento SDK automatico`
                : 'Tutte le nuove app installate sono già state verificate o blindate'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            data-testid="sentinel-simulate-install-btn"
            onClick={onSimulateInstall}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[#EEF4FC] dark:bg-[#1E3764] hover:bg-[#DCE8F8] dark:hover:bg-[#27467C] text-[#0F1C2E] dark:text-[#F1F5F9] text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors"
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Simula nuova app</span>
          </button>

          <button
            type="button"
            role="switch"
            aria-checked={config.newAppSentinel.notifyOnFirstLaunch}
            onClick={() =>
              onUpdateSentinel({
                notifyOnFirstLaunch: !config.newAppSentinel.notifyOnFirstLaunch
              })
            }
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors ${
              config.newAppSentinel.notifyOnFirstLaunch
                ? 'bg-[#C7DDFE] text-[#0B1528]'
                : 'bg-[#EEF4FC] dark:bg-[#0E1B33] text-[#52698A] dark:text-[#A3BBE0]'
            }`}
          >
            <span>Avvisa al 1° avvio</span>
            <span className="font-mono text-[10.5px]">
              {config.newAppSentinel.notifyOnFirstLaunch ? 'ON' : 'OFF'}
            </span>
          </button>
        </div>
      </div>

      {/* Observed Apps List */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
        {apps.map((app) => {
          const isClean = app.trackerDomains.length === 0;
          const isShielded = app.status === 'shielded';
          const isTrusted = app.status === 'trusted';
          const isBypassed = app.status === 'bypassed';

          return (
            <article
              key={app.id}
              data-testid={`sentinel-app-${app.packageName}`}
              className="rounded-[20px] bg-[#EEF4FC] dark:bg-[#0E1B33] p-4 flex flex-col justify-between gap-3.5"
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-2.5">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-[#0F1C2E] dark:text-white break-words leading-snug">
                      {app.appName}
                    </p>
                    <p className="text-[11px] text-[#52698A] dark:text-[#A3BBE0] break-words leading-snug">
                      {app.installedLabel} · {app.hoursRemaining}h rimanenti ·{' '}
                      <span className="font-mono">{app.packageName}</span>
                    </p>
                  </div>

                  {isClean || isTrusted ? (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#D1FAE5] dark:bg-[#0E3335] text-[#047857] dark:text-[#6EE7B7] text-[10.5px] font-semibold shrink-0 whitespace-nowrap">
                      <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
                      {isClean ? '0 tracker · Pulita' : 'Consentita'}
                    </span>
                  ) : isShielded ? (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#DBEAFE] dark:bg-[#1E3A68] text-[#1D4ED8] dark:text-[#93C5FD] text-[10.5px] font-semibold shrink-0 whitespace-nowrap">
                      <ShieldCheck className="w-3 h-3" aria-hidden="true" />
                      SDK bloccati
                    </span>
                  ) : isBypassed ? (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#E2E8F0] dark:bg-[#1E293B] text-[#334155] dark:text-[#CBD5E1] text-[10.5px] font-semibold shrink-0 whitespace-nowrap">
                      <Waypoints className="w-3 h-3" aria-hidden="true" />
                      Split Tunnel
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#FFE4E8] dark:bg-[#3A1627] text-[#BE123C] dark:text-[#FDA4AF] text-[10.5px] font-semibold shrink-0 whitespace-nowrap">
                      <ShieldAlert className="w-3 h-3" aria-hidden="true" />
                      {app.trackerDomains.length} tracker al 1° avvio
                    </span>
                  )}
                </div>

                {app.sdkCategories.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    {app.sdkCategories.map((cat) => (
                      <span
                        key={cat}
                        className="px-2 py-0.5 rounded-md bg-white dark:bg-[#142646] text-[10.5px] font-medium text-[#4B6384] dark:text-[#C7DDFE]"
                      >
                        SDK {cat}
                      </span>
                    ))}
                  </div>
                )}

                {app.trackerDomains.length > 0 ? (
                  <div className="rounded-[14px] bg-white dark:bg-[#142646] p-3 space-y-1">
                    {app.trackerDomains.slice(0, 4).map((domain) => (
                      <div
                        key={domain}
                        className="flex items-center justify-between gap-2 text-[11.5px] font-mono"
                      >
                        <span className="text-[#0F1C2E] dark:text-[#DCE8F8] break-words leading-snug">
                          {domain}
                        </span>
                        <span
                          className={`text-[10px] font-sans font-semibold shrink-0 ${
                            isShielded
                              ? 'text-[#047857] dark:text-[#6EE7B7]'
                              : 'text-[#E11D48] dark:text-[#FDA4AF]'
                          }`}
                        >
                          {isShielded ? 'Bloccato' : 'Rilevato'}
                        </span>
                      </div>
                    ))}
                    {app.trackerDomains.length > 4 && (
                      <p className="text-[10.5px] text-[#52698A] dark:text-[#8CA8D4] pt-0.5">
                        +{app.trackerDomains.length - 4} altri domini di profilazione rilevati
                      </p>
                    )}
                  </div>
                ) : (
                  <div className="rounded-[14px] bg-white dark:bg-[#142646] px-3 py-2.5 text-xs text-[#047857] dark:text-[#6EE7B7]">
                    Nessuna chiamata a tracker pubblicitari o broker dati rilevata nelle prime 24h.
                  </div>
                )}
              </div>

              {!isClean && (
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <button
                    type="button"
                    data-testid={`sentinel-block-all-${app.packageName}`}
                    onClick={() => onBlockAllSdks(app.id)}
                    disabled={isShielded}
                    className={`flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-full text-xs font-semibold whitespace-nowrap transition-colors ${
                      isShielded
                        ? 'bg-[#D1FAE5] dark:bg-[#0E3335] text-[#047857] dark:text-[#6EE7B7] cursor-default'
                        : 'bg-[#FB7185] hover:bg-[#F43F5E] text-[#0B1528] cursor-pointer'
                    }`}
                  >
                    <ShieldCheck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>{isShielded ? 'Tracker blindati' : 'Blocca tutti gli SDK'}</span>
                  </button>

                  {!isTrusted && !isShielded && (
                    <button
                      type="button"
                      onClick={() => onTrustApp(app.id)}
                      className="px-3 py-2 rounded-full bg-white dark:bg-[#142646] hover:bg-[#DCE8F8] dark:hover:bg-[#1E3764] text-[#0F1C2E] dark:text-[#C7DDFE] text-xs font-semibold whitespace-nowrap cursor-pointer"
                    >
                      Consenti
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => onSplitTunnelApp(app.packageName, app.appName)}
                    className="px-3 py-2 rounded-full bg-white dark:bg-[#142646] hover:bg-[#DCE8F8] dark:hover:bg-[#1E3764] text-[#4B6384] dark:text-[#A3BBE0] text-xs font-semibold whitespace-nowrap cursor-pointer"
                  >
                    {isBypassed ? 'Rimuovi bypass' : 'Split Tunnel'}
                  </button>
                </div>
              )}
            </article>
          );
        })}
      </div>
    </section>
  );
};
