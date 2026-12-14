import React, { useState } from 'react';
import { ArrowRight, CheckCircle2, Expand, Sparkles, X } from 'lucide-react';
import s3Sapphire01HomeDarkImg from '../assets/images/s3_sapphire_01_home_dark_1797245823957.jpg';
import s3Sapphire02ActivityImg from '../assets/images/s3_sapphire_02_activity_1797245827223.jpg';
import s3Sapphire03AiStudioImg from '../assets/images/s3_sapphire_03_ai_studio_1797245830215.jpg';
import s3Sapphire04SettingsImg from '../assets/images/s3_sapphire_04_settings_1797245834464.jpg';

export type MockupConceptId = 'idea01' | 'idea02' | 'idea03' | 'idea04';

export interface MockupProposalSpec {
  id: MockupConceptId;
  code: string;
  name: string;
  styleTag: string;
  summary: string;
  highlights: string[];
  swatches: string[];
  url: string;
  implemented?: boolean;
}

export const NORDIC_SAPPHIRE_SWATCHES = ['#0B1528', '#142646', '#3B82F6', '#C7DDFE', '#10B981'];

export const SAPPHIRE_UI_PROPOSALS: MockupProposalSpec[] = [
  {
    id: 'idea01',
    code: '01',
    name: 'Schermata Home — Nordic Sapphire Scuro',
    styleTag: 'Implementata · Stile One UI 7 / Google Home · Tile 2×2 + Grafico settimanale',
    summary:
      'La schermata principale nel tuo blu notte Nordic Sapphire: griglia 2×2 di tile squircle tattili (VPN Locale in blu cobalto attivo, Pi-hole Casa in azzurro ghiaccio, Pausa 5 min e Ripara App AI su card blu notte), grafico settimanale a capsule arrotondate e barra inferiore fluttuante a pillola.',
    highlights: [
      'Controllo immediato in zona pollice: VPN, Pi-hole, Pausa 5 min e Ripara AI sempre a un solo tocco',
      'Coerenza cromatica 100% con la palette Nordic Sapphire (#0B1528, #142646, #3B82F6, #C7DDFE)',
      'Grafico settimanale pulitissimo che mette in risalto il giorno corrente senza tabelle affollate'
    ],
    swatches: ['#0B1528', '#142646', '#3B82F6', '#C7DDFE', '#10B981'],
    url: s3Sapphire01HomeDarkImg,
    implemented: true
  },
  {
    id: 'idea02',
    code: '02',
    name: 'Schermata Attività — Registro DNS Live & Cache',
    styleTag: 'Implementata · 2 tile KPI Cache RAM & Dati · Filtri a pillola · Log app in tempo reale',
    summary:
      'Stesso identico linguaggio squircle per monitorare cosa succede sul telefono: in alto due tile compatte per Cache RAM (0,4 ms · 94% hit) e Risparmio Dati (MB + batteria), filtri rapidi a capsula ghiaccio e la lista pulita dei domini bloccati o in bypass.',
    highlights: [
      'Ricerca e filtri rapidi (Tutti, Bloccati, Consentiti, Statistiche) raggiungibili con un tap in cima',
      'Distinzione immediata a colpo d’occhio tra tracker bloccati (verde) e app bancarie in Bypass (azzurro)',
      'Nessun muro di log tecnici: ogni riga mostra app, dominio sintetico, orario e stato'
    ],
    swatches: ['#0B1528', '#142646', '#C7DDFE', '#10B981', '#60A5FA'],
    url: s3Sapphire02ActivityImg,
    implemented: true
  },
  {
    id: 'idea03',
    code: '03',
    name: 'Schermata AI Studio — Ripara App & SMS Guard',
    styleTag: 'Implementata · Hero card Ripara App in blu zaffiro · Griglia 2×2 strumenti AI · Fix 1-tap',
    summary:
      'Tutta la suite AI integrata nello stesso stile pulito: card hero in blu cobalto per scrivere subito l’app che non carica (es. DAZN o Spotify), sotto la griglia 2×2 con i 4 strumenti rapidi (Controlla SMS/Link, Audit Privacy, Spiega Dominio, Regole in Italiano) e il box «Suggerimento AI» con fix in 1 tap.',
    highlights: [
      'Azione più utile messa subito in primo piano («Ripara un’app che non carica»)',
      'Griglia 2×2 speculare alla Home: massima continuità visiva passando da una tab all’altra',
      'Scheda «Suggerimento AI» in basso con bottone diretto «Applica fix» senza copiare domini a mano'
    ],
    swatches: ['#0B1528', '#142646', '#2563EB', '#C7DDFE', '#10B981'],
    url: s3Sapphire03AiStudioImg,
    implemented: true
  },
  {
    id: 'idea04',
    code: '04',
    name: 'Schermata Impostazioni — Motore DNS, Liste & App',
    styleTag: 'Implementata · Tile Banche & Liste Hosts · Sezioni Motore DNS & App Filtrate',
    summary:
      'Tutti i controlli avanzati ordinati in blocchi chiari e spaziosi: in cima 2 tile rapide per Bypass Banche & SPID e Liste Hosts (Cache ETag 304), poi la card «Motore DNS e Rete» (DoH Race, CNAME Cloaking, ColorOS 16 Anti-Kill) e i toggle rapidi per singola app.',
    highlights: [
      'Raccoglie tutta la potenza tecnica (DoH Race, CNAME, ColorOS Anti-Kill) senza appesantire la Home',
      'Toggle stile One UI 7 ampi e ad alto contrasto, facili da premere senza errori',
      'Bypass Banche & SPID messo in evidenza in blu cobalto in testa alla schermata'
    ],
    swatches: ['#0B1528', '#142646', '#3B82F6', '#C7DDFE', '#10B981'],
    url: s3Sapphire04SettingsImg,
    implemented: true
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
          <div className="flex flex-wrap items-center gap-2 text-xs text-[#A3BBE0]">
            <span className="inline-flex items-center gap-1 font-semibold text-[#93C5FD]">
              <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Design System Implementato · Stile 03 Nordic Sapphire</span>
            </span>
            <span aria-hidden="true">·</span>
            <span>Home · Attività · AI Studio · Impostazioni</span>
            <span aria-hidden="true">·</span>
            <span className="inline-flex items-center gap-1">
              {activeProposal.swatches.map((hex) => (
                <span
                  key={hex}
                  title={hex}
                  style={{ backgroundColor: hex }}
                  className="w-2.5 h-2.5 rounded-full border border-white/25 inline-block"
                />
              ))}
            </span>
          </div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#F1F5F9]">
            Stile 03 (One UI 7 / Google Home) — Nordic Sapphire Scuro
          </h1>
          <p className="text-sm text-[#A3BBE0]">
            Le 4 schermate di riferimento già applicate alla Console Live, allo smartphone OnePlus
            15 e al progetto Android 16 Jetpack Compose.
          </p>
        </div>

        <button
          type="button"
          onClick={onOpenLiveConsole}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-full bg-[#3B82F6] hover:bg-[#2563EB] text-white whitespace-nowrap shrink-0 cursor-pointer transition-colors"
        >
          <span>Apri Console Live</span>
          <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
        </button>
      </div>

      {/* Featured Selected Proposal (Portrait-optimized 2-column showcase) */}
      <section
        aria-label={`Proposta selezionata ${activeProposal.name}`}
        className="bg-white dark:bg-[#142646] rounded-[26px] overflow-hidden p-5 sm:p-6"
      >
        <div className="grid grid-cols-1 lg:grid-cols-[248px_1fr] gap-6 items-center">
          <button
            type="button"
            onClick={() => setZoomedProposal(activeProposal)}
            aria-label={`Ingrandisci Stile ${activeProposal.code} ${activeProposal.name}`}
            className="w-full flex items-center justify-center rounded-[22px] bg-[#0B1528] p-2.5 cursor-zoom-in ring-1 ring-[#22375C]/70 hover:ring-[#3B82F6] transition-all"
          >
            {!failedUrls[activeProposal.url] ? (
              <img
                src={activeProposal.url}
                alt={`Stile ${activeProposal.code} — ${activeProposal.name}`}
                referrerPolicy="no-referrer"
                onError={() =>
                  setFailedUrls((prev) => ({ ...prev, [activeProposal.url]: true }))
                }
                className="h-[410px] w-auto max-w-full object-contain rounded-[16px]"
              />
            ) : (
              <div className="h-[410px] w-full flex items-center justify-center text-sm text-[#93A9C8]">
                {activeProposal.name}
              </div>
            )}
          </button>

          <div className="space-y-4 min-w-0">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="space-y-1 min-w-0">
                <div className="flex items-center gap-2">
                  <p className="text-xs font-mono text-[#2563EB] dark:text-[#93C5FD]">
                    Schermata {activeProposal.code} / 0{SAPPHIRE_UI_PROPOSALS.length} · Stile 03 Nordic Sapphire
                  </p>
                  <span className="inline-flex items-center gap-1">
                    {activeProposal.swatches.map((hex) => (
                      <span
                        key={hex}
                        title={hex}
                        style={{ backgroundColor: hex }}
                        className="w-2.5 h-2.5 rounded-full border border-black/20 dark:border-white/25 inline-block"
                      />
                    ))}
                  </span>
                </div>
                <h2 className="text-lg sm:text-xl font-semibold text-[#0F1C2E] dark:text-[#F1F5F9] leading-snug">
                  {activeProposal.name}
                </h2>
                <p className="text-xs text-[#52698A] dark:text-[#A3BBE0]">
                  {activeProposal.styleTag}
                </p>
              </div>

              <button
                type="button"
                onClick={() => setZoomedProposal(activeProposal)}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-full bg-[#E3ECF9] dark:bg-[#1E3764] hover:bg-[#D5E4FA] dark:hover:bg-[#27467C] text-[#0F1C2E] dark:text-[#F1F5F9] whitespace-nowrap cursor-pointer transition-colors shrink-0"
              >
                <Expand className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Ingrandisci</span>
              </button>
            </div>

            <p className="text-xs sm:text-sm text-[#4B6384] dark:text-[#C7DDFE] leading-relaxed">
              {activeProposal.summary}
            </p>

            <div className="space-y-2.5">
              {activeProposal.highlights.map((item) => (
                <div
                  key={item}
                  className="px-3.5 py-2.5 rounded-[16px] bg-[#F0F5FC] dark:bg-[#0E1B33] text-xs text-[#0F1C2E] dark:text-[#DCE8F8] flex items-start gap-2.5"
                >
                  <CheckCircle2
                    className="w-4 h-4 text-[#2563EB] dark:text-[#60A5FA] shrink-0 mt-0.5"
                    aria-hidden="true"
                  />
                  <span>{item}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* 4 Dark Style 3 Screens Grid */}
      <div
        role="radiogroup"
        aria-label="Confronta le 4 schermate Stile 03 Nordic Sapphire per NextShield"
        className="grid grid-cols-1 sm:grid-cols-2 gap-4"
      >
        {SAPPHIRE_UI_PROPOSALS.map((proposal) => {
          const isSelected = proposal.id === activeProposal.id;
          return (
            <div
              key={proposal.id}
              className={`rounded-[26px] overflow-hidden flex flex-col bg-white dark:bg-[#142646] transition-colors ${
                isSelected ? 'ring-2 ring-[#3B82F6]' : ''
              }`}
            >
              <button
                type="button"
                role="radio"
                aria-checked={isSelected}
                onClick={() => handleChoose(proposal)}
                className="text-left flex-1 flex flex-col cursor-pointer"
              >
                <div className="px-4 pt-4 pb-3 flex items-start justify-between gap-2 w-full">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-[11px] font-semibold text-[#2563EB] dark:text-[#93C5FD]">
                        Schermata {proposal.code}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        {proposal.swatches.map((hex) => (
                          <span
                            key={hex}
                            title={hex}
                            style={{ backgroundColor: hex }}
                            className="w-2 h-2 rounded-full border border-black/20 dark:border-white/25 inline-block"
                          />
                        ))}
                      </span>
                    </div>
                    <h3 className="text-sm font-semibold text-[#0F1C2E] dark:text-[#F1F5F9] leading-snug mt-0.5">
                      {proposal.name}
                    </h3>
                  </div>
                  {isSelected && (
                    <CheckCircle2
                      className="w-4 h-4 text-[#3B82F6] dark:text-[#60A5FA] shrink-0 mt-0.5"
                      aria-hidden="true"
                    />
                  )}
                </div>

                <div className="px-4 pb-3 w-full">
                  <div className="w-full rounded-[18px] bg-[#0B1528] p-2 flex items-center justify-center">
                    {!failedUrls[proposal.url] ? (
                      <img
                        src={proposal.url}
                        alt={`Proposta ${proposal.code} — ${proposal.name}`}
                        referrerPolicy="no-referrer"
                        onError={() =>
                          setFailedUrls((prev) => ({ ...prev, [proposal.url]: true }))
                        }
                        className="h-[340px] w-auto max-w-full object-contain rounded-[14px]"
                      />
                    ) : (
                      <div className="h-[340px] w-full flex items-center justify-center text-xs text-[#93A9C8]">
                        {proposal.name}
                      </div>
                    )}
                  </div>
                </div>
              </button>

              <div className="px-4 py-3 bg-[#F0F5FC] dark:bg-[#0E1B33] flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => handleChoose(proposal)}
                  className={`text-xs font-semibold cursor-pointer ${
                    isSelected
                      ? 'text-[#2563EB] dark:text-[#93C5FD]'
                      : 'text-[#4B6384] dark:text-[#A3BBE0] hover:text-[#0F1C2E] dark:hover:text-white'
                  }`}
                >
                  {isSelected ? 'Mostrata su OnePlus 15' : 'Apri su OnePlus 15'}
                </button>
                <button
                  type="button"
                  onClick={() => setZoomedProposal(proposal)}
                  aria-label={`Ingrandisci Proposta ${proposal.code} ${proposal.name}`}
                  className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-white dark:bg-[#142646] text-xs font-medium text-[#4B6384] dark:text-[#C7DDFE] hover:text-[#0F1C2E] dark:hover:text-white cursor-pointer"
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
            className="max-w-3xl w-full bg-[#142646] rounded-[26px] overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 border-b border-[#22375C] flex items-center justify-between gap-3 text-xs text-white">
              <div className="flex items-center gap-2 min-w-0">
                <span className="font-mono text-[#93C5FD] shrink-0">
                  Proposta {zoomedProposal.code}
                </span>
                <span className="font-semibold truncate">{zoomedProposal.name}</span>
              </div>
              <button
                type="button"
                onClick={() => setZoomedProposal(null)}
                aria-label="Chiudi anteprima ingrandita"
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[#1E3764] hover:bg-[#27467C] font-semibold cursor-pointer shrink-0"
              >
                <X className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Chiudi</span>
              </button>
            </div>
            <div className="p-5 flex flex-col items-center gap-3 max-h-[86vh] overflow-auto bg-[#0B1528]">
              <img
                src={zoomedProposal.url}
                alt={`Proposta ${zoomedProposal.code} — ${zoomedProposal.name}`}
                referrerPolicy="no-referrer"
                className="max-h-[72vh] w-auto max-w-full rounded-[20px] object-contain"
              />
              <p className="text-xs text-[#C7DDFE] text-center max-w-xl leading-relaxed">
                {zoomedProposal.summary}
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
