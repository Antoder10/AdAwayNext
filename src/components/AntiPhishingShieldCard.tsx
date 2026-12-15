import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Bell,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Plus,
  Search,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Trash2,
  X
} from 'lucide-react';
import {
  ANTI_PHISHING_TEST_PRESETS,
  ANTI_PHISHING_THREAT_FEEDS,
  defangDomain,
  extractDomainFromRawInput,
  getAntiPhishingProtectedFeedDomainsCount,
  inspectPhishingInput,
  PROTECTED_BRAND_CATALOG
} from '../engine/antiPhishingEngine';
import type {
  AntiPhishingInspectionResult,
  AntiPhishingSettings,
  AntiPhishingThreatEvent,
  NrdWindowDays
} from '../engine/types';

interface AntiPhishingShieldCardProps {
  settings: AntiPhishingSettings;
  onUpdateSettings: (patch: Partial<AntiPhishingSettings>) => void;
  onSimulateThreat: () => void;
  onTrustDomain: (domain: string) => void;
  onRemoveTrustedDomain: (domain: string) => void;
  onAddCustomBrand: (domain: string) => void;
  onRemoveCustomBrand: (domain: string) => void;
  onRecordInspectedThreat: (result: AntiPhishingInspectionResult) => void;
  onDismissThreat: (threatId: string) => void;
}

const NRD_WINDOW_OPTIONS: NrdWindowDays[] = [7, 14, 30];

export const AntiPhishingShieldCard: React.FC<AntiPhishingShieldCardProps> = ({
  settings,
  onUpdateSettings,
  onSimulateThreat,
  onTrustDomain,
  onRemoveTrustedDomain,
  onAddCustomBrand,
  onRemoveCustomBrand,
  onRecordInspectedThreat,
  onDismissThreat
}) => {
  const [inspectInput, setInspectInput] = useState<string>(
    ANTI_PHISHING_TEST_PRESETS[0].input
  );
  const [inspection, setInspection] = useState<AntiPhishingInspectionResult | null>(() =>
    inspectPhishingInput(ANTI_PHISHING_TEST_PRESETS[0].input, settings)
  );
  const [customBrandInput, setCustomBrandInput] = useState('');
  const [brandError, setBrandError] = useState<string | null>(null);
  const [showAllThreats, setShowAllThreats] = useState(false);
  const [showFeedsPanel, setShowFeedsPanel] = useState(false);

  const feedDomainsCount = useMemo(
    () => getAntiPhishingProtectedFeedDomainsCount(settings),
    [settings]
  );

  const latestThreat: AntiPhishingThreatEvent | null = settings.recentThreats[0] ?? null;
  const totalProtectedBrands =
    PROTECTED_BRAND_CATALOG.length + settings.customProtectedBrands.length;

  const runInspection = (raw: string) => {
    setInspectInput(raw);
    const result = inspectPhishingInput(raw, settings);
    setInspection(result);
  };

  const handleInspectSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const result = inspectPhishingInput(inspectInput, settings);
    setInspection(result);
    if (result.verdict === 'blocked') {
      onRecordInspectedThreat(result);
    }
  };

  const handleAddBrand = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = extractDomainFromRawInput(customBrandInput);
    if (!clean || !clean.includes('.')) {
      setBrandError('Inserisci un dominio valido (es. bancasella.it).');
      return;
    }
    setBrandError(null);
    onAddCustomBrand(clean);
    setCustomBrandInput('');
  };

  const handleToggleFeed = (feedId: string) => {
    const exists = settings.enabledFeedIds.includes(feedId);
    const next = exists
      ? settings.enabledFeedIds.filter((id) => id !== feedId)
      : [...settings.enabledFeedIds, feedId];
    onUpdateSettings({ enabledFeedIds: next });
  };

  const categoryLabel = (cat: AntiPhishingInspectionResult['category']): string => {
    switch (cat) {
      case 'nrd':
        return `NRD (< ${settings.nrdWindowDays}g)`;
      case 'typosquatting':
        return 'Typosquatting';
      case 'homograph':
        return 'Omografo / IDN';
      case 'phishing_lure':
        return 'Esca Phishing';
      case 'shortener':
        return 'Shortener SMS';
      default:
        return 'Sicuro';
    }
  };

  return (
    <section
      aria-label="Scudo Anti-Phishing, Typosquatting e Domini Nuovi NRD"
      data-testid="anti-phishing-shield-section"
      className="rounded-[26px] bg-white dark:bg-[#142646] p-6 space-y-5"
    >
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span
            className={`w-10 h-10 rounded-full inline-flex items-center justify-center shrink-0 ${
              settings.enabled
                ? 'bg-[#E3ECF9] dark:bg-[#1E3764] text-[#2563EB] dark:text-[#60A5FA]'
                : 'bg-[#F1F5F9] dark:bg-[#0E1B33] text-[#64748B]'
            }`}
          >
            {settings.enabled ? (
              <ShieldCheck className="w-5 h-5" aria-hidden="true" />
            ) : (
              <ShieldAlert className="w-5 h-5" aria-hidden="true" />
            )}
          </span>
          <div>
            <h2 className="text-base font-semibold text-[#0F1C2E] dark:text-[#F1F5F9]">
              Scudo Anti-Phishing, Typosquatting &amp; Domini Nuovi (NRD {settings.nrdWindowDays}g)
            </h2>
            <p className="text-xs text-[#52698A] dark:text-[#A3BBE0]">
              Difesa proattiva contro truffe SMS/WhatsApp, finte banche, corrieri e domini appena registrati ·{' '}
              {totalProtectedBrands} marchi protetti
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            data-testid="simulate-phishing-btn"
            onClick={onSimulateThreat}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[#E3ECF9] dark:bg-[#1E3764] hover:bg-[#D5E4FA] dark:hover:bg-[#27467C] text-[#0F1C2E] dark:text-[#F1F5F9] text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors"
          >
            <Sparkles className="w-3.5 h-3.5 text-[#3B82F6]" aria-hidden="true" />
            <span>Simula Phishing</span>
          </button>

          <button
            type="button"
            role="switch"
            aria-checked={settings.enabled}
            aria-label="Attiva o disattiva Scudo Anti-Phishing e NRD"
            data-testid="anti-phishing-master-toggle"
            onClick={() => onUpdateSettings({ enabled: !settings.enabled })}
            className={`relative inline-flex h-7 w-12 items-center rounded-full transition-colors cursor-pointer shrink-0 ${
              settings.enabled ? 'bg-[#3B82F6]' : 'bg-[#CBD5E1] dark:bg-[#2A4370]'
            }`}
          >
            <span
              className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform ${
                settings.enabled ? 'translate-x-6' : 'translate-x-1'
              }`}
            />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        {/* LEFT COLUMN: Hero Status + Latest Blocked Threat + Threat Log & Feeds */}
        <div className="xl:col-span-6 space-y-4">
          {/* Hero Status & Metric Tiles */}
          <div className="rounded-[20px] bg-[#EEF4FC] dark:bg-[#0E1B33] p-4 space-y-3.5">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div
                  className={`w-10 h-10 rounded-[14px] flex items-center justify-center shrink-0 ${
                    settings.enabled
                      ? 'bg-[#3B82F6]/15 text-[#2563EB] dark:text-[#60A5FA]'
                      : 'bg-[#CBD5E1]/30 text-[#64748B]'
                  }`}
                >
                  <ShieldCheck className="w-5 h-5" aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-[#0F1C2E] dark:text-white">
                    {settings.enabled
                      ? `Difesa Proattiva Attiva · ${settings.recentThreats.length} minacce bloccate (7g)`
                      : 'Difesa Anti-Phishing in Pausa'}
                  </p>
                  <p className="text-[11px] text-[#52698A] dark:text-[#8CA8D4]">
                    {feedDomainsCount.toLocaleString('it-IT')} indicatori HTTPS + motore euristico locale
                  </p>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div className="rounded-[14px] bg-white dark:bg-[#142646] px-3.5 py-2.5">
                <p className="text-[11px] text-[#52698A] dark:text-[#93B0DC]">
                  Domini &lt; {settings.nrdWindowDays} giorni
                </p>
                <p
                  className={`text-sm font-semibold mt-0.5 ${
                    settings.enabled && settings.blockNrd
                      ? 'text-[#047857] dark:text-[#6EE7B7]'
                      : 'text-[#64748B]'
                  }`}
                >
                  {settings.enabled && settings.blockNrd ? 'Bloccati' : 'Disattivo'}
                </p>
              </div>
              <div className="rounded-[14px] bg-white dark:bg-[#142646] px-3.5 py-2.5">
                <p className="text-[11px] text-[#52698A] dark:text-[#93B0DC]">
                  Typosquatting &amp; IDN
                </p>
                <p
                  className={`text-sm font-semibold mt-0.5 ${
                    settings.enabled && settings.blockTyposquatting
                      ? 'text-[#2563EB] dark:text-[#93C5FD]'
                      : 'text-[#64748B]'
                  }`}
                >
                  {settings.enabled && settings.blockTyposquatting ? 'Attivo' : 'Disattivo'}
                </p>
              </div>
            </div>
          </div>

          {/* Latest Blocked Attempt (Coral-Accented Card matching Mockup 04) */}
          {latestThreat ? (
            <div
              data-testid="latest-phishing-threat-card"
              className="rounded-[20px] bg-[#FFF1F2] dark:bg-[#1F1627] border border-[#FDA4AF]/70 dark:border-[#FB7185]/60 p-4 space-y-2.5"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-[#BE123C] dark:text-[#FB7185]">
                    Ultimo Tentativo Bloccato
                  </p>
                  <p className="font-mono text-sm font-semibold text-[#0F1C2E] dark:text-white break-all mt-0.5">
                    {defangDomain(latestThreat.domain)}
                  </p>
                </div>
                <span className="font-mono text-xs font-semibold text-[#BE123C] dark:text-[#FDA4AF] shrink-0">
                  Rischio {latestThreat.riskScore}/100
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2 text-[11px]">
                {latestThreat.domainAgeLabel && (
                  <span className="px-2.5 py-0.5 rounded-full bg-[#FFE4E6] dark:bg-[#3A1E2E] text-[#9F1239] dark:text-[#FDA4AF] font-medium">
                    {latestThreat.domainAgeLabel}
                  </span>
                )}
                {latestThreat.impersonatedBrand && (
                  <span className="px-2.5 py-0.5 rounded-full bg-[#FFE4E6] dark:bg-[#3A1E2E] text-[#9F1239] dark:text-[#FDA4AF] font-medium">
                    Imita {latestThreat.impersonatedBrand}
                  </span>
                )}
                <span className="text-[#64748B] dark:text-[#93A9C8]">
                  {latestThreat.sourceChannel}
                </span>
              </div>

              <p className="text-xs text-[#4B6384] dark:text-[#C7DDFE] leading-relaxed">
                {latestThreat.reason}
              </p>

              <div className="flex items-center justify-between gap-2 pt-1 border-t border-[#FECDD3] dark:border-[#FB7185]/20 text-[11px]">
                <span className="text-[#64748B] dark:text-[#A3BBE0]">
                  {latestThreat.timestampLabel} · Bloccato prima del caricamento
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onTrustDomain(latestThreat.domain)}
                    className="font-semibold text-[#2563EB] dark:text-[#93C5FD] hover:underline cursor-pointer"
                  >
                    Segna sicuro
                  </button>
                  <button
                    type="button"
                    onClick={() => onDismissThreat(latestThreat.id)}
                    aria-label={`Rimuovi evento ${latestThreat.domain}`}
                    className="text-[#64748B] hover:text-[#BE123C] dark:text-[#8CA8D4] dark:hover:text-[#FDA4AF] cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <div className="rounded-[20px] bg-[#EEF4FC] dark:bg-[#0E1B33] p-4 text-xs text-[#52698A] dark:text-[#A3BBE0]">
              Nessun tentativo di phishing recente in cronologia. Usa{' '}
              <strong>Simula Phishing</strong> o l’analizzatore qui a destra per testare lo scudo.
            </div>
          )}

          {/* Expandable Recent Blocked Threats History */}
          {settings.recentThreats.length > 1 && (
            <div className="rounded-[20px] bg-[#EEF4FC] dark:bg-[#0E1B33] p-3.5 space-y-2.5">
              <button
                type="button"
                onClick={() => setShowAllThreats((v) => !v)}
                className="w-full flex items-center justify-between text-xs font-semibold text-[#0F1C2E] dark:text-[#F1F5F9] cursor-pointer"
              >
                <span>Cronologia minacce bloccate ({settings.recentThreats.length})</span>
                {showAllThreats ? (
                  <ChevronUp className="w-4 h-4 text-[#52698A]" aria-hidden="true" />
                ) : (
                  <ChevronDown className="w-4 h-4 text-[#52698A]" aria-hidden="true" />
                )}
              </button>

              {showAllThreats && (
                <div className="space-y-2 pt-1">
                  {settings.recentThreats.slice(1).map((item) => (
                    <div
                      key={item.id}
                      className="rounded-[14px] bg-white dark:bg-[#142646] px-3 py-2.5 flex items-start justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <p className="font-mono text-xs font-medium text-[#0F1C2E] dark:text-white break-all leading-snug">
                          {defangDomain(item.domain)}
                        </p>
                        <p className="text-[11px] text-[#52698A] dark:text-[#93B0DC]">
                          {item.timestampLabel} ·{' '}
                          {item.impersonatedBrand
                            ? `Imita ${item.impersonatedBrand}`
                            : categoryLabel(item.category)}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => onTrustDomain(item.domain)}
                        className="text-[11px] font-semibold text-[#2563EB] dark:text-[#93C5FD] hover:underline shrink-0 cursor-pointer"
                      >
                        Consenti
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Collapsible HTTPS Threat Intelligence Feeds */}
          <div className="rounded-[20px] bg-[#EEF4FC] dark:bg-[#0E1B33] p-3.5 space-y-2.5">
            <button
              type="button"
              onClick={() => setShowFeedsPanel((v) => !v)}
              className="w-full flex items-center justify-between text-xs font-semibold text-[#0F1C2E] dark:text-[#F1F5F9] cursor-pointer"
            >
              <span>
                Feed Threat Intelligence HTTPS ({settings.enabledFeedIds.length}/
                {ANTI_PHISHING_THREAT_FEEDS.length} attivi)
              </span>
              {showFeedsPanel ? (
                <ChevronUp className="w-4 h-4 text-[#52698A]" aria-hidden="true" />
              ) : (
                <ChevronDown className="w-4 h-4 text-[#52698A]" aria-hidden="true" />
              )}
            </button>

            {showFeedsPanel && (
              <div className="space-y-2 pt-1">
                {ANTI_PHISHING_THREAT_FEEDS.map((feed) => {
                  const active = settings.enabledFeedIds.includes(feed.id);
                  return (
                    <div
                      key={feed.id}
                      className="rounded-[14px] bg-white dark:bg-[#142646] px-3 py-2.5 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-[#0F1C2E] dark:text-white break-words leading-snug">
                          {feed.name}
                        </p>
                        <p className="text-[11px] text-[#52698A] dark:text-[#93B0DC]">
                          {feed.entryCount.toLocaleString('it-IT')} domini · {feed.description}
                        </p>
                      </div>
                      <button
                        type="button"
                        role="switch"
                        aria-checked={active}
                        aria-label={`Attiva o disattiva feed ${feed.name}`}
                        onClick={() => handleToggleFeed(feed.id)}
                        className={`relative inline-flex h-6 w-10 items-center rounded-full transition-colors cursor-pointer shrink-0 ${
                          active ? 'bg-[#3B82F6]' : 'bg-[#CBD5E1] dark:bg-[#2A4370]'
                        }`}
                      >
                        <span
                          className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${
                            active ? 'translate-x-5' : 'translate-x-1'
                          }`}
                        />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* RIGHT COLUMN: Live SMS/Link Analyzer + Granular Toggles + Custom Protected Brands */}
        <div className="xl:col-span-6 space-y-4">
          {/* Interactive Live SMS / URL / Domain Phishing Analyzer */}
          <div className="rounded-[20px] bg-[#EEF4FC] dark:bg-[#0E1B33] p-4 space-y-3">
            <div>
              <h3 className="text-xs font-semibold text-[#0F1C2E] dark:text-white">
                Analizzatore Live Link &amp; SMS Anti-Phishing
              </h3>
              <p className="text-[11px] text-[#52698A] dark:text-[#93B0DC] mt-0.5">
                Incolla un dominio o un intero SMS/WhatsApp sospetto per verificarlo prima di aprirlo.
              </p>
            </div>

            <form onSubmit={handleInspectSubmit} className="flex flex-col sm:flex-row gap-2">
              <div className="relative flex-1">
                <Search
                  className="w-3.5 h-3.5 text-[#52698A] dark:text-[#8CA8D4] absolute left-3 top-1/2 -translate-y-1/2"
                  aria-hidden="true"
                />
                <input
                  type="text"
                  data-testid="phishing-analyzer-input"
                  value={inspectInput}
                  onChange={(e) => setInspectInput(e.target.value)}
                  placeholder="es. poste-consegna-pacco.xyz oppure incolla SMS..."
                  className="w-full pl-8 pr-3 py-2 rounded-full bg-white dark:bg-[#142646] text-xs text-[#0F1C2E] dark:text-white placeholder-[#7C93B2] border border-[#D4E1F4] dark:border-[#22375C] focus:outline-none focus:ring-2 focus:ring-[#3B82F6]"
                />
              </div>
              <button
                type="submit"
                data-testid="phishing-analyzer-submit"
                className="px-4 py-2 rounded-full bg-[#3B82F6] hover:bg-[#2563EB] text-white text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors shrink-0"
              >
                Analizza Link
              </button>
            </form>

            {/* One-tap Test Presets */}
            <div className="flex flex-wrap gap-1.5">
              {ANTI_PHISHING_TEST_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  data-testid={`phishing-preset-${preset.id}`}
                  onClick={() => runInspection(preset.input)}
                  className="px-2.5 py-1 rounded-full bg-white dark:bg-[#142646] hover:bg-[#DCE8F8] dark:hover:bg-[#1E3764] text-[11px] font-medium text-[#334E73] dark:text-[#C7DDFE] cursor-pointer transition-colors"
                >
                  {preset.label}
                </button>
              ))}
            </div>

            {/* Live Verdict Card */}
            {inspection && inspection.domain && (
              <div
                data-testid="phishing-analyzer-result"
                className={`rounded-[16px] p-3.5 space-y-2 border ${
                  inspection.verdict === 'blocked'
                    ? 'bg-[#FFF1F2] dark:bg-[#1F1627] border-[#FDA4AF]/70 dark:border-[#FB7185]/60'
                    : inspection.verdict === 'warning'
                      ? 'bg-[#FFFBEB] dark:bg-[#2B2312] border-[#FCD34D]/70 dark:border-[#F59E0B]/50'
                      : 'bg-white dark:bg-[#142646] border-[#A7F3D0] dark:border-[#10B981]/40'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    {inspection.verdict === 'blocked' ? (
                      <ShieldAlert className="w-4 h-4 text-[#E11D48] dark:text-[#FB7185] shrink-0" />
                    ) : inspection.verdict === 'warning' ? (
                      <AlertTriangle className="w-4 h-4 text-[#D97706] dark:text-[#FBBF24] shrink-0" />
                    ) : (
                      <CheckCircle2 className="w-4 h-4 text-[#059669] dark:text-[#34D399] shrink-0" />
                    )}
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-[#0F1C2E] dark:text-white">
                        {inspection.verdict === 'blocked'
                          ? `BLOCCATO · ${categoryLabel(inspection.category)}`
                          : inspection.verdict === 'warning'
                            ? 'ATTENZIONE · Link Abbreviato'
                            : 'SICURO · Nessuna minaccia'}
                      </p>
                      <p className="font-mono text-[11px] text-[#52698A] dark:text-[#93B0DC] break-all leading-snug">
                        {inspection.verdict === 'blocked'
                          ? inspection.defangedDomain
                          : inspection.domain}
                      </p>
                    </div>
                  </div>
                  <span className="font-mono text-xs font-semibold text-[#0F1C2E] dark:text-white shrink-0">
                    {inspection.riskScore}/100
                  </span>
                </div>

                {/* Risk Meter Bar */}
                <div className="h-1.5 rounded-full bg-black/10 dark:bg-white/10 overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all ${
                      inspection.verdict === 'blocked'
                        ? 'bg-[#FB7185]'
                        : inspection.verdict === 'warning'
                          ? 'bg-[#F59E0B]'
                          : 'bg-[#34D399]'
                    }`}
                    style={{ width: `${Math.max(8, inspection.riskScore)}%` }}
                  />
                </div>

                <p className="text-xs text-[#334E73] dark:text-[#DCE8F8]">{inspection.reason}</p>

                {inspection.matchedSignals.length > 0 && (
                  <ul className="space-y-1 text-[11px] text-[#52698A] dark:text-[#A3BBE0]">
                    {inspection.matchedSignals.map((sig) => (
                      <li key={sig} className="flex items-start gap-1.5">
                        <span aria-hidden="true">•</span>
                        <span>{sig}</span>
                      </li>
                    ))}
                  </ul>
                )}

                {inspection.verdict === 'blocked' && (
                  <div className="flex items-center justify-end gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        onTrustDomain(inspection.domain);
                        setInspection(
                          inspectPhishingInput(inspection.domain, {
                            ...settings,
                            trustedDomains: [...settings.trustedDomains, inspection.domain]
                          })
                        );
                      }}
                      className="text-[11px] font-semibold text-[#2563EB] dark:text-[#93C5FD] hover:underline cursor-pointer"
                    >
                      È un falso positivo · Segna sicuro
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Granular Protection Toggles */}
          <div className="rounded-[20px] bg-[#EEF4FC] dark:bg-[#0E1B33] p-4 space-y-3">
            {/* NRD Toggle + 7d / 14d / 30d window selector */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="text-xs font-semibold text-[#0F1C2E] dark:text-white">
                  Blocca Domini Appena Creati (&lt; {settings.nrdWindowDays}g)
                </p>
                <p className="text-[11px] text-[#52698A] dark:text-[#93B0DC]">
                  Intercetta domini NRD usati per truffe lampo via SMS e WhatsApp
                </p>
              </div>
              <div className="flex items-center gap-2">
                <div
                  role="group"
                  aria-label="Finestra età domini nuovi"
                  className="inline-flex rounded-full bg-white dark:bg-[#142646] p-0.5"
                >
                  {NRD_WINDOW_OPTIONS.map((days) => (
                    <button
                      key={days}
                      type="button"
                      onClick={() => onUpdateSettings({ nrdWindowDays: days })}
                      className={`px-2 py-0.5 text-[10.5px] font-semibold rounded-full cursor-pointer transition-colors ${
                        settings.nrdWindowDays === days
                          ? 'bg-[#3B82F6] text-white'
                          : 'text-[#52698A] dark:text-[#A3BBE0]'
                      }`}
                    >
                      {days}g
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={settings.blockNrd}
                  aria-label="Blocca domini appena creati"
                  onClick={() => onUpdateSettings({ blockNrd: !settings.blockNrd })}
                  className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors cursor-pointer shrink-0 ${
                    settings.blockNrd ? 'bg-[#3B82F6]' : 'bg-[#CBD5E1] dark:bg-[#2A4370]'
                  }`}
                >
                  <span
                    className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${
                      settings.blockNrd ? 'translate-x-6' : 'translate-x-1'
                    }`}
                  />
                </button>
              </div>
            </div>

            <div className="h-px bg-[#D8E5F7] dark:bg-[#1D3259]" />

            {/* Typosquatting Toggle */}
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-xs font-semibold text-[#0F1C2E] dark:text-white">
                  Protezione Typosquatting Banche &amp; Corrieri
                </p>
                <p className="text-[11px] text-[#52698A] dark:text-[#93B0DC]">
                  Poste, Intesa, UniCredit, Revolut, Nexi, BRT, GLS, INPS, pagoPA, SPID
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={settings.blockTyposquatting}
                aria-label="Protezione Typosquatting Banche e Corrieri"
                onClick={() =>
                  onUpdateSettings({ blockTyposquatting: !settings.blockTyposquatting })
                }
                className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors cursor-pointer shrink-0 ${
                  settings.blockTyposquatting ? 'bg-[#3B82F6]' : 'bg-[#CBD5E1] dark:bg-[#2A4370]'
                }`}
              >
                <span
                  className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${
                    settings.blockTyposquatting ? 'translate-x-6' : 'translate-x-1'
                  }`}
                />
              </button>
            </div>

            <div className="h-px bg-[#D8E5F7] dark:bg-[#1D3259]" />

            {/* Homograph / Punycode Toggle */}
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-xs font-semibold text-[#0F1C2E] dark:text-white">
                  Difesa Omografi &amp; Punycode (IDN)
                </p>
                <p className="text-[11px] text-[#52698A] dark:text-[#93B0DC]">
                  Blocca domini con caratteri cirillici/simili (es. xn--pste-4qa.it)
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={settings.blockHomographs}
                aria-label="Difesa Omografi e Punycode"
                onClick={() => onUpdateSettings({ blockHomographs: !settings.blockHomographs })}
                className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors cursor-pointer shrink-0 ${
                  settings.blockHomographs ? 'bg-[#3B82F6]' : 'bg-[#CBD5E1] dark:bg-[#2A4370]'
                }`}
              >
                <span
                  className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${
                    settings.blockHomographs ? 'translate-x-6' : 'translate-x-1'
                  }`}
                />
              </button>
            </div>

            <div className="h-px bg-[#D8E5F7] dark:bg-[#1D3259]" />

            {/* Notification Alert on Android 16 */}
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Bell className="w-3.5 h-3.5 text-[#3B82F6] shrink-0" aria-hidden="true" />
                <div>
                  <p className="text-xs font-semibold text-[#0F1C2E] dark:text-white">
                    Avviso Notifica Android su Link Truffa
                  </p>
                  <p className="text-[11px] text-[#52698A] dark:text-[#93B0DC]">
                    Avvisa subito anche nello Share Sheet «Pulisci Link» su OnePlus 15
                  </p>
                </div>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={settings.notifyOnBlock}
                aria-label="Avviso notifica Android su link truffa"
                onClick={() => onUpdateSettings({ notifyOnBlock: !settings.notifyOnBlock })}
                className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors cursor-pointer shrink-0 ${
                  settings.notifyOnBlock ? 'bg-[#3B82F6]' : 'bg-[#CBD5E1] dark:bg-[#2A4370]'
                }`}
              >
                <span
                  className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${
                    settings.notifyOnBlock ? 'translate-x-6' : 'translate-x-1'
                  }`}
                />
              </button>
            </div>
          </div>

          {/* Custom Protected Brands & Trusted Overrides */}
          <div className="rounded-[20px] bg-[#EEF4FC] dark:bg-[#0E1B33] p-4 space-y-2.5">
            <p className="text-xs font-semibold text-[#0F1C2E] dark:text-white">
              Proteggi la tua banca o dominio aziendale
            </p>
            <form onSubmit={handleAddBrand} className="flex gap-2">
              <input
                type="text"
                value={customBrandInput}
                onChange={(e) => {
                  setCustomBrandInput(e.target.value);
                  if (brandError) setBrandError(null);
                }}
                placeholder="es. bancasella.it o azienda.it"
                className="flex-1 px-3 py-1.5 rounded-full bg-white dark:bg-[#142646] text-xs text-[#0F1C2E] dark:text-white placeholder-[#7C93B2] border border-[#D4E1F4] dark:border-[#22375C] focus:outline-none focus:ring-2 focus:ring-[#3B82F6]"
              />
              <button
                type="submit"
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[#3B82F6] hover:bg-[#2563EB] text-white text-xs font-semibold cursor-pointer shrink-0"
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Proteggi</span>
              </button>
            </form>
            {brandError && (
              <p className="text-[11px] text-[#E11D48] dark:text-[#FDA4AF]">{brandError}</p>
            )}

            {(settings.customProtectedBrands.length > 0 || settings.trustedDomains.length > 0) && (
              <div className="flex flex-wrap gap-1.5 pt-1">
                {settings.customProtectedBrands.map((brand) => (
                  <span
                    key={`brand-${brand}`}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white dark:bg-[#142646] text-[11px] font-mono text-[#2563EB] dark:text-[#93C5FD]"
                  >
                    <span>{brand}</span>
                    <button
                      type="button"
                      onClick={() => onRemoveCustomBrand(brand)}
                      aria-label={`Rimuovi marchio protetto ${brand}`}
                      className="hover:text-[#E11D48] cursor-pointer"
                    >
                      <X className="w-3 h-3" aria-hidden="true" />
                    </button>
                  </span>
                ))}
                {settings.trustedDomains.map((trusted) => (
                  <span
                    key={`trusted-${trusted}`}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#D1FAE5] dark:bg-[#0E3335] text-[11px] font-mono text-[#047857] dark:text-[#6EE7B7]"
                  >
                    <span>Sicuro: {trusted}</span>
                    <button
                      type="button"
                      onClick={() => onRemoveTrustedDomain(trusted)}
                      aria-label={`Rimuovi eccezione ${trusted}`}
                      className="hover:text-[#E11D48] cursor-pointer"
                    >
                      <X className="w-3 h-3" aria-hidden="true" />
                    </button>
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
};
