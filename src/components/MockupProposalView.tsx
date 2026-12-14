import React, { useState } from 'react';
import { ArrowRight, CheckCircle2, Expand, Sparkles, X } from 'lucide-react';
import idea01AiSpiegaImg from '../assets/images/mockup_ai_spiega_1797235297946.jpg';
import idea02AiRiparaImg from '../assets/images/mockup_ai_ripara_1797235302059.jpg';
import idea03AiPhishingImg from '../assets/images/mockup_ai_phishing_1797235303315.jpg';
import idea04AiRegoleImg from '../assets/images/mockup_ai_regole_v2_1797235323798.jpg';
import idea05AiDigestImg from '../assets/images/mockup_ai_digest_1797235305042.jpg';

export type MockupConceptId = 'idea01' | 'idea02' | 'idea03' | 'idea04' | 'idea05';

export interface MockupProposalSpec {
  id: MockupConceptId;
  code: string;
  name: string;
  styleTag: string;
  summary: string;
  highlights: string[];
  url: string;
  implemented?: boolean;
}

export const NORDIC_SAPPHIRE_SWATCHES = ['#0B1528', '#142646', '#3B82F6', '#C7DDFE', '#FB7185'];

export const SAPPHIRE_UI_PROPOSALS: MockupProposalSpec[] = [
  {
    id: 'idea01',
    code: '01',
    name: 'AI Spiega-Dominio & Verdetto 1 Tap («Cos’è questo host?»)',
    styleTag: 'Analisi AI on-demand · Rischio rottura 0–100% · Blocca Ora o Consenti 5m',
    summary:
      'Quando nel log DNS o in Pi-hole vedi un dominio criptico, l’AI ti spiega in 2 righe chiare a chi appartiene, se è un tracker puro o un host tecnico necessario all’app e ti propone direttamente Blocca Ora o Consenti 5m.',
    highlights: [
      'Spiegazione immediata in italiano su singolo dominio (nessun invio automatico dei log completi)',
      'Indice «Rischio Rottura» per capire subito se il blocco influisce su login, feed o notifiche',
      'Azioni dirette in 1 tap (Blocca Ora / Consenti 5m) sincronizzabili anche con Pi-hole'
    ],
    url: idea01AiSpiegaImg,
    implemented: true
  },
  {
    id: 'idea02',
    code: '02',
    name: 'AI Ripara-App & Sito Rotto (Diagnosi Automatica Diff 15s)',
    styleTag: 'Analisi ultimi 15s di blocchi · Isola 1 dominio tecnico · Scarta i veri tracker',
    summary:
      'Se un checkout, un video o un’app non carica, premi un tasto: l’AI legge gli ultimi 15 secondi di query bloccate, individua l’unico dominio tecnico colpevole scartando i veri tracker e crea una whitelist chirurgica in 1 tap.',
    highlights: [
      'Analizza in blocco gli ultimi domini fermati sull’app aperta e identifica la causa esatta',
      'Mantiene bloccati tutti i tracker pubblicitari (Adjust, Criteo, Pixel) mentre sblocca il solo CDN/gateway',
      'Whitelist chirurgica applicabile in 1 tap senza mai spegnere lo scudo DNS'
    ],
    url: idea02AiRiparaImg,
    implemented: true
  },
  {
    id: 'idea03',
    code: '03',
    name: 'AI Anti-Truffa SMS, Link & Screenshot (Phishing Contestuale)',
    styleTag: 'Analisi multimodale SMS/WhatsApp · Smaschera urgenze false · Blocco Telefono + Pi-hole',
    summary:
      'Incolla un link o condividi lo screenshot di un SMS/WhatsApp sospetto (es. falso pacco Poste o falso blocco carta): l’AI legge testo, URL e segnali di ingegneria sociale, dà un verdetto chiaro e blocca subito il dominio truffa su smartphone e Pi-hole.',
    highlights: [
      'Legge screenshot di SMS, WhatsApp ed email sospette per smascherare truffe e falsi corrieri/banche',
      'Spiega punto per punto perché il messaggio è pericoloso (NRD recente, urgenza falsa, modulo clone)',
      'Pulsante diretto «Blocca su Telefono & Pi-hole» per mettere al sicuro tutta la rete di casa'
    ],
    url: idea03AiPhishingImg,
    implemented: true
  },
  {
    id: 'idea04',
    code: '04',
    name: 'AI Regole Smart in Italiano Naturale → Filtri DNS & Pi-hole',
    styleTag: 'Prompt in italiano · Genera regole Adblock/Pi-hole · Fasce orarie & sync 1 tap',
    summary:
      'Scrivi semplicemente cosa vuoi bloccare in italiano naturale (es. «Blocca Reels e Shorts dopo le 22 ma lascia attivi i video normali e WhatsApp»): l’AI genera il pacchetto preciso di regole DNS pronte da attivare e inviare anche a Pi-hole v6.',
    highlights: [
      'Traduce richieste in linguaggio naturale in regole DNS/Adblock pulite e già verificate',
      'Mostra l’anteprima esatta di ogni blocco/eccezione prima di applicare qualsiasi modifica',
      'Switch diretto per sincronizzare le nuove regole anche sul Pi-hole di casa'
    ],
    url: idea04AiRegoleImg,
    implemented: true
  },
  {
    id: 'idea05',
    code: '05',
    name: 'AI Digest Privacy Settimanale & Ottimizzatore Liste',
    styleTag: 'Report settimanale A+ · Anomalie app · Rimozione duplicati & risparmio RAM in 1 tap',
    summary:
      'Ogni settimana l’AI trasforma le tue statistiche in un briefing di 3 righe chiare: ti avvisa se un’app ha raddoppiato i ping notturni, individua liste ridondanti che consumano RAM e prepara un piano di ottimizzazione da applicare in 1 tap.',
    highlights: [
      'Riepilogo esecutivo chiaro con voto settimanale e avvisi sui picchi anomali delle singole app',
      'Individua duplicati e liste ridondanti riducendo RAM usata senza scendere sotto il 97% di blocco',
      'Piano di ottimizzazione applicabile con un solo tap direttamente dalla schermata'
    ],
    url: idea05AiDigestImg,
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
          <div className="flex flex-wrap items-center gap-2 text-xs text-[#52698A] dark:text-[#A3BBE0]">
            <span className="inline-flex items-center gap-1 font-semibold text-[#2563EB] dark:text-[#93C5FD]">
              <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
              <span>5 Nuove Proposte Inedite</span>
            </span>
            <span aria-hidden="true">·</span>
            <span>Nordic Sapphire · Android 16 / OnePlus 15</span>
            <span aria-hidden="true">·</span>
            <span className="inline-flex items-center gap-1">
              {NORDIC_SAPPHIRE_SWATCHES.map((hex) => (
                <span
                  key={hex}
                  title={hex}
                  style={{ backgroundColor: hex }}
                  className="w-2.5 h-2.5 rounded-full border border-black/15 dark:border-white/25 inline-block"
                />
              ))}
            </span>
          </div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#0F1C2E] dark:text-[#F1F5F9]">
            Proposte Mockup NextShield (01 – 05)
          </h1>
          <p className="text-sm text-[#4B6384] dark:text-[#A3BBE0]">
            Clicca su una card per vederla in anteprima sullo smartphone OnePlus 15 qui a destra o
            ingrandirla a schermo intero. Dimmi poi quali numeri vuoi implementare.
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
            aria-label={`Ingrandisci Proposta ${activeProposal.code} ${activeProposal.name}`}
            className="w-full flex items-center justify-center rounded-[22px] bg-[#0B1528] p-2.5 cursor-zoom-in ring-1 ring-[#22375C]/70 hover:ring-[#3B82F6] transition-all"
          >
            {!failedUrls[activeProposal.url] ? (
              <img
                src={activeProposal.url}
                alt={`Proposta ${activeProposal.code} — ${activeProposal.name}`}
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
                <p className="text-xs font-mono text-[#2563EB] dark:text-[#93C5FD]">
                  Proposta {activeProposal.code} / 05 ·{' '}
                  {activeProposal.implemented ? 'Attiva in Console Live' : 'Da approvare'}
                </p>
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

      {/* All 5 New Proposals Grid */}
      <div
        role="radiogroup"
        aria-label="Confronta tutte e 5 le nuove proposte mockup per NextShield"
        className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4"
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
                        Proposta {proposal.code}
                      </span>
                      {proposal.implemented ? (
                        <span className="text-[10.5px] font-semibold text-[#047857] dark:text-[#6EE7B7]">
                          · Attiva
                        </span>
                      ) : (
                        <span className="text-[10.5px] font-semibold text-[#0284C7] dark:text-[#7DD3FC]">
                          · Nuova
                        </span>
                      )}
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
