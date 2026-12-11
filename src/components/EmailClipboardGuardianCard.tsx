import React, { useState } from 'react';
import {
  CheckCircle2,
  ChevronDown,
  ClipboardCheck,
  Copy,
  MailCheck,
  ShieldAlert,
  Sparkles
} from 'lucide-react';
import {
  CLIPBOARD_TEST_PRESETS,
  EMAIL_SPY_PIXEL_PROVIDERS
} from '../engine/nextLevelShieldEngine';
import type { AdAwayConfig, EmailClipboardGuardianSettings } from '../engine/types';

interface EmailClipboardGuardianCardProps {
  config: AdAwayConfig;
  onUpdateGuardian: (patch: Partial<EmailClipboardGuardianSettings>) => void;
  onAnalyzeClipboardUrl: (rawUrl: string) => void;
  onSimulateEmailPixelBlock: () => void;
  onNotify: (msg: string) => void;
}

export const EmailClipboardGuardianCard: React.FC<EmailClipboardGuardianCardProps> = ({
  config,
  onUpdateGuardian,
  onAnalyzeClipboardUrl,
  onSimulateEmailPixelBlock,
  onNotify
}) => {
  const guardian = config.emailClipboardGuardian;
  const [urlInput, setUrlInput] = useState(
    guardian.lastAnalyzedLink?.rawUrl ?? CLIPBOARD_TEST_PRESETS[0].url
  );
  const [showProviders, setShowProviders] = useState(false);

  const handleAnalyzeSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!urlInput.trim()) return;
    onAnalyzeClipboardUrl(urlInput.trim());
  };

  const handleCopyClean = async () => {
    const clean = guardian.lastAnalyzedLink?.cleanedUrl;
    if (!clean) return;
    try {
      await navigator.clipboard.writeText(clean);
      onNotify('Link pulito copiato negli appunti.');
    } catch {
      onNotify('Link pulito pronto per essere condiviso.');
    }
  };

  const last = guardian.lastAnalyzedLink;

  return (
    <section
      aria-label="Scudo Pixel Email e Appunti — Zero-Tracking Guardian"
      className="bg-white dark:bg-[#142646] rounded-[26px] p-5 sm:p-6 space-y-5"
    >
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-[14px] bg-[#E3ECF9] dark:bg-[#1E3764] text-[#2563EB] dark:text-[#60A5FA] flex items-center justify-center shrink-0">
            <MailCheck className="w-5 h-5" aria-hidden="true" />
          </div>
          <div>
            <h2 className="text-base sm:text-lg font-semibold text-[#0F1C2E] dark:text-[#F1F5F9]">
              Scudo Pixel Email &amp; Appunti · Zero-Tracking Guardian
            </h2>
            <p className="text-xs text-[#4B6384] dark:text-[#A3BBE0] mt-0.5">
              Blocca i pixel spia 1×1 nelle email (Mailtrack, HubSpot, SendGrid) e pulisce + verifica
              contro il phishing ogni link copiato.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onSimulateEmailPixelBlock}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[#E3ECF9] dark:bg-[#1E3764] hover:bg-[#D5E4FA] dark:hover:bg-[#27467C] text-xs font-semibold text-[#1E3A8A] dark:text-[#C7DDFE] cursor-pointer transition-colors self-start sm:self-auto whitespace-nowrap"
        >
          <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Simula Pixel Email</span>
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Left: Stats + Toggles + Spy Pixel Directory */}
        <div className="space-y-3.5">
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-[20px] bg-[#F0F5FC] dark:bg-[#0E1B33] p-4">
              <p className="text-2xl font-bold text-[#0F1C2E] dark:text-[#F1F5F9] tabular-nums">
                {guardian.blockedPixelsCount}
              </p>
              <p className="text-xs font-semibold text-[#2563EB] dark:text-[#93C5FD] mt-0.5">
                Pixel Spia 1×1
              </p>
              <p className="text-[11px] text-[#52698A] dark:text-[#A3BBE0]">
                Bloccati nelle email
              </p>
            </div>
            <div className="rounded-[20px] bg-[#F0F5FC] dark:bg-[#0E1B33] p-4">
              <p className="text-2xl font-bold text-[#0F1C2E] dark:text-[#F1F5F9] tabular-nums">
                {guardian.cleanedLinksCount}
              </p>
              <p className="text-xs font-semibold text-[#047857] dark:text-[#6EE7B7] mt-0.5">
                Link Puliti
              </p>
              <p className="text-[11px] text-[#52698A] dark:text-[#A3BBE0]">
                utm &amp; fbclid rimossi
              </p>
            </div>
          </div>

          <div className="rounded-[20px] bg-[#F0F5FC] dark:bg-[#0E1B33] p-4 space-y-3">
            <label className="flex items-center justify-between gap-3 cursor-pointer">
              <div>
                <p className="text-xs font-semibold text-[#0F1C2E] dark:text-[#F1F5F9]">
                  Blocca tracker apertura email (1×1)
                </p>
                <p className="text-[11px] text-[#52698A] dark:text-[#A3BBE0]">
                  Mailtrack, HubSpot, SendGrid, Mailchimp, Brevo, Klaviyo
                </p>
              </div>
              <input
                type="checkbox"
                role="switch"
                aria-label="Blocca tracker apertura email"
                checked={guardian.blockEmailPixels}
                onChange={(e) => onUpdateGuardian({ blockEmailPixels: e.target.checked })}
                className="w-4 h-4 accent-[#3B82F6] cursor-pointer"
              />
            </label>

            <label className="flex items-center justify-between gap-3 cursor-pointer pt-2.5 border-t border-[#D6E3F4] dark:border-[#1E3764]">
              <div>
                <p className="text-xs font-semibold text-[#0F1C2E] dark:text-[#F1F5F9]">
                  Pulizia + verifica phishing su link copiati
                </p>
                <p className="text-[11px] text-[#52698A] dark:text-[#A3BBE0]">
                  Rimuove parametri traccianti e controlla lo Scudo Anti-Phishing NRD
                </p>
              </div>
              <input
                type="checkbox"
                role="switch"
                aria-label="Pulizia e verifica phishing su link copiati"
                checked={guardian.autoCleanClipboard && guardian.checkClipboardPhishing}
                onChange={(e) =>
                  onUpdateGuardian({
                    autoCleanClipboard: e.target.checked,
                    checkClipboardPhishing: e.target.checked
                  })
                }
                className="w-4 h-4 accent-[#3B82F6] cursor-pointer"
              />
            </label>
          </div>

          <button
            type="button"
            onClick={() => setShowProviders((prev) => !prev)}
            aria-expanded={showProviders}
            className="w-full flex items-center justify-between px-4 py-2.5 rounded-[16px] bg-[#F0F5FC] dark:bg-[#0E1B33] text-xs font-semibold text-[#0F1C2E] dark:text-[#C7DDFE] cursor-pointer"
          >
            <span>Provider Pixel Email bloccati ({EMAIL_SPY_PIXEL_PROVIDERS.length})</span>
            <ChevronDown
              className={`w-4 h-4 transition-transform ${showProviders ? 'rotate-180' : ''}`}
              aria-hidden="true"
            />
          </button>

          {showProviders && (
            <div className="rounded-[18px] bg-[#F0F5FC] dark:bg-[#0E1B33] p-3 space-y-2 max-h-48 overflow-y-auto">
              {EMAIL_SPY_PIXEL_PROVIDERS.map((p) => (
                <div
                  key={p.id}
                  className="rounded-[12px] bg-white dark:bg-[#142646] px-3 py-2 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-[#0F1C2E] dark:text-[#F1F5F9]">
                      {p.provider}
                    </span>
                    <span className="font-mono text-[10.5px] text-[#2563EB] dark:text-[#93C5FD]">
                      {p.domains[0]}
                    </span>
                  </div>
                  <p className="text-[11px] text-[#52698A] dark:text-[#A3BBE0] mt-0.5">{p.impact}</p>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Right: Clipboard Link Cleaner + Phishing Verifier */}
        <div className="rounded-[20px] bg-[#F0F5FC] dark:bg-[#0E1B33] p-4 space-y-3.5">
          <div>
            <h3 className="text-xs font-semibold text-[#0F1C2E] dark:text-[#F1F5F9]">
              Analizza &amp; Pulisci Link dagli Appunti
            </h3>
            <p className="text-[11px] text-[#52698A] dark:text-[#A3BBE0]">
              Incolla qualsiasi link da WhatsApp, Mail o Instagram per rimuovere tracker e verificare
              truffe.
            </p>
          </div>

          <form onSubmit={handleAnalyzeSubmit} className="flex gap-2">
            <input
              type="text"
              value={urlInput}
              onChange={(e) => setUrlInput(e.target.value)}
              placeholder="Incolla URL da pulire e verificare..."
              aria-label="Incolla URL da pulire e verificare"
              className="flex-1 min-w-0 px-3.5 py-2 rounded-full bg-white dark:bg-[#142646] border border-[#D6E3F4] dark:border-[#22375C] text-xs text-[#0F1C2E] dark:text-[#F1F5F9] focus:outline-none focus:ring-2 focus:ring-[#3B82F6]"
            />
            <button
              type="submit"
              className="px-4 py-2 rounded-full bg-[#3B82F6] hover:bg-[#2563EB] text-white text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors"
            >
              Pulisci
            </button>
          </form>

          <div className="flex flex-wrap gap-1.5">
            {CLIPBOARD_TEST_PRESETS.map((preset) => (
              <button
                key={preset.label}
                type="button"
                onClick={() => {
                  setUrlInput(preset.url);
                  onAnalyzeClipboardUrl(preset.url);
                }}
                className="px-2.5 py-1 rounded-full bg-white dark:bg-[#142646] hover:bg-[#E3ECF9] dark:hover:bg-[#1E3764] text-[11px] font-medium text-[#4B6384] dark:text-[#C7DDFE] cursor-pointer transition-colors"
              >
                {preset.label}
              </button>
            ))}
          </div>

          {last && (
            <div
              className={`rounded-[18px] p-3.5 border space-y-2.5 ${
                last.phishingVerdict === 'blocked'
                  ? 'bg-[#FFF1F2] dark:bg-[#3A1B2E]/70 border-[#FB7185]'
                  : 'bg-white dark:bg-[#142646] border-[#D6E3F4] dark:border-[#22375C]'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-semibold uppercase tracking-wide text-[#FB7185]">
                  Ultimo Link Analizzato · {last.analyzedAt}
                </span>
                <span
                  className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                    last.phishingVerdict === 'blocked'
                      ? 'bg-[#FFE4E6] dark:bg-[#521A34] text-[#BE123C] dark:text-[#FDA4AF]'
                      : 'bg-[#DCFCE7] dark:bg-[#0E3335] text-[#047857] dark:text-[#6EE7B7]'
                  }`}
                >
                  {last.phishingVerdict === 'blocked' ? (
                    <ShieldAlert className="w-3 h-3" aria-hidden="true" />
                  ) : (
                    <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
                  )}
                  <span>
                    {last.phishingVerdict === 'blocked'
                      ? 'Bloccato · Phishing'
                      : 'Sicuro · Nessun Phishing'}
                  </span>
                </span>
              </div>

              <p className="text-xs font-mono text-[#0F1C2E] dark:text-[#F1F5F9] break-all">
                {last.cleanedUrl}
              </p>

              {last.removedParams.length > 0 ? (
                <div className="flex flex-wrap gap-1.5">
                  {last.removedParams.map((param) => (
                    <span
                      key={param}
                      className="px-2 py-0.5 rounded-full bg-[#FFE4E6] dark:bg-[#3A1B2E] text-[11px] font-mono line-through text-[#BE123C] dark:text-[#FDA4AF]"
                    >
                      {param}
                    </span>
                  ))}
                </div>
              ) : (
                <p className="text-[11px] text-[#52698A] dark:text-[#A3BBE0]">
                  Nessun parametro tracciante trovato in questo link.
                </p>
              )}

              <div className="flex items-center justify-between gap-2 pt-1">
                <span className="text-[11px] text-[#4B6384] dark:text-[#A3BBE0]">
                  {last.phishingReason}
                </span>
                {last.phishingVerdict !== 'blocked' && (
                  <button
                    type="button"
                    onClick={handleCopyClean}
                    className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-[#E3ECF9] dark:bg-[#1E3764] text-[11px] font-semibold text-[#1E3A8A] dark:text-[#C7DDFE] cursor-pointer shrink-0"
                  >
                    <Copy className="w-3 h-3" aria-hidden="true" />
                    <span>Copia</span>
                  </button>
                )}
              </div>
            </div>
          )}

          <div className="flex items-center gap-2 text-[11px] text-[#52698A] dark:text-[#A3BBE0]">
            <ClipboardCheck className="w-3.5 h-3.5 text-[#3B82F6] shrink-0" aria-hidden="true" />
            <span>Attivo anche nello Share Sheet Android 16 «Pulisci Link» su OnePlus 15.</span>
          </div>
        </div>
      </div>
    </section>
  );
};
