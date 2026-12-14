import React, { useMemo } from 'react';
import {
  AlertTriangle,
  Landmark,
  Lock,
  ShieldAlert,
  ShieldCheck,
  Sparkles
} from 'lucide-react';
import { evaluateBankingVault } from '../engine/wave6ShieldsEngine';
import type { AdAwayConfig, BankingVaultAppId } from '../engine/types';

interface BankingVaultCardProps {
  config: AdAwayConfig;
  onToggleMaster: (enabled: boolean) => void;
  onToggleApp: (appId: BankingVaultAppId) => void;
  onIsolateAll: () => void;
  onToggleNrdGuard: () => void;
  onSimulateBlock: () => void;
}

const APP_MONOCRAMS: Record<BankingVaultAppId, string> = {
  intesa: 'ISP',
  revolut: 'R',
  fineco: 'FN',
  paypal: 'PP'
};

export const BankingVaultCard: React.FC<BankingVaultCardProps> = ({
  config,
  onToggleMaster,
  onToggleApp,
  onIsolateAll,
  onToggleNrdGuard,
  onSimulateBlock
}) => {
  const summary = useMemo(() => evaluateBankingVault(config), [config]);

  return (
    <section
      aria-label="Cassaforte App Bancarie Isolamento Zero-Terze-Parti"
      data-testid="banking-vault-section"
      className="rounded-[26px] bg-white dark:bg-[#142646] border border-[#DCE7F7] dark:border-[#1E3764] p-6 space-y-5"
    >
      {/* Header + Controls */}
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
        <div className="flex items-start gap-3.5 min-w-0">
          <div className="w-11 h-11 rounded-[16px] bg-gradient-to-br from-[#3B82F6]/20 to-[#10B981]/20 border border-[#3B82F6]/30 flex items-center justify-center shrink-0">
            <Lock className="w-5 h-5 text-[#2563EB] dark:text-[#34D399]" aria-hidden="true" />
          </div>
          <div className="space-y-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-xs text-[#52698A] dark:text-[#93C5FD]">
              <span className="inline-flex items-center gap-1 font-semibold text-[#047857] dark:text-[#34D399]">
                <Landmark className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Isolamento DNS Zero-Terze-Parti</span>
              </span>
              <span aria-hidden="true">·</span>
              <span>OTP &amp; 3DS protetti</span>
            </div>
            <h2 className="text-base font-semibold text-[#0F1C2E] dark:text-[#F1F5F9]">
              Cassaforte App Bancarie
            </h2>
            <p className="text-xs text-[#52698A] dark:text-[#A3BBE0] max-w-2xl">
              All’apertura delle app finanziarie blocca automaticamente SDK di analytics esterni e
              domini registrati da meno di 30 giorni, lasciando passare solo i server ufficiali SSL.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0 self-start">
          <button
            type="button"
            data-testid="banking-vault-simulate-btn"
            onClick={onSimulateBlock}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-semibold bg-[#EEF4FC] dark:bg-[#1E3764] hover:bg-[#DCE7F7] dark:hover:bg-[#27467C] text-[#0F1C2E] dark:text-[#F1F5F9] cursor-pointer transition-colors"
          >
            <Sparkles className="w-3.5 h-3.5 text-[#3B82F6]" aria-hidden="true" />
            <span>Simula blocco SDK</span>
          </button>

          <button
            type="button"
            role="switch"
            aria-checked={config.bankingVault.enabled}
            aria-label="Attiva Cassaforte App Bancarie"
            data-testid="banking-vault-master-switch"
            onClick={() => onToggleMaster(!config.bankingVault.enabled)}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-full text-xs font-semibold cursor-pointer transition-colors ${
              summary.active
                ? 'bg-[#10B981]/15 text-[#047857] dark:text-[#6EE7B7] hover:bg-[#10B981]/25'
                : 'bg-[#EEF4FC] dark:bg-[#0E1B33] text-[#52698A] dark:text-[#A3BBE0] hover:bg-[#DCE7F7]'
            }`}
          >
            <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{summary.active ? 'Cassaforte Attiva' : 'Cassaforte Spenta'}</span>
          </button>
        </div>
      </div>

      {/* 3 Compact KPI Tiles */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="rounded-[20px] bg-[#EEF4FC] dark:bg-[#0E1B33] p-4">
          <p className="text-xs text-[#52698A] dark:text-[#A3BBE0]">App finanziarie isolate</p>
          <p
            data-testid="banking-vault-isolated-count"
            className="mt-1 text-2xl font-bold font-mono tabular-nums text-[#0F1C2E] dark:text-white"
          >
            {summary.isolatedAppCount}/{summary.totalAppCount}
          </p>
          <p className="mt-0.5 text-[11px] text-[#047857] dark:text-[#6EE7B7]">
            Solo domini ufficiali SSL
          </p>
        </div>

        <div className="rounded-[20px] bg-[#EEF4FC] dark:bg-[#0E1B33] p-4">
          <p className="text-xs text-[#52698A] dark:text-[#A3BBE0]">SDK terze parti bloccati</p>
          <p
            data-testid="banking-vault-blocked-count"
            className="mt-1 text-2xl font-bold font-mono tabular-nums text-[#E11D48] dark:text-[#FB7185]"
          >
            {summary.totalTrackersBlockedToday}
          </p>
          <p className="mt-0.5 text-[11px] text-[#52698A] dark:text-[#A3BBE0]">
            Intercettati oggi in sessione
          </p>
        </div>

        <div className="rounded-[20px] bg-[#EEF4FC] dark:bg-[#0E1B33] p-4">
          <p className="text-xs text-[#52698A] dark:text-[#A3BBE0]">Canali OTP &amp; 3D Secure</p>
          <p className="mt-1 text-2xl font-bold font-mono tabular-nums text-[#2563EB] dark:text-[#93C5FD]">
            {summary.otpSafeDomainCount}
          </p>
          <p className="mt-0.5 text-[11px] text-[#52698A] dark:text-[#A3BBE0]">
            Nexi · Intesa · Revolut · PayPal
          </p>
        </div>
      </div>

      {/* Protected Banking Apps 2x2 Grid (matching Mockup 02) */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-xs font-semibold uppercase tracking-wide text-[#52698A] dark:text-[#93C5FD]">
            App Protette ({summary.isolatedAppCount}/{summary.totalAppCount})
          </h3>
          {!summary.allAppsIsolated && (
            <button
              type="button"
              data-testid="banking-vault-isolate-all-btn"
              onClick={onIsolateAll}
              className="text-xs font-semibold text-[#2563EB] dark:text-[#60A5FA] hover:underline cursor-pointer"
            >
              Isola tutte le app bancarie
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {summary.apps.map((app) => {
            const activeIsolation = summary.active && app.isolated;
            return (
              <div
                key={app.id}
                data-testid={`banking-app-card-${app.id}`}
                className="rounded-[20px] bg-[#F7FAFF] dark:bg-[#0E1B33] border border-[#DCE7F7] dark:border-[#1E3764] p-4 flex flex-col justify-between gap-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="w-9 h-9 rounded-[12px] bg-[#DCEAFE] dark:bg-[#1A315B] text-[#1D4ED8] dark:text-[#C7DDFE] font-mono text-xs font-bold flex items-center justify-center shrink-0">
                      {APP_MONOCRAMS[app.id]}
                    </span>
                    <span
                      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                        activeIsolation
                          ? 'bg-[#10B981]/15 text-[#047857] dark:text-[#34D399]'
                          : 'bg-[#E2E8F0] dark:bg-[#1E3764] text-[#52698A] dark:text-[#93A9C8]'
                      }`}
                    >
                      <span
                        className={`w-1.5 h-1.5 rounded-full ${
                          activeIsolation ? 'bg-[#10B981] dark:bg-[#34D399]' : 'bg-[#64748B]'
                        }`}
                      />
                      <span>{activeIsolation ? 'Isolata' : 'Standard'}</span>
                    </span>
                  </div>

                  <button
                    type="button"
                    role="switch"
                    aria-checked={app.isolated}
                    aria-label={`Isolamento Cassaforte per ${app.appName}`}
                    data-testid={`banking-app-toggle-${app.id}`}
                    onClick={() => onToggleApp(app.id)}
                    className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors cursor-pointer shrink-0 ${
                      app.isolated
                        ? 'bg-[#3B82F6]'
                        : 'bg-[#CBD5E1] dark:bg-[#233B66]'
                    }`}
                  >
                    <span
                      className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                        app.isolated ? 'translate-x-6' : 'translate-x-1'
                      }`}
                    />
                  </button>
                </div>

                <div>
                  <p className="text-sm font-semibold text-[#0F1C2E] dark:text-white">
                    {app.appName}
                  </p>
                  <p className="text-xs text-[#52698A] dark:text-[#A3BBE0] mt-0.5">
                    {app.badgeLabel} ·{' '}
                    <span className="font-mono">{app.blockedTrackersToday}</span> bloccati oggi
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* NRD <30d Guard Row */}
      <div className="rounded-[18px] bg-[#EEF4FC] dark:bg-[#0E1B33] px-4 py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex items-start gap-2.5 min-w-0">
          <ShieldAlert className="w-4 h-4 text-[#2563EB] dark:text-[#60A5FA] shrink-0 mt-0.5" aria-hidden="true" />
          <div className="text-xs">
            <p className="font-semibold text-[#0F1C2E] dark:text-white">
              Blocco automatico domini appena registrati (&lt;30 giorni)
            </p>
            <p className="text-[#52698A] dark:text-[#A3BBE0]">
              Impedisce redirect verso domini clone o skimmer freschi durante bonifici e pagamenti.
            </p>
          </div>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={summary.blockNrdUnder30Days}
          aria-label="Blocca domini appena registrati sotto 30 giorni in Cassaforte Bancaria"
          data-testid="banking-vault-nrd-toggle"
          onClick={onToggleNrdGuard}
          className={`px-3.5 py-1.5 rounded-full text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0 self-start sm:self-center transition-colors ${
            summary.blockNrdUnder30Days
              ? 'bg-[#3B82F6] text-white hover:bg-[#2563EB]'
              : 'bg-white dark:bg-[#142646] text-[#52698A] dark:text-[#A3BBE0]'
          }`}
        >
          {summary.blockNrdUnder30Days ? 'NRD <30g Attivo' : 'NRD <30g Spento'}
        </button>
      </div>

      {/* Coral Alert Strip (matching Mockup 02 bottom alert banner) */}
      {summary.lastBlockedEvent && (
        <div
          data-testid="banking-vault-last-alert"
          className="rounded-[18px] bg-[#FFF1F2] dark:bg-[#FB7185]/15 border border-[#FECDD3] dark:border-[#FB7185]/35 px-4 py-3 flex items-start gap-2.5 text-xs text-[#9F1239] dark:text-[#FECDD3]"
        >
          <AlertTriangle className="w-4 h-4 text-[#E11D48] dark:text-[#FB7185] shrink-0 mt-0.5" aria-hidden="true" />
          <p className="leading-relaxed">
            <span className="font-semibold">Bloccato: </span>
            <span className="font-mono font-semibold">{summary.lastBlockedEvent.domain}</span>{' '}
            durante sessione <span className="font-semibold">{summary.lastBlockedEvent.appName}</span>
          </p>
        </div>
      )}
    </section>
  );
};
