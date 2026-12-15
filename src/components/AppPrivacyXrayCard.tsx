import React, { useMemo, useState } from 'react';
import { Moon, Search, Shield, Wifi, WifiOff } from 'lucide-react';
import { computeAppPrivacyXray } from '../engine/nextLevelShieldEngine';
import type { AdAwayConfig, AppFirewallMode, AppPrivacyGrade } from '../engine/types';

interface AppPrivacyXrayCardProps {
  config: AdAwayConfig;
  onSetAppFirewallMode: (packageName: string, appName: string, mode: AppFirewallMode) => void;
  onToggleNightShield: (enabled: boolean) => void;
}

function gradeBadgeClasses(grade: AppPrivacyGrade): string {
  switch (grade) {
    case 'A+':
    case 'A':
      return 'bg-[#DCFCE7] dark:bg-[#0E3335] text-[#047857] dark:text-[#6EE7B7]';
    case 'B':
    case 'C':
      return 'bg-[#E3ECF9] dark:bg-[#1E3764] text-[#1D4ED8] dark:text-[#93C5FD]';
    case 'D':
      return 'bg-[#FEF3C7] dark:bg-[#3A2B12] text-[#B45309] dark:text-[#FCD34D]';
    case 'F':
      return 'bg-[#FFE4E6] dark:bg-[#3A1B2E] text-[#BE123C] dark:text-[#FDA4AF]';
  }
}

export const AppPrivacyXrayCard: React.FC<AppPrivacyXrayCardProps> = ({
  config,
  onSetAppFirewallMode,
  onToggleNightShield
}) => {
  const [query, setQuery] = useState('');
  const [modeFilter, setModeFilter] = useState<'all' | AppFirewallMode>('all');

  const report = useMemo(() => computeAppPrivacyXray(config), [config]);
  const maxNightBucket = useMemo(
    () => Math.max(1, ...report.nightBuckets.map((b) => b.count)),
    [report.nightBuckets]
  );

  const visibleApps = useMemo(() => {
    const q = query.trim().toLowerCase();
    return report.apps.filter((app) => {
      if (modeFilter !== 'all' && app.firewallMode !== modeFilter) return false;
      if (!q) return true;
      return (
        app.appName.toLowerCase().includes(q) ||
        app.packageName.toLowerCase().includes(q) ||
        app.companies.some((c) => c.toLowerCase().includes(q))
      );
    });
  }, [report.apps, query, modeFilter]);

  return (
    <section
      aria-label="Raggi X Privacy App e Attività a Schermo Spento"
      className="space-y-5"
    >
      {/* Night Screen-Off Activity Timeline Card */}
      <div className="bg-white dark:bg-[#142646] rounded-[26px] p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-[14px] bg-[#E3ECF9] dark:bg-[#1E3764] text-[#2563EB] dark:text-[#60A5FA] flex items-center justify-center shrink-0">
              <Moon className="w-5 h-5" aria-hidden="true" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-semibold text-[#0F1C2E] dark:text-[#F1F5F9]">
                Attività a Schermo Spento (Notte · 00:00 – 06:00)
              </h2>
              <p className="text-xs text-[#4B6384] dark:text-[#A3BBE0] mt-0.5">
                {config.appPrivacyXray.nightShieldEnabled
                  ? `${report.totalNightPingsBlocked} ping silenziosi bloccati mentre dormivi · ${report.offlineAppsCount} app offline · ${report.wifiOnlyAppsCount} solo Wi-Fi`
                  : 'Scudo notturno in pausa · riattivalo per silenziare i risvegli tracker'}
              </p>
            </div>
          </div>

          <div className="inline-flex items-center gap-2.5 text-xs font-semibold text-[#0F1C2E] dark:text-[#C7DDFE] self-start sm:self-auto">
            <span>Scudo Notte</span>
            <button
              type="button"
              role="switch"
              aria-checked={config.appPrivacyXray.nightShieldEnabled}
              aria-label="Attiva Scudo Notte a schermo spento"
              onClick={() => onToggleNightShield(!config.appPrivacyXray.nightShieldEnabled)}
              className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors cursor-pointer focus:outline-none focus:ring-2 focus:ring-[#3B82F6] ${
                config.appPrivacyXray.nightShieldEnabled
                  ? 'bg-[#3B82F6]'
                  : 'bg-[#CBD5E1] dark:bg-[#22375C]'
              }`}
            >
              <span
                className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${
                  config.appPrivacyXray.nightShieldEnabled ? 'translate-x-6' : 'translate-x-1'
                }`}
              />
            </button>
          </div>
        </div>

        {/* 24-bar Night Sparkline */}
        <div className="rounded-[20px] bg-[#F0F5FC] dark:bg-[#0E1B33] p-4 space-y-2.5">
          <div
            className="h-24 flex items-end gap-1.5"
            role="img"
            aria-label={`Grafico attività notturna 00:00-06:00: ${report.totalNightPingsBlocked} ping bloccati`}
          >
            {report.nightBuckets.map((bucket) => {
              const heightPct =
                bucket.count === 0 ? 6 : Math.max(14, Math.round((bucket.count / maxNightBucket) * 100));
              return (
                <div
                  key={bucket.label}
                  title={`${bucket.label} · ${bucket.count} ping bloccati`}
                  className="flex-1 h-full flex items-end"
                >
                  <div
                    style={{ height: `${heightPct}%` }}
                    className={`w-full rounded-t-full transition-all ${
                      config.appPrivacyXray.nightShieldEnabled
                        ? 'bg-[#3B82F6] dark:bg-[#3B82F6]'
                        : 'bg-[#94A3B8]/40'
                    }`}
                  />
                </div>
              );
            })}
          </div>
          <div className="flex items-center justify-between text-[11px] font-mono text-[#52698A] dark:text-[#A3BBE0]">
            <span>00:00</span>
            <span>02:00</span>
            <span>04:00</span>
            <span>06:00</span>
          </div>
        </div>
      </div>

      {/* App Privacy Grades + 3-Way Firewall Controls */}
      <div className="bg-white dark:bg-[#142646] rounded-[26px] p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h3 className="text-base font-semibold text-[#0F1C2E] dark:text-[#F1F5F9]">
              Raggi X Privacy &amp; Firewall Per-App ({visibleApps.length})
            </h3>
            <p className="text-xs text-[#4B6384] dark:text-[#A3BBE0]">
              Voto da A+ a F in base ai tracker reali · metti i giochi pieni di pubblicità in{' '}
              <strong>Offline</strong> in 1 tap.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search
                className="w-3.5 h-3.5 text-[#52698A] dark:text-[#A3BBE0] absolute left-3 top-1/2 -translate-y-1/2"
                aria-hidden="true"
              />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Cerca app o tracker..."
                aria-label="Cerca app nei Raggi X Privacy"
                className="pl-8 pr-3 py-1.5 rounded-full bg-[#F0F5FC] dark:bg-[#0E1B33] text-xs text-[#0F1C2E] dark:text-[#F1F5F9] focus:outline-none focus:ring-2 focus:ring-[#3B82F6]"
              />
            </div>

            <div className="inline-flex rounded-full bg-[#F0F5FC] dark:bg-[#0E1B33] p-1 gap-0.5">
              {(
                [
                  { id: 'all', label: 'Tutte' },
                  { id: 'offline', label: 'Offline' },
                  { id: 'wifi_only', label: 'Solo Wi-Fi' },
                  { id: 'shield', label: 'Scudo' }
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setModeFilter(tab.id)}
                  className={`px-2.5 py-1 rounded-full text-[11px] font-semibold cursor-pointer transition-colors ${
                    modeFilter === tab.id
                      ? 'bg-[#3B82F6] text-white'
                      : 'text-[#52698A] dark:text-[#A3BBE0]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="space-y-3">
          {visibleApps.map((app) => (
            <div
              key={app.packageName}
              className="rounded-[20px] bg-[#F0F5FC] dark:bg-[#0E1B33] p-4 flex flex-col md:flex-row md:items-center md:justify-between gap-3"
            >
              <div className="space-y-1 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-sm font-semibold text-[#0F1C2E] dark:text-[#F1F5F9]">
                    {app.appName}
                  </p>
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${gradeBadgeClasses(app.grade)}`}
                  >
                    Voto {app.grade}
                  </span>
                  <span className="text-xs text-[#4B6384] dark:text-[#A3BBE0] tabular-nums">
                    {app.trackersPerDay} tracker/g · {app.nightPings} ping notturni
                  </span>
                </div>
                <p className="text-[11px] text-[#52698A] dark:text-[#A3BBE0] break-words leading-snug">
                  {app.packageName} · {app.companies.join(', ')}
                </p>
              </div>

              {/* 3-way Firewall Selector: Scudo | Solo Wi-Fi | Offline */}
              <div
                role="group"
                aria-label={`Modalità rete per ${app.appName}`}
                className="inline-flex rounded-full bg-white dark:bg-[#142646] p-1 gap-1 self-start md:self-auto shrink-0 border border-[#D6E3F4] dark:border-[#22375C]"
              >
                {(
                  [
                    {
                      id: 'shield',
                      label: 'Scudo',
                      icon: <Shield className="w-3 h-3" aria-hidden="true" />
                    },
                    {
                      id: 'wifi_only',
                      label: 'Wi-Fi',
                      icon: <Wifi className="w-3 h-3" aria-hidden="true" />
                    },
                    {
                      id: 'offline',
                      label: 'Offline',
                      icon: <WifiOff className="w-3 h-3" aria-hidden="true" />
                    }
                  ] as const
                ).map((opt) => {
                  const active = app.firewallMode === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => onSetAppFirewallMode(app.packageName, app.appName, opt.id)}
                      aria-pressed={active}
                      className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-semibold cursor-pointer transition-colors ${
                        active
                          ? opt.id === 'offline'
                            ? 'bg-[#FB7185] text-white'
                            : 'bg-[#3B82F6] text-white'
                          : 'text-[#52698A] dark:text-[#A3BBE0] hover:text-[#0F1C2E] dark:hover:text-white'
                      }`}
                    >
                      {opt.icon}
                      <span>{opt.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};
