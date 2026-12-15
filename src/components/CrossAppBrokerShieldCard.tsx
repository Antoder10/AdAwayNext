import React, { useMemo } from 'react';
import { Link2Off, ShieldCheck, Unlink } from 'lucide-react';
import { evaluateCrossAppBrokers } from '../engine/wave4ShieldsEngine';
import type { AdAwayConfig, CrossAppBrokerId } from '../engine/types';

interface CrossAppBrokerShieldCardProps {
  config: AdAwayConfig;
  onToggleBroker: (brokerId: CrossAppBrokerId) => void;
  onSeverAllBrokers: () => void;
}

export const CrossAppBrokerShieldCard: React.FC<CrossAppBrokerShieldCardProps> = ({
  config,
  onToggleBroker,
  onSeverAllBrokers
}) => {
  const summary = useMemo(() => evaluateCrossAppBrokers(config), [config]);

  return (
    <section
      aria-label="Scudo Cross-App e Broker Identità Pubblicitaria"
      data-testid="crossapp-broker-shield-section"
      className="rounded-[26px] bg-white dark:bg-[#142646] border border-[#DCE7F7] dark:border-[#1E3764] p-6 space-y-5"
    >
      {/* Header + 1-Tap Sever CTA */}
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2 text-xs text-[#52698A] dark:text-[#93C5FD]">
            <span className="inline-flex items-center gap-1 font-semibold text-[#2563EB] dark:text-[#60A5FA]">
              <Link2Off className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Anti-Correlazione SDK</span>
            </span>
            <span aria-hidden="true">·</span>
            <span>AppsFlyer · Adjust · Branch · Kochava</span>
          </div>
          <h2 className="text-base font-semibold text-[#0F1C2E] dark:text-[#F1F5F9]">
            Scudo Cross-App &amp; Broker Identità Pubblicitaria
          </h2>
          <p className="text-xs text-[#52698A] dark:text-[#A3BBE0] max-w-2xl">
            Impedisce alle app sul OnePlus 15 di collegare il tuo profilo pubblicitario tramite
            broker di attribuzione condivisi, senza toccare notifiche push o funzioni essenziali.
          </p>
        </div>

        <button
          type="button"
          data-testid="crossapp-sever-all-btn"
          onClick={onSeverAllBrokers}
          disabled={summary.allBrokersSevered}
          className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-semibold transition-colors whitespace-nowrap shrink-0 self-start ${
            summary.allBrokersSevered
              ? 'bg-[#10B981]/15 text-[#047857] dark:text-[#6EE7B7] cursor-default'
              : 'bg-[#3B82F6] hover:bg-[#2563EB] text-white cursor-pointer'
          }`}
        >
          <Unlink className="w-3.5 h-3.5" aria-hidden="true" />
          <span>
            {summary.allBrokersSevered ? 'Tutti i Broker Recisi' : 'Recidi Tutti i Broker'}
          </span>
        </button>
      </div>

      {/* 3 KPI Tiles */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="rounded-[20px] bg-[#EEF4FC] dark:bg-[#0E1B33] p-4">
          <p className="text-xs text-[#52698A] dark:text-[#A3BBE0]">Broker identità isolati</p>
          <p
            data-testid="crossapp-isolated-count"
            className="mt-1 text-2xl font-bold font-mono tabular-nums text-[#0F1C2E] dark:text-white"
          >
            {summary.isolatedBrokerCount}/{summary.totalBrokerCount}
          </p>
          <p className="mt-0.5 text-[11px] text-[#52698A] dark:text-[#A3BBE0]">
            Device Graph bloccato via DNS
          </p>
        </div>

        <div className="rounded-[20px] bg-[#EEF4FC] dark:bg-[#0E1B33] p-4">
          <p className="text-xs text-[#52698A] dark:text-[#A3BBE0]">Collegamenti app recisi</p>
          <p
            data-testid="crossapp-links-severed"
            className="mt-1 text-2xl font-bold font-mono tabular-nums text-[#2563EB] dark:text-[#93C5FD]"
          >
            {summary.totalConnectedAppLinksSevered}
          </p>
          <p className="mt-0.5 text-[11px] text-[#52698A] dark:text-[#A3BBE0]">
            Relazioni cross-app interrotte
          </p>
        </div>

        <div className="rounded-[20px] bg-[#EEF4FC] dark:bg-[#0E1B33] p-4">
          <p className="text-xs text-[#52698A] dark:text-[#A3BBE0]">Ping attribuzione fermati</p>
          <p className="mt-1 text-2xl font-bold font-mono tabular-nums text-[#E11D48] dark:text-[#FB7185]">
            {summary.totalHitsBlockedToday}
          </p>
          <p className="mt-0.5 text-[11px] text-[#52698A] dark:text-[#A3BBE0]">
            Bloccati oggi in background
          </p>
        </div>
      </div>

      {/* Broker List */}
      <div className="divide-y divide-[#DCE7F7] dark:divide-[#1E3764] rounded-[20px] bg-[#F7FAFF] dark:bg-[#0E1B33] overflow-hidden">
        {summary.brokers.map((broker) => (
          <div
            key={broker.id}
            data-testid={`crossapp-broker-row-${broker.id}`}
            className="px-4 py-3.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
          >
            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-semibold text-[#0F1C2E] dark:text-white">
                  {broker.name}
                </span>
                <span
                  className={`text-[11px] font-semibold ${
                    broker.blocked && summary.active
                      ? 'text-[#047857] dark:text-[#6EE7B7]'
                      : 'text-[#E11D48] dark:text-[#FB7185]'
                  }`}
                >
                  {broker.blocked && summary.active ? 'Isolato' : 'Attivo'}
                </span>
                <span className="text-[11px] text-[#52698A] dark:text-[#A3BBE0]">
                  · {broker.connectedApps.length} app collegate · {broker.hitsToday} ping oggi
                </span>
              </div>
              <p className="text-[11px] text-[#52698A] dark:text-[#A3BBE0]">
                App: <span className="text-[#0F1C2E] dark:text-[#DCE8F8]">{broker.connectedApps.join(', ')}</span>
              </p>
              <p className="font-mono text-[10.5px] text-[#52698A] dark:text-[#93A9C8] break-all leading-snug">
                {broker.domains.join(' · ')}
              </p>
            </div>

            <button
              type="button"
              role="switch"
              aria-checked={broker.blocked}
              data-testid={`crossapp-broker-toggle-${broker.id}`}
              onClick={() => onToggleBroker(broker.id)}
              className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 self-start sm:self-center ${
                broker.blocked
                  ? 'bg-[#EEF4FC] dark:bg-[#1E3764] hover:bg-[#DCE7F7] dark:hover:bg-[#27467C] text-[#0F1C2E] dark:text-[#F1F5F9]'
                  : 'bg-[#3B82F6] hover:bg-[#2563EB] text-white'
              }`}
            >
              {broker.blocked ? 'Consenti' : 'Isola Broker'}
            </button>
          </div>
        ))}
      </div>

      <div className="flex items-center gap-2 text-[11px] text-[#047857] dark:text-[#6EE7B7]">
        <ShieldCheck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        <span>
          Firebase FCM e notifiche push di sistema restano completamente separati dai domini dei
          broker pubblicitari.
        </span>
      </div>
    </section>
  );
};
