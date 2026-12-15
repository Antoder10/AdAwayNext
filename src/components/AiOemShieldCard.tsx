import React, { useMemo } from 'react';
import { BotOff, CheckCircle2, Cpu, ShieldCheck, Sparkles } from 'lucide-react';
import { evaluateAiOemShield } from '../engine/wave6ShieldsEngine';
import type { AdAwayConfig, AiOemCategoryId } from '../engine/types';

interface AiOemShieldCardProps {
  config: AdAwayConfig;
  onToggleMaster: (enabled: boolean) => void;
  onToggleCategory: (categoryId: AiOemCategoryId) => void;
  onToggleExplicitAiChats: () => void;
  onSimulateBlock: () => void;
}

const SEGMENT_COLORS: Record<AiOemCategoryId, string> = {
  oem_coloros: '#3B82F6',
  ai_scrapers_training: '#FB7185',
  keyboard_voice_cloud: '#60A5FA'
};

export const AiOemShieldCard: React.FC<AiOemShieldCardProps> = ({
  config,
  onToggleMaster,
  onToggleCategory,
  onToggleExplicitAiChats,
  onSimulateBlock
}) => {
  const summary = useMemo(() => evaluateAiOemShield(config), [config]);

  // Compute SVG donut ring segments (circumference for r=44 is ~276.46)
  const radius = 44;
  const circumference = 2 * Math.PI * radius;
  let runningOffset = 0;

  const ringSegments = summary.categoryShares.map((share) => {
    const fraction =
      summary.totalBlocked7d > 0 && share.enabled && summary.active
        ? share.blocked7d / summary.totalBlocked7d
        : 0;
    const strokeLength = Math.max(0, fraction * circumference - (fraction > 0 ? 4 : 0));
    const dashOffset = -runningOffset;
    runningOffset += fraction * circumference;

    return {
      id: share.id,
      color: SEGMENT_COLORS[share.id],
      strokeLength,
      dashOffset
    };
  });

  return (
    <section
      aria-label="Scudo Telemetria AI e OEM ColorOS"
      data-testid="ai-oem-shield-section"
      className="rounded-[26px] bg-white dark:bg-[#142646] border border-[#DCE7F7] dark:border-[#1E3764] p-6 space-y-5"
    >
      {/* Header + Master Controls */}
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
        <div className="flex items-start gap-3.5 min-w-0">
          <div className="w-11 h-11 rounded-[16px] bg-[#3B82F6]/15 border border-[#3B82F6]/30 flex items-center justify-center shrink-0">
            <BotOff className="w-5 h-5 text-[#2563EB] dark:text-[#60A5FA]" aria-hidden="true" />
          </div>
          <div className="space-y-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-xs text-[#52698A] dark:text-[#93C5FD]">
              <span className="inline-flex items-center gap-1 font-semibold text-[#2563EB] dark:text-[#60A5FA]">
                <Cpu className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Anti-Addestramento &amp; ColorOS OEM</span>
              </span>
              <span aria-hidden="true">·</span>
              <span>HeyTap · Meta AI · Tastiera</span>
            </div>
            <h2 className="text-base font-semibold text-[#0F1C2E] dark:text-[#F1F5F9]">
              Scudo Telemetria AI &amp; OEM
            </h2>
            <p className="text-xs text-[#52698A] dark:text-[#A3BBE0] max-w-2xl">
              Ferma gli endpoint silenziosi di telemetria ColorOS/HeyTap, gli SDK di raccolta dati
              per addestramento LLM e i log predittivi di tastiera/voce senza interferire con le tue
              chat AI esplicite.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0 self-start">
          <button
            type="button"
            data-testid="ai-oem-simulate-btn"
            onClick={onSimulateBlock}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-semibold bg-[#EEF4FC] dark:bg-[#1E3764] hover:bg-[#DCE7F7] dark:hover:bg-[#27467C] text-[#0F1C2E] dark:text-[#F1F5F9] cursor-pointer transition-colors"
          >
            <Sparkles className="w-3.5 h-3.5 text-[#FB7185]" aria-hidden="true" />
            <span>Simula ping AI</span>
          </button>

          <button
            type="button"
            role="switch"
            aria-checked={config.aiOemShield.enabled}
            aria-label="Attiva Scudo Telemetria AI e OEM"
            data-testid="ai-oem-master-switch"
            onClick={() => onToggleMaster(!config.aiOemShield.enabled)}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-full text-xs font-semibold cursor-pointer transition-colors ${
              summary.active
                ? 'bg-[#3B82F6] text-white hover:bg-[#2563EB]'
                : 'bg-[#EEF4FC] dark:bg-[#0E1B33] text-[#52698A] dark:text-[#A3BBE0]'
            }`}
          >
            <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{summary.active ? 'Scudo AI Attivo' : 'Scudo AI Spento'}</span>
          </button>
        </div>
      </div>

      {/* Hero Segmented Donut + Stacked Categories (matching Mockup 03) */}
      <div className="grid grid-cols-1 lg:grid-cols-[230px_1fr] gap-4 items-center">
        {/* Donut Card */}
        <div className="rounded-[22px] bg-[#EEF4FC] dark:bg-[#0E1B33] p-5 flex flex-col items-center justify-center text-center gap-3">
          <div className="relative w-32 h-32 flex items-center justify-center">
            <svg viewBox="0 0 112 112" className="w-full h-full -rotate-90" aria-hidden="true">
              <circle
                cx="56"
                cy="56"
                r={radius}
                fill="none"
                stroke="currentColor"
                strokeWidth="12"
                className="text-[#DCE7F7] dark:text-[#1A2F54]"
              />
              {ringSegments.map((seg) =>
                seg.strokeLength > 0 ? (
                  <circle
                    key={seg.id}
                    cx="56"
                    cy="56"
                    r={radius}
                    fill="none"
                    stroke={seg.color}
                    strokeWidth="12"
                    strokeDasharray={`${seg.strokeLength} ${circumference}`}
                    strokeDashoffset={seg.dashOffset}
                    strokeLinecap="butt"
                  />
                ) : null
              )}
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span
                data-testid="ai-oem-total-blocked"
                className="text-2xl font-bold font-mono tabular-nums text-[#0F1C2E] dark:text-white"
              >
                {summary.totalBlocked7d.toLocaleString('it-IT')}
              </span>
              <span className="text-[10.5px] text-[#52698A] dark:text-[#A3BBE0]">
                ultimi 7 giorni
              </span>
            </div>
          </div>

          <div className="space-y-0.5">
            <p className="text-xs font-semibold text-[#0F1C2E] dark:text-white">
              Richieste AI bloccate (7g)
            </p>
            <p
              data-testid="ai-oem-active-categories"
              className="text-[11px] text-[#52698A] dark:text-[#A3BBE0]"
            >
              {summary.activeCategoryCount}/{summary.totalCategoryCount} categorie attive
            </p>
          </div>
        </div>

        {/* 3 Category Rows */}
        <div className="space-y-2.5">
          {summary.categories.map((cat) => {
            const isCategoryLive = summary.active && cat.enabled;
            return (
              <div
                key={cat.id}
                data-testid={`ai-oem-category-${cat.id}`}
                className="rounded-[20px] bg-[#F7FAFF] dark:bg-[#0E1B33] border border-[#DCE7F7] dark:border-[#1E3764] px-4 py-3.5 flex items-center justify-between gap-3"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: SEGMENT_COLORS[cat.id] }}
                      aria-hidden="true"
                    />
                    <h3 className="text-sm font-semibold text-[#0F1C2E] dark:text-white">
                      {cat.label}
                    </h3>
                  </div>
                  <p className="text-xs text-[#52698A] dark:text-[#A3BBE0] break-words leading-snug">
                    {cat.vendors}
                  </p>
                  <p className="font-mono text-[10.5px] text-[#52698A] dark:text-[#8CA8D4] break-all leading-snug">
                    {cat.domains.slice(0, 3).join(' · ')}
                  </p>
                </div>

                <div className="flex flex-col items-end gap-2 shrink-0">
                  <button
                    type="button"
                    role="switch"
                    aria-checked={cat.enabled}
                    aria-label={`Attiva blocco ${cat.label}`}
                    data-testid={`ai-oem-toggle-${cat.id}`}
                    onClick={() => onToggleCategory(cat.id)}
                    className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors cursor-pointer ${
                      cat.enabled ? 'bg-[#3B82F6]' : 'bg-[#CBD5E1] dark:bg-[#233B66]'
                    }`}
                  >
                    <span
                      className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                        cat.enabled ? 'translate-x-6' : 'translate-x-1'
                      }`}
                    />
                  </button>
                  <span
                    className={`font-mono text-[11px] font-semibold px-2.5 py-0.5 rounded-full ${
                      isCategoryLive
                        ? 'bg-[#DCEAFE] dark:bg-[#1E3764] text-[#1E3A8A] dark:text-[#C7DDFE]'
                        : 'bg-[#E2E8F0] dark:bg-[#142646] text-[#64748B] dark:text-[#8CA8D4]'
                    }`}
                  >
                    {cat.blocked7d.toLocaleString('it-IT')} bloccate
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Explicit AI Chats Safe Exception Strip (matching Mockup 03 emerald bottom banner) */}
      <div
        data-testid="ai-oem-explicit-chats-banner"
        className={`rounded-[20px] px-4 py-3.5 border flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 transition-colors ${
          summary.allowExplicitAiChats
            ? 'bg-[#ECFDF5] dark:bg-[#10B981]/15 border-[#A7F3D0] dark:border-[#34D399]/35'
            : 'bg-[#EEF4FC] dark:bg-[#0E1B33] border-[#DCE7F7] dark:border-[#1E3764]'
        }`}
      >
        <div className="flex items-start gap-2.5 min-w-0">
          <CheckCircle2
            className={`w-4 h-4 shrink-0 mt-0.5 ${
              summary.allowExplicitAiChats
                ? 'text-[#059669] dark:text-[#34D399]'
                : 'text-[#64748B] dark:text-[#93A9C8]'
            }`}
            aria-hidden="true"
          />
          <div className="text-xs">
            <p className="font-semibold text-[#065F46] dark:text-[#ECFDF5]">
              Chat AI esplicite (Gemini / ChatGPT / Claude) consentite
            </p>
            <p className="text-[#047857] dark:text-[#A7F3D0]/90">
              {summary.allowExplicitAiChats
                ? `${summary.explicitChatDomainCount} domini chat diretti protetti in eccezione: blocchi solo la telemetria nascosta.`
                : 'Eccezione disattivata: anche gli endpoint chat AI seguono le regole DNS globali.'}
            </p>
          </div>
        </div>

        <button
          type="button"
          role="switch"
          aria-checked={summary.allowExplicitAiChats}
          aria-label="Consenti chat AI esplicite Gemini e ChatGPT"
          data-testid="ai-oem-explicit-chats-toggle"
          onClick={onToggleExplicitAiChats}
          className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors cursor-pointer shrink-0 self-start sm:self-center ${
            summary.allowExplicitAiChats ? 'bg-[#10B981]' : 'bg-[#CBD5E1] dark:bg-[#233B66]'
          }`}
        >
          <span
            className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
              summary.allowExplicitAiChats ? 'translate-x-6' : 'translate-x-1'
            }`}
          />
        </button>
      </div>
    </section>
  );
};
