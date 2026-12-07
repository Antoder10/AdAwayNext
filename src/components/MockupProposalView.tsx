import React, { useState } from 'react';
import { ArrowRight, CheckCircle2, Expand, Smartphone } from 'lucide-react';

export type MockupConceptId =
  | 'linear'
  | 'material3'
  | 'swiss'
  | 'hardware'
  | 'fintech'
  | 'monolith';

export interface MockupProposalSpec {
  id: MockupConceptId;
  code: string;
  name: string;
  styleTag: string;
  summary: string;
  highlights: string[];
  url: string;
}

export const NORDIC_SAPPHIRE_SWATCHES = [
  { name: 'Canvas', hex: '#0B1528' },
  { name: 'Superficie', hex: '#12213D' },
  { name: 'Card', hex: '#192C50' },
  { name: 'Bordo', hex: '#2A4370' },
  { name: 'Accento', hex: '#3B82F6' }
];

export const SAPPHIRE_UI_PROPOSALS: MockupProposalSpec[] = [
  {
    id: 'linear',
    code: '01',
    name: 'Matte Linear Precision',
    styleTag: 'Stile Linear / Stripe · Piatto Opaco 1px',
    summary:
      'Superfici opache solide, zero vetro o sfocature, bordi hairline 1px ultra-nitidi, titoli allineati a sinistra e angoli controllati (12px) per massima precisione.',
    highlights: [
      'Zero glassmorphism, zero bagliori, leggibilità immediata',
      'Separatori verticali 1px tra 353k Regole, 1.482 Bloccati e 11 ms',
      'Coerente al 100% tra console web e app Android 16'
    ],
    url: '/src/assets/images/l3_style01_linear_1796634470580.jpg'
  },
  {
    id: 'material3',
    code: '02',
    name: 'Material 3 Expressive',
    styleTag: 'Stile Android 16 Nativo · Elevazione Tonale',
    summary:
      'Nessun bordo artificiale: la gerarchia nasce solo dagli step tonali blu zaffiro, contenitori morbidi (26px), chip interni per i KPI e bottom bar nativa Android 16.',
    highlights: [
      '100% nativo Android 16 & ColorOS 16 Material You',
      'Chip tonali distinti per VPN/Proxy, KPI e stato Watchdog',
      'Tocco morbido e ergonomico senza effetti lucidi'
    ],
    url: '/src/assets/images/l3_style02_material3_1796634473834.jpg'
  },
  {
    id: 'swiss',
    code: '03',
    name: 'Swiss Editorial Minimal',
    styleTag: 'Stile Dieter Rams / Things 3 · Zero Box',
    summary:
      'Tela blu zaffiro completamente aperta senza card pesanti: solo linee orizzontali 1px, tab sottolineate per VPN/Proxy e numeri tabellari grandi e ariosi.',
    highlights: [
      'Massima pulizia visiva e respiro tipografico',
      'Tab VPN Locale / Proxy :8118 minimali con linea cobalto',
      'Stile editoriale senza tempo, zero rumore'
    ],
    url: '/src/assets/images/l3_style03_swiss_1796634477359.jpg'
  },
  {
    id: 'hardware',
    code: '04',
    name: 'Tactile Hardware Pro',
    styleTag: 'Stile Braun / Strumento Tecnico · Mono + Sans',
    summary:
      'Estetica da strumento di precisione: sezioni numerate in monospace (01 // MOTORE DNS, 02 // SORGENTI, 03 // SISTEMA), selettore tattile incassato e contatori tecnici.',
    highlights: [
      'Forte carattere Pro / power-user su OnePlus 15',
      'Etichette tecniche mono abbinate a titoli puliti',
      'Contatori incassati ad altissima leggibilità'
    ],
    url: '/src/assets/images/l3_style04_hardware_1796634481608.jpg'
  },
  {
    id: 'fintech',
    code: '05',
    name: 'Fintech Executive',
    styleTag: 'Stile Revolut Ultra / Mercury · Commerciale Flagship',
    summary:
      'Finitura da app finanziaria premium: icone incorniciate per ogni sezione, pillola "Attiva" in header, CTA blu reale piena e righe interattive con chevron e badge.',
    highlights: [
      'Look immediato da prodotto commerciale milionario',
      'Icone di sezione che guidano l’occhio in 1 secondo',
      'Righe ColorOS e Split Tunnel pronte al tap'
    ],
    url: '/src/assets/images/l3_style05_fintech_1796634485041.jpg'
  },
  {
    id: 'monolith',
    code: '06',
    name: 'Editorial Ice Contrast',
    styleTag: 'Contrasto Architettonico · Card Ghiaccio Focale',
    summary:
      'Abbina la profondità Nordic Sapphire a una singola card ad alto contrasto blu ghiaccio (#EAF1FC) dedicata al Centro Importazione per guidare subito l’azione chiave.',
    highlights: [
      'Gerarchia focale immediata senza aggiungere clutter',
      'Centro Importazione AdAway/Pi-hole impossibile da mancare',
      'Contrasto editoriale pulito, zero sfocature'
    ],
    url: '/src/assets/images/l3_style06_monolith_clean_1796634504847.jpg'
  }
];

interface MockupProposalViewProps {
  selectedConcept: MockupConceptId;
  onSelectConcept: (id: MockupConceptId) => void;
  onSelectPhoneScreen: (url: string) => void;
  onOpenLiveConsole: () => void;
}

export const MockupProposalView: React.FC<MockupProposalViewProps> = ({
  selectedConcept,
  onSelectConcept,
  onSelectPhoneScreen,
  onOpenLiveConsole
}) => {
  const [zoomedProposal, setZoomedProposal] = useState<MockupProposalSpec | null>(null);
  const [failedUrls, setFailedUrls] = useState<Record<string, boolean>>({});

  const activeProposal =
    SAPPHIRE_UI_PROPOSALS.find((p) => p.id === selectedConcept) ?? SAPPHIRE_UI_PROPOSALS[0];

  const handleChoose = (proposal: MockupProposalSpec) => {
    onSelectConcept(proposal.id);
    onSelectPhoneScreen(proposal.url);
  };

  return (
    <div className="space-y-5" data-testid="mockup-proposal-view">
      {/* Header + Locked Architecture & Palette Bar */}
      <div className="flex flex-col gap-3">
        <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2 text-xs text-[#52698A] dark:text-[#93B0D8]">
              <span>Palette: Nordic Sapphire</span>
              <span aria-hidden="true">·</span>
              <span>Struttura bloccata: Layout 03</span>
              <span aria-hidden="true">·</span>
              <span>6 Stili Visivi Diversi (Zero Vetro)</span>
            </div>
            <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-[#0F1C2E] dark:text-[#F1F5F9]">
              Stessa organizzazione della 3, in 6 stili visivi diversi
            </h1>
            <p className="text-xs sm:text-sm text-[#475D7C] dark:text-[#9FB4D1]">
              Abbiamo mantenuto i 3 blocchi ordinati (Protezione DNS → Centro Importazione AdAway /
              Pi-hole → Split Tunnel &amp; ColorOS 16) e rimosso lo stile vetro. Clicca uno stile
              per provarlo subito su OnePlus 15 qui a destra.
            </p>
          </div>

          <button
            type="button"
            onClick={onOpenLiveConsole}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-[#C6D4E8] dark:border-[#243B61] bg-white dark:bg-[#12213D] text-[#0F1C2E] dark:text-[#F1F5F9] hover:bg-[#EDF3FB] dark:hover:bg-[#192C50] whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span>Console Live</span>
            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>

        {/* Locked Palette Reference Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 rounded-xl bg-white dark:bg-[#0E1B33] border border-[#D6E0EE] dark:border-[#22375C]">
          <span className="text-xs font-medium text-[#334B6E] dark:text-[#CBD9EC]">
            Bloccati: <strong className="text-[#0F1C2E] dark:text-white">Nordic Sapphire</strong> +{' '}
            <strong className="text-[#0F1C2E] dark:text-white">Struttura Layout 03</strong>
          </span>
          <div className="flex flex-wrap items-center gap-3">
            {NORDIC_SAPPHIRE_SWATCHES.map((swatch) => (
              <div key={swatch.hex} className="flex items-center gap-1.5">
                <span
                  style={{ backgroundColor: swatch.hex }}
                  className="w-3.5 h-3.5 rounded border border-white/25 shrink-0"
                />
                <span className="font-mono text-[11px] text-[#52698A] dark:text-[#9FB4D1] tabular-nums">
                  {swatch.hex}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Selected Style Detail Strip */}
      <section
        aria-label={`Stile selezionato ${activeProposal.name}`}
        className="bg-[#0B1528] border border-[#3B82F6]/60 rounded-xl p-4 flex flex-col gap-3 text-[#F1F5F9]"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-[11px] font-mono text-[#60A5FA]">
              In anteprima su OnePlus 15 · Stile {activeProposal.code}
            </p>
            <h2 className="text-base font-semibold text-white">
              {activeProposal.name} — {activeProposal.styleTag}
            </h2>
          </div>
          <button
            type="button"
            onClick={() => setZoomedProposal(activeProposal)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg bg-[#192C50] hover:bg-[#233D6E] border border-[#2A4370] text-white whitespace-nowrap cursor-pointer"
          >
            <Expand className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Ingrandisci</span>
          </button>
        </div>

        <p className="text-xs text-[#B8CCE8] leading-relaxed">{activeProposal.summary}</p>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1">
          {activeProposal.highlights.map((item) => (
            <div
              key={item}
              className="px-3 py-2 rounded-lg bg-[#12213D] border border-[#22375C] text-[11px] text-[#DCE8F8] flex items-start gap-2"
            >
              <CheckCircle2 className="w-3.5 h-3.5 text-[#60A5FA] shrink-0 mt-0.5" aria-hidden="true" />
              <span>{item}</span>
            </div>
          ))}
        </div>
      </section>

      {/* 6 Visual Style Cards Grid */}
      <div
        role="radiogroup"
        aria-label="Scegli uno dei 6 stili visivi per il Layout 03"
        className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4"
      >
        {SAPPHIRE_UI_PROPOSALS.map((proposal) => {
          const isSelected = proposal.id === activeProposal.id;
          return (
            <div
              key={proposal.id}
              className={`rounded-xl border overflow-hidden flex flex-col bg-[#0B1528] ${
                isSelected
                  ? 'border-[#3B82F6] ring-1 ring-[#3B82F6]/60'
                  : 'border-[#22375C] hover:border-[#3B82F6]/60'
              }`}
            >
              {/* Clickable Preview + Header */}
              <button
                type="button"
                role="radio"
                aria-checked={isSelected}
                onClick={() => handleChoose(proposal)}
                className="text-left flex-1 flex flex-col cursor-pointer"
              >
                <div className="px-3.5 py-3 bg-[#12213D] border-b border-[#22375C] flex items-start justify-between gap-2 w-full">
                  <div className="min-w-0">
                    <p className="font-mono text-[11px] text-[#60A5FA]">
                      Stile {proposal.code}
                    </p>
                    <h3 className="text-sm font-semibold text-white leading-snug">
                      {proposal.name}
                    </h3>
                    <p className="text-[11px] text-[#93A9C8] mt-0.5 leading-snug">
                      {proposal.styleTag}
                    </p>
                  </div>
                  {isSelected && (
                    <CheckCircle2
                      className="w-4 h-4 text-[#60A5FA] shrink-0 mt-0.5"
                      aria-hidden="true"
                    />
                  )}
                </div>

                <div className="p-3 bg-[#081020] flex items-center justify-center w-full">
                  {!failedUrls[proposal.url] ? (
                    <img
                      src={proposal.url}
                      alt={`Stile ${proposal.code} — ${proposal.name}`}
                      referrerPolicy="no-referrer"
                      onError={() =>
                        setFailedUrls((prev) => ({ ...prev, [proposal.url]: true }))
                      }
                      className="w-full max-w-[230px] aspect-[9/16] object-cover rounded-xl border border-[#243B61]"
                    />
                  ) : (
                    <div className="w-full aspect-[9/16] max-w-[230px] flex items-center justify-center text-xs text-[#93A9C8] bg-[#0B1528] rounded-xl">
                      {proposal.name}
                    </div>
                  )}
                </div>
              </button>

              {/* Card Action Footer */}
              <div className="px-3.5 py-2.5 bg-[#12213D] border-t border-[#22375C] flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => handleChoose(proposal)}
                  className={`inline-flex items-center gap-1.5 text-[11px] font-medium cursor-pointer ${
                    isSelected ? 'text-[#93C5FD]' : 'text-[#60A5FA] hover:text-white'
                  }`}
                >
                  <Smartphone className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{isSelected ? 'Su OnePlus 15' : 'Prova su OnePlus'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setZoomedProposal(proposal)}
                  aria-label={`Ingrandisci Stile ${proposal.code} ${proposal.name}`}
                  className="inline-flex items-center gap-1 text-[11px] text-[#9FB4D1] hover:text-white cursor-pointer"
                >
                  <Expand className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Zoom</span>
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Fullscreen Lightbox */}
      {zoomedProposal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Anteprima ingrandita ${zoomedProposal.name}`}
          className="fixed inset-0 z-50 bg-[#040914]/85 flex items-center justify-center p-4"
          onClick={() => setZoomedProposal(null)}
        >
          <div
            className="max-w-2xl w-full bg-[#0B1528] border border-[#2A4370] rounded-xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 py-3 border-b border-[#22375C] flex items-center justify-between gap-3 text-xs text-white">
              <div>
                <span className="font-mono text-[#60A5FA] mr-2">
                  Stile {zoomedProposal.code}
                </span>
                <span className="font-semibold">{zoomedProposal.name}</span>
                <span className="text-[#93A9C8] ml-2 hidden sm:inline">
                  · {zoomedProposal.styleTag}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setZoomedProposal(null)}
                className="px-2.5 py-1 rounded-md bg-[#192C50] hover:bg-[#243F70] cursor-pointer"
              >
                Chiudi
              </button>
            </div>
            <div className="p-4 flex flex-col items-center gap-3 max-h-[84vh] overflow-auto">
              <img
                src={zoomedProposal.url}
                alt={`Stile ${zoomedProposal.code} — ${zoomedProposal.name}`}
                referrerPolicy="no-referrer"
                className="max-h-[70vh] w-auto rounded-2xl border border-[#2A4370]"
              />
              <p className="text-xs text-[#B8CCE8] text-center max-w-lg">
                {zoomedProposal.summary}
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
