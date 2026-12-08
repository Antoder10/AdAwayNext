import React, { useState } from 'react';
import { ArrowRight, CheckCircle2, Expand, X } from 'lucide-react';
import sapphireLayout01Img from '../assets/images/sapphire_layout_01_expressive_1796728217865.jpg';
import sapphireLayout02Img from '../assets/images/sapphire_layout_02_thumbgrid_1796728222451.jpg';
import sapphireLayout03Img from '../assets/images/sapphire_layout_03_chartsheet_1796728226110.jpg';
import sapphireLayout04Img from '../assets/images/sapphire_layout_04_radialring_1796728231136.jpg';
import sapphireLayout05Img from '../assets/images/sapphire_layout_05_floatingdock_1796728230762.jpg';

export type MockupConceptId = 'layout01' | 'layout02' | 'layout03' | 'layout04' | 'layout05';

export interface MockupProposalSpec {
  id: MockupConceptId;
  code: string;
  name: string;
  styleTag: string;
  summary: string;
  highlights: string[];
  url: string;
}

export const NORDIC_SAPPHIRE_SWATCHES = ['#0B1528', '#142646', '#3B82F6', '#C7DDFE', '#FB7185'];

export const SAPPHIRE_UI_PROPOSALS: MockupProposalSpec[] = [
  {
    id: 'layout01',
    code: '01',
    name: 'Material 3 Expressive Puro',
    styleTag: 'Evoluzione fedele · Barra pausa 1 riga + Registro pulito',
    summary:
      'Mantiene l’impostazione attuale di NextShield: card Scudo in alto con switch e 3 KPI, barra compatta Pausa protezione (5m / 15m / 30m / 1h / Altro) su una sola riga e tab Registro DNS pulito con ricerca, filtri e singola azione Consenti/Blocca.',
    highlights: [
      'Zero curva di apprendimento: stessa gerarchia attuale, più ordinata',
      'Timer pausa istantaneo su una riga (5m, 15m, 30m, 1h, Altro)',
      'Registro DNS con card ariose e singolo pulsante contestuale'
    ],
    url: sapphireLayout01Img
  },
  {
    id: 'layout02',
    code: '02',
    name: 'Griglia Pollice 2×3 + Registro Compatto',
    styleTag: 'Ergonomico a una mano · Lista DNS ad alta densità',
    summary:
      'Header Scudo compatto con KPI su una riga e grande card Timer di pausa 2×3 nella zona pollice (5 min – 2 ore + Personalizza) con barra countdown blu. Il Registro DNS mostra 6–7 domini contemporaneamente con tasto pausa flusso.',
    highlights: [
      'Bottoni pausa grandi 2×3 comodissimi da premere con il pollice',
      'Barra di avanzamento blu integrata quando la pausa è attiva',
      'Registro DNS compatto ad alta densità con tasto Pausa flusso'
    ],
    url: sapphireLayout02Img
  },
  {
    id: 'layout03',
    code: '03',
    name: 'Pannello Pausa + Grafico DNS Live',
    styleTag: 'Home bilanciata · Grafico traffico ultimi 10 minuti',
    summary:
      'Abbina i 3 KPI classici a un pannello Sospendi protezione con 6 durate (incluso "Fino a riavvio" e ripresa automatica) e un riepilogo Liste & Pi-hole. Nella tab Registro DNS aggiunge un grafico live blu/corallo degli ultimi 10 minuti.',
    highlights: [
      'Include anche l’opzione "Fino a riavvio" oltre ai timer a minuti/ore',
      'Riepilogo rapido Liste & Pi-hole direttamente in Home',
      'Grafico a barre in tempo reale nella parte alta del Registro DNS'
    ],
    url: sapphireLayout03Img
  },
  {
    id: 'layout04',
    code: '04',
    name: 'Anello Scudo & Countdown + Registro per Orario',
    styleTag: 'Focus visivo centrale · Query raggruppate per fascia',
    summary:
      'Card centrale con anello circolare blu zaffiro (stato Protetto o countdown live) e 5 durate rapide integrate sotto l’anello. Il Registro DNS raggruppa le query ("Adesso", "Ultimi 5 min") mostrando anche il tipo record (A / AAAA / HTTPS).',
    highlights: [
      'Anello centrale che si trasforma in timer circolare durante la pausa',
      'KPI puliti a 3 colonne con percentuale di blocco in evidenza',
      'Registro DNS raggruppato per orario con tipo query (A, AAAA, HTTPS)'
    ],
    url: sapphireLayout04Img
  },
  {
    id: 'layout05',
    code: '05',
    name: 'Bento Asimmetrico + Dock Fluttuante',
    styleTag: 'ColorOS 16 Expressive · Barra inferiore a pillola',
    summary:
      'Layout Bento in alto (tile Scudo grande a sinistra, 2 KPI impilati a destra), selettore timer con conferma esplicita "Avvia pausa", barra % Consentiti/Bloccati in cima al Registro DNS e dock inferiore fluttuante a pillola.',
    highlights: [
      'Griglia Bento moderna con colpo d’occhio immediato sui milioni di domini',
      'Tasto di conferma "Avvia pausa" per evitare tocchi accidentali',
      'Barra % Consentiti/Bloccati + dock inferiore flottante stile ColorOS 16'
    ],
    url: sapphireLayout05Img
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
    <div className="space-y-6" data-testid="mockup-proposal-view">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2 text-xs text-[#52698A] dark:text-[#93B0D8]">
            <span>NextShield · Palette attuale Nordic Sapphire</span>
            <span aria-hidden="true">·</span>
            <span>5 Layout Diversi (Scudo + Registro DNS)</span>
            <span aria-hidden="true">·</span>
            <span className="inline-flex items-center gap-1">
              {NORDIC_SAPPHIRE_SWATCHES.map((hex) => (
                <span
                  key={hex}
                  title={hex}
                  style={{ backgroundColor: hex }}
                  className="w-2.5 h-2.5 rounded-full border border-white/25 inline-block"
                />
              ))}
            </span>
          </div>
          <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-[#0F1C2E] dark:text-[#F1F5F9]">
            5 Layout NextShield con i colori attuali (Nordic Sapphire)
          </h1>
          <p className="text-xs sm:text-sm text-[#475D7C] dark:text-[#9FB4D1]">
            Stessi colori blu notte e ghiaccio dell’app attuale, con 5 organizzazioni diverse per il{' '}
            <strong>Timer di pausa multi-durata</strong> e la nuova tab dedicata{' '}
            <strong>Registro DNS</strong> nella barra in basso.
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

      {/* Large Featured Preview of Selected Proposal */}
      <section
        aria-label={`Layout selezionato ${activeProposal.name}`}
        className="bg-[#0B1528] border border-[#3B82F6]/60 rounded-2xl overflow-hidden text-[#F1F5F9]"
      >
        <div className="p-4 sm:p-5 border-b border-[#22375C] flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-0.5">
            <p className="text-[11px] font-mono text-[#60A5FA]">
              Layout {activeProposal.code} / 05 · {activeProposal.styleTag}
            </p>
            <h2 className="text-lg font-semibold text-white">{activeProposal.name}</h2>
          </div>

          <button
            type="button"
            onClick={() => setZoomedProposal(activeProposal)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg bg-[#192C50] hover:bg-[#233D6E] border border-[#2A4370] text-white whitespace-nowrap cursor-pointer"
          >
            <Expand className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Ingrandisci</span>
          </button>
        </div>

        <div className="p-4 sm:p-5 space-y-4">
          <button
            type="button"
            onClick={() => setZoomedProposal(activeProposal)}
            className="w-full block rounded-xl overflow-hidden border border-[#243B61] bg-[#070E1C] cursor-zoom-in"
          >
            {!failedUrls[activeProposal.url] ? (
              <img
                src={activeProposal.url}
                alt={`Layout ${activeProposal.code} — ${activeProposal.name}: Scudo e Registro DNS`}
                referrerPolicy="no-referrer"
                onError={() =>
                  setFailedUrls((prev) => ({ ...prev, [activeProposal.url]: true }))
                }
                className="w-full aspect-[4/3] object-cover"
              />
            ) : (
              <div className="w-full aspect-[4/3] flex items-center justify-center text-sm text-[#93A9C8]">
                {activeProposal.name}
              </div>
            )}
          </button>

          <p className="text-xs sm:text-sm text-[#B8CCE8] leading-relaxed">
            {activeProposal.summary}
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            {activeProposal.highlights.map((item) => (
              <div
                key={item}
                className="px-3 py-2.5 rounded-xl bg-[#12213D] border border-[#22375C] text-xs text-[#DCE8F8] flex items-start gap-2"
              >
                <CheckCircle2
                  className="w-4 h-4 text-[#60A5FA] shrink-0 mt-0.5"
                  aria-hidden="true"
                />
                <span>{item}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* All 5 Proposals Grid */}
      <div
        role="radiogroup"
        aria-label="Confronta tutti e 5 i layout Nordic Sapphire per NextShield"
        className="grid grid-cols-1 lg:grid-cols-2 gap-4"
      >
        {SAPPHIRE_UI_PROPOSALS.map((proposal) => {
          const isSelected = proposal.id === activeProposal.id;
          return (
            <div
              key={proposal.id}
              className={`rounded-2xl border overflow-hidden flex flex-col bg-[#0B1528] transition-colors ${
                isSelected
                  ? 'border-[#3B82F6] ring-1 ring-[#3B82F6]/60'
                  : 'border-[#22375C] hover:border-[#3B82F6]/60'
              }`}
            >
              <button
                type="button"
                role="radio"
                aria-checked={isSelected}
                onClick={() => handleChoose(proposal)}
                className="text-left flex-1 flex flex-col cursor-pointer"
              >
                <div className="px-4 py-3 bg-[#12213D] border-b border-[#22375C] flex items-start justify-between gap-2 w-full">
                  <div className="min-w-0">
                    <span className="font-mono text-[11px] text-[#60A5FA]">
                      Layout {proposal.code}
                    </span>
                    <h3 className="text-sm font-semibold text-white leading-snug mt-0.5">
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

                <div className="p-3 bg-[#081020] w-full">
                  {!failedUrls[proposal.url] ? (
                    <img
                      src={proposal.url}
                      alt={`Layout ${proposal.code} — ${proposal.name}`}
                      referrerPolicy="no-referrer"
                      onError={() =>
                        setFailedUrls((prev) => ({ ...prev, [proposal.url]: true }))
                      }
                      className="w-full aspect-[4/3] object-cover rounded-xl border border-[#243B61]"
                    />
                  ) : (
                    <div className="w-full aspect-[4/3] flex items-center justify-center text-xs text-[#93A9C8] bg-[#0B1528] rounded-xl">
                      {proposal.name}
                    </div>
                  )}
                </div>
              </button>

              <div className="px-4 py-2.5 bg-[#12213D] border-t border-[#22375C] flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => handleChoose(proposal)}
                  className={`text-xs font-medium cursor-pointer ${
                    isSelected ? 'text-[#93C5FD]' : 'text-[#60A5FA] hover:text-white'
                  }`}
                >
                  {isSelected ? 'Selezionato in alto' : 'Seleziona layout'}
                </button>
                <button
                  type="button"
                  onClick={() => setZoomedProposal(proposal)}
                  aria-label={`Ingrandisci Layout ${proposal.code} ${proposal.name}`}
                  className="inline-flex items-center gap-1 text-xs text-[#9FB4D1] hover:text-white cursor-pointer"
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
          className="fixed inset-0 z-50 bg-[#040914]/90 flex items-center justify-center p-4"
          onClick={() => setZoomedProposal(null)}
        >
          <div
            className="max-w-5xl w-full bg-[#0B1528] border border-[#2A4370] rounded-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 py-3 border-b border-[#22375C] flex items-center justify-between gap-3 text-xs text-white">
              <div className="flex items-center gap-2 min-w-0">
                <span className="font-mono text-[#60A5FA] shrink-0">
                  Layout {zoomedProposal.code}
                </span>
                <span className="font-semibold truncate">{zoomedProposal.name}</span>
                <span className="text-[#93A9C8] hidden sm:inline truncate">
                  · {zoomedProposal.styleTag}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setZoomedProposal(null)}
                aria-label="Chiudi anteprima ingrandita"
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#192C50] hover:bg-[#243F70] cursor-pointer shrink-0"
              >
                <X className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Chiudi</span>
              </button>
            </div>
            <div className="p-4 flex flex-col items-center gap-3 max-h-[86vh] overflow-auto">
              <img
                src={zoomedProposal.url}
                alt={`Layout ${zoomedProposal.code} — ${zoomedProposal.name}`}
                referrerPolicy="no-referrer"
                className="max-h-[72vh] w-auto max-w-full rounded-xl border border-[#2A4370]"
              />
              <p className="text-xs text-[#B8CCE8] text-center max-w-2xl">
                {zoomedProposal.summary}
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
