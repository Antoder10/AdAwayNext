import React, { useMemo } from 'react';
import { RefreshCw, ShieldCheck, Wifi, Radio } from 'lucide-react';
import { evaluatePiHoleCompanionStatus } from '../engine/shieldProEngine';
import type {
  AdAwayConfig,
  ExternalVpnAppId,
  PiHoleCompanionSettings,
  SimulatedNetworkType
} from '../engine/types';

interface PiHoleCompanionCardProps {
  config: AdAwayConfig;
  onUpdateCompanion: (patch: Partial<PiHoleCompanionSettings>) => void;
  onSelectScenario: (network: SimulatedNetworkType, externalVpn: ExternalVpnAppId) => void;
  onQuickDomainDecision: (domain: string, allow: boolean) => void;
  onRefreshLiveQueries: () => void;
}

export const PiHoleCompanionCard: React.FC<PiHoleCompanionCardProps> = ({
  config,
  onUpdateCompanion,
  onSelectScenario,
  onQuickDomainDecision,
  onRefreshLiveQueries
}) => {
  const status = useMemo(() => evaluatePiHoleCompanionStatus(config), [config]);
  const companion = config.piHoleCompanion;

  const activeScenario: '5g' | 'home_wifi' | 'wireguard' =
    config.vpnCoexistence.simulatedExternalVpn === 'wireguard'
      ? 'wireguard'
      : config.wifiAutomation.simulatedNetwork === 'home_wifi'
        ? 'home_wifi'
        : '5g';

  return (
    <section
      aria-label="Modalità Companion Pi-hole v6 e WireGuard-Aware"
      data-testid="pihole-companion-section"
      className="rounded-[26px] bg-white dark:bg-[#142646] border border-[#DCE7F7] dark:border-[#1E3764] p-6 space-y-5"
    >
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-xs text-[#52698A] dark:text-[#93C5FD]">
            <span>Pi-hole v6 REST API</span>
            <span aria-hidden="true">·</span>
            <span>WireGuard-Aware</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">{status.piHoleTargetHost}</span>
          </div>
          <h2 className="text-base font-semibold text-[#0F1C2E] dark:text-[#F1F5F9]">
            Modalità Companion Pi-hole &amp; Coesistenza WireGuard
          </h2>
          <p className="text-xs text-[#52698A] dark:text-[#A3BBE0] max-w-2xl">
            Quando sei sul Wi-Fi di casa o collegato in 5G via WireGuard, NextShield sospende il
            tunnel locale senza conflitti e diventa il telecomando live del tuo Pi-hole v6.
          </p>
        </div>

        <button
          type="button"
          data-testid="pihole-companion-refresh-btn"
          onClick={onRefreshLiveQueries}
          className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-full bg-[#3B82F6] hover:bg-[#2563EB] text-white text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors"
        >
          <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Aggiorna Query v6</span>
        </button>
      </div>

      {/* Live Scenario Switcher (3-way segmented control) */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 rounded-[18px] bg-[#EEF4FC] dark:bg-[#0E1B33] p-4">
        <div className="space-y-1 min-w-0">
          <p
            data-testid="pihole-companion-headline"
            className={`text-sm font-semibold ${
              status.activeProtector === 'unprotected'
                ? 'text-[#B45309] dark:text-[#FCD34D]'
                : 'text-[#047857] dark:text-[#6EE7B7]'
            }`}
          >
            {status.headline}
          </p>
          <p className="text-xs text-[#4B6384] dark:text-[#A3BBE0] leading-relaxed">
            {status.detail}
          </p>
          <p className="text-[11px] text-[#52698A] dark:text-[#8CA8D4]">
            Tunnel VPN locale:{' '}
            <strong className="text-[#0F1C2E] dark:text-white">
              {status.vpnTunnelSuspended ? 'Sospeso (0% batteria · DNS gestito da Pi-hole)' : 'Attivo in autonomia'}
            </strong>
          </p>
        </div>

        <div
          role="group"
          aria-label="Simula contesto rete per Modalità Companion"
          className="inline-flex items-center gap-1 p-1 rounded-xl bg-white dark:bg-[#142646] border border-[#DCE7F7] dark:border-[#1E3764] shrink-0 self-start lg:self-center"
        >
          <button
            type="button"
            data-testid="companion-scenario-5g"
            onClick={() => onSelectScenario('cellular_5g', 'none')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap cursor-pointer transition-colors ${
              activeScenario === '5g'
                ? 'bg-[#3B82F6] text-white'
                : 'text-[#4B6384] dark:text-[#A3BBE0] hover:text-[#0F1C2E] dark:hover:text-white'
            }`}
          >
            <Radio className="w-3.5 h-3.5" aria-hidden="true" />
            <span>5G Locale</span>
          </button>
          <button
            type="button"
            data-testid="companion-scenario-home"
            onClick={() => onSelectScenario('home_wifi', 'none')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap cursor-pointer transition-colors ${
              activeScenario === 'home_wifi'
                ? 'bg-[#3B82F6] text-white'
                : 'text-[#4B6384] dark:text-[#A3BBE0] hover:text-[#0F1C2E] dark:hover:text-white'
            }`}
          >
            <Wifi className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Wi-Fi Casa</span>
          </button>
          <button
            type="button"
            data-testid="companion-scenario-wireguard"
            onClick={() => onSelectScenario('cellular_5g', 'wireguard')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap cursor-pointer transition-colors ${
              activeScenario === 'wireguard'
                ? 'bg-[#3B82F6] text-white'
                : 'text-[#4B6384] dark:text-[#A3BBE0] hover:text-[#0F1C2E] dark:hover:text-white'
            }`}
          >
            <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
            <span>5G + WireGuard</span>
          </button>
        </div>
      </div>

      {/* Toggles */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <label className="flex items-start justify-between gap-3 rounded-[16px] bg-[#F7FAFE] dark:bg-[#0E1B33] border border-[#E3ECF9] dark:border-[#1E3764] p-3.5 cursor-pointer">
          <div className="space-y-0.5">
            <span className="block text-xs font-semibold text-[#0F1C2E] dark:text-white">
              Rilevamento WireGuard → Companion Pi-hole
            </span>
            <span className="block text-[11px] text-[#52698A] dark:text-[#A3BBE0]">
              Sonda Pi-hole su {status.piHoleTargetHost} quando WireGuard prende lo slot VPN Android.
            </span>
          </div>
          <input
            type="checkbox"
            checked={companion.wireguardAwareCompanion}
            onChange={(e) => onUpdateCompanion({ wireguardAwareCompanion: e.target.checked })}
            className="mt-0.5 h-4 w-4 accent-[#3B82F6] cursor-pointer shrink-0"
          />
        </label>

        <label className="flex items-start justify-between gap-3 rounded-[16px] bg-[#F7FAFE] dark:bg-[#0E1B33] border border-[#E3ECF9] dark:border-[#1E3764] p-3.5 cursor-pointer">
          <div className="space-y-0.5">
            <span className="block text-xs font-semibold text-[#0F1C2E] dark:text-white">
              Ripristina VPN NextShield alla chiusura WireGuard
            </span>
            <span className="block text-[11px] text-[#52698A] dark:text-[#A3BBE0]">
              Riavvia lo scudo locale in automatico se stacchi WireGuard fuori dal Wi-Fi di casa.
            </span>
          </div>
          <input
            type="checkbox"
            checked={companion.autoResumeAfterWireguard}
            onChange={(e) => onUpdateCompanion({ autoResumeAfterWireguard: e.target.checked })}
            className="mt-0.5 h-4 w-4 accent-[#3B82F6] cursor-pointer shrink-0"
          />
        </label>
      </div>

      {/* Live Pi-hole v6 Queries Feed */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between text-xs text-[#52698A] dark:text-[#A3BBE0]">
          <span className="font-semibold text-[#0F1C2E] dark:text-[#F1F5F9]">
            Query Live Pi-hole v6 (/api/queries)
          </span>
          <span className="font-mono tabular-nums">
            {companion.recentQueries.length} voci · controllo 1-tap
          </span>
        </div>

        <div className="divide-y divide-[#E3ECF9] dark:divide-[#1E3764] rounded-[16px] border border-[#E3ECF9] dark:border-[#1E3764] overflow-hidden">
          {companion.recentQueries.map((entry) => (
            <div
              key={entry.id}
              data-testid={`pihole-query-row-${entry.id}`}
              className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-4 py-2.5 bg-[#F9FBFF] dark:bg-[#0E1B33]/80"
            >
              <div className="min-w-0 space-y-0.5">
                <p className="font-mono text-xs font-medium text-[#0F1C2E] dark:text-white break-all leading-snug">
                  {entry.domain}
                </p>
                <div className="flex items-center gap-2 text-[11px] text-[#52698A] dark:text-[#8CA8D4]">
                  <span className="font-mono tabular-nums">{entry.timestamp}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums">{entry.clientIp}</span>
                  <span aria-hidden="true">·</span>
                  <span
                    className={
                      entry.blocked
                        ? 'font-semibold text-[#BE123C] dark:text-[#FDA4AF]'
                        : 'font-semibold text-[#047857] dark:text-[#6EE7B7]'
                    }
                  >
                    {entry.status}
                  </span>
                </div>
              </div>

              <button
                type="button"
                data-testid={`pihole-query-action-${entry.id}`}
                onClick={() => onQuickDomainDecision(entry.domain, entry.blocked)}
                className="px-3 py-1.5 rounded-lg bg-[#E3ECF9] hover:bg-[#D3E3FA] dark:bg-[#193058] dark:hover:bg-[#234174] text-[#0F1C2E] dark:text-[#E2EEFF] text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer self-start sm:self-center transition-colors"
              >
                {entry.blocked ? 'Consenti su Pi-hole' : 'Blocca su Pi-hole'}
              </button>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};
