import React, { useState } from 'react';
import { Check, ShieldCheck, Sparkles, Trash2, Wand2, X } from 'lucide-react';
import { SELF_HEALING_APP_CATALOG } from '../engine/nextLevelShieldEngine';
import type { AdAwayConfig } from '../engine/types';

interface SelfHealingCardProps {
  config: AdAwayConfig;
  onStartSelfHealing: (appId: string) => void;
  onConfirmSelfHealing: () => void;
  onCancelSelfHealing: () => void;
  onRemoveSavedException: (id: string, domain: string) => void;
}

export const SelfHealingCard: React.FC<SelfHealingCardProps> = ({
  config,
  onStartSelfHealing,
  onConfirmSelfHealing,
  onCancelSelfHealing,
  onRemoveSavedException
}) => {
  const [selectedAppId, setSelectedAppId] = useState<string>(SELF_HEALING_APP_CATALOG[0].id);
  const activeSession = config.selfHealing.activeSession;
  const selectedProfile =
    SELF_HEALING_APP_CATALOG.find((p) => p.id === selectedAppId) ?? SELF_HEALING_APP_CATALOG[0];

  return (
    <section
      aria-label="Auto-Guarisci App — Smart Self-Healing DNS"
      className="bg-white dark:bg-[#142646] rounded-[26px] p-5 sm:p-6 space-y-5"
    >
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-[14px] bg-[#E3ECF9] dark:bg-[#1E3764] text-[#2563EB] dark:text-[#60A5FA] flex items-center justify-center shrink-0">
            <Wand2 className="w-5 h-5" aria-hidden="true" />
          </div>
          <div>
            <h2 className="text-base sm:text-lg font-semibold text-[#0F1C2E] dark:text-[#F1F5F9]">
              Auto-Guarisci App · Riparazione Intelligente DNS
            </h2>
            <p className="text-xs text-[#4B6384] dark:text-[#A3BBE0] mt-0.5">
              Sblocca solo il dominio tecnico essenziale per {config.selfHealing.bypassMinutes}m senza
              mai spegnere lo scudo né leggere log DNS.
            </p>
          </div>
        </div>

        <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#DCFCE7] dark:bg-[#0E3335] text-[#047857] dark:text-[#6EE7B7] text-xs font-semibold self-start sm:self-auto whitespace-nowrap">
          <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
          <span>{config.selfHealing.savedExceptions.length} eccezioni salvate</span>
        </span>
      </div>

      {/* App selector chips */}
      <div className="flex flex-wrap gap-2" role="group" aria-label="Scegli l'app da riparare">
        {SELF_HEALING_APP_CATALOG.map((profile) => {
          const isSelected = profile.id === selectedProfile.id;
          return (
            <button
              key={profile.id}
              type="button"
              onClick={() => setSelectedAppId(profile.id)}
              aria-pressed={isSelected}
              className={`px-3.5 py-2 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
                isSelected
                  ? 'bg-[#3B82F6] text-white'
                  : 'bg-[#F0F5FC] dark:bg-[#0E1B33] text-[#4B6384] dark:text-[#A3BBE0] hover:text-[#0F1C2E] dark:hover:text-white'
              }`}
            >
              {profile.appName}
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Left: Active App Repair Action Card */}
        <div className="rounded-[20px] bg-[#F0F5FC] dark:bg-[#0E1B33] p-4 space-y-3.5">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-sm font-semibold text-[#0F1C2E] dark:text-[#F1F5F9]">
                {selectedProfile.appName}
              </p>
              <p className="text-xs text-[#4B6384] dark:text-[#A3BBE0] mt-0.5">
                {selectedProfile.issueSummary}
              </p>
            </div>
            <span className="px-2.5 py-1 rounded-full bg-[#E3ECF9] dark:bg-[#1E3764] text-[11px] font-semibold text-[#2563EB] dark:text-[#C7DDFE] whitespace-nowrap">
              {selectedProfile.dependencyRole}
            </span>
          </div>

          <button
            type="button"
            onClick={() => onStartSelfHealing(selectedProfile.id)}
            className="w-full py-2.5 px-4 rounded-full bg-[#3B82F6] hover:bg-[#2563EB] text-white text-xs sm:text-sm font-semibold transition-colors cursor-pointer flex items-center justify-center gap-2"
          >
            <Wand2 className="w-4 h-4" aria-hidden="true" />
            <span>Ripara App in 1 Tap</span>
          </button>

          <div className="rounded-[14px] bg-white/80 dark:bg-[#142646] px-3.5 py-2.5 space-y-1">
            <p className="text-xs font-semibold text-[#047857] dark:text-[#6EE7B7]">
              Dominio mirato: <span className="font-mono">{selectedProfile.essentialDomain}</span>
            </p>
            <p className="text-[11.5px] text-[#4B6384] dark:text-[#A3BBE0]">
              {selectedProfile.keptBlockedTrackers.length} tracker e annunci di questa app restano
              bloccati al 100%.
            </p>
          </div>
        </div>

        {/* Right: Active Surgical Bypass & Confirmation Card */}
        <div className="rounded-[20px] bg-[#F0F5FC] dark:bg-[#0E1B33] p-4 flex flex-col justify-between gap-3">
          {activeSession ? (
            <>
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#047857] dark:text-[#6EE7B7]">
                    <ShieldCheck className="w-4 h-4" aria-hidden="true" />
                    <span>Bypass chirurgico attivo ({config.selfHealing.bypassMinutes}m)</span>
                  </span>
                  <span className="text-[11px] font-mono text-[#52698A] dark:text-[#93C5FD]">
                    {activeSession.appName}
                  </span>
                </div>
                <p className="text-xs text-[#0F1C2E] dark:text-[#F1F5F9]">
                  Sbloccato solo{' '}
                  <span className="font-mono font-semibold text-[#047857] dark:text-[#6EE7B7]">
                    {activeSession.essentialDomain}
                  </span>
                  . Altri <strong>{activeSession.keptBlockedCount} tracker</strong> restano bloccati.
                </p>
              </div>

              <div className="space-y-2 pt-2 border-t border-[#D6E3F4] dark:border-[#1E3764]">
                <p className="text-xs font-semibold text-[#0F1C2E] dark:text-[#F1F5F9]">
                  Funziona adesso?
                </p>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={onConfirmSelfHealing}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-full bg-[#3B82F6] hover:bg-[#2563EB] text-white text-xs font-semibold cursor-pointer transition-colors"
                  >
                    <Check className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Sì, salva eccezione</span>
                  </button>
                  <button
                    type="button"
                    onClick={onCancelSelfHealing}
                    className="inline-flex items-center justify-center gap-1.5 py-2 px-4 rounded-full bg-white dark:bg-[#142646] text-[#4B6384] dark:text-[#C7DDFE] hover:text-[#0F1C2E] dark:hover:text-white text-xs font-semibold cursor-pointer transition-colors"
                  >
                    <X className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Annulla</span>
                  </button>
                </div>
              </div>
            </>
          ) : (
            <div className="space-y-2.5">
              <p className="text-xs font-semibold text-[#0F1C2E] dark:text-[#F1F5F9]">
                Eccezioni chirurgiche salvate
              </p>
              {config.selfHealing.savedExceptions.length === 0 ? (
                <p className="text-xs text-[#4B6384] dark:text-[#A3BBE0] leading-relaxed">
                  Nessuna riparazione in corso. Se un’app o un pagamento 3DS non carica, premi{' '}
                  <strong>Ripara App in 1 Tap</strong>: lo scudo resta attivo e sblocca solo la
                  dipendenza essenziale.
                </p>
              ) : (
                <ul className="space-y-2">
                  {config.selfHealing.savedExceptions.map((exc) => (
                    <li
                      key={exc.id}
                      className="flex items-center justify-between gap-2 rounded-[14px] bg-white dark:bg-[#142646] px-3 py-2"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-mono font-semibold text-[#0F1C2E] dark:text-[#F1F5F9] break-all leading-snug">
                          {exc.domain}
                        </p>
                        <p className="text-[11px] text-[#52698A] dark:text-[#A3BBE0]">
                          {exc.appName} · {exc.savedAt}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => onRemoveSavedException(exc.id, exc.domain)}
                        aria-label={`Rimuovi eccezione ${exc.domain}`}
                        className="p-1.5 rounded-full text-[#52698A] hover:text-[#FB7185] cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>
      </div>
    </section>
  );
};
