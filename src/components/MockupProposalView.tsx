import React, { useState } from 'react';
import { ArrowRight, CheckCircle2, Expand, Sparkles, X } from 'lucide-react';
import idea01AppSentinelImg from '../assets/images/new_idea_app_sentinel_1796854870707.jpg';
import idea02LeakTestImg from '../assets/images/new_idea_leak_test_1796854872952.jpg';
import idea03RegexSandboxImg from '../assets/images/new_idea_regex_sandbox_1796854873953.jpg';
import idea04ForensicExportImg from '../assets/images/new_idea_forensic_export_1796854878273.jpg';
import idea05BurstAlertImg from '../assets/images/new_idea_burst_alert_1796854878110.jpg';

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
    name: 'Sentinel Nuove App (Monitor 24h al 1° Avvio)',
    styleTag: 'Rileva app appena installate · Profilo tracker in 24h · Azione rapida Split Tunnel o Blocco',
    summary:
      'Ogni volta che installi una nuova app sul OnePlus 15, NextShield la mette sotto osservazione automatica per le prime 24 ore: conta quanti SDK pubblicitari, broker di dati e domini contatta al primo avvio e ti propone in un tap di blindarla o aggiungerla allo Split Tunnel.',
    highlights: [
      'Scheda automatica per ogni nuova app installata con contatore tracker 24h',
      'Classificazione immediata degli SDK contattati (Ads, Analytics, Profilazione)',
      'Bottoni rapidi: Blocca tracker dell’app, Consenti o Escludi da Split Tunnel'
    ],
    url: idea01AppSentinelImg,
    implemented: true
  },
  {
    id: 'idea02',
    code: '02',
    name: 'Test Leak DNS, IPv6 & Bypass Browser (Chrome/Brave)',
    styleTag: 'Verifica fughe IPv6 & DoH nascosto · Controlla bypass Chrome/Brave · Punteggio Tenuta',
    summary:
      'Molti browser (Chrome, Brave, Edge) attivano il proprio DNS-over-HTTPS interno o usano IPv6/QUIC scavalcando il filtro locale. Questa diagnostica verifica in 1 tap se ci sono perdite DNS/IPv6 o bypass attivi e ti guida a chiuderli su Android 16 / ColorOS 16.',
    highlights: [
      'Test simultaneo di Leak DNS IPv4/IPv6, DoH interno dei browser e porte UDP 443',
      'Semaforo chiaro per singolo controllo (Protetto / Leak Rilevato) con punteggio finale',
      'Guida rapida in 1 tap per disattivare il bypass "DNS Sicuro" in Chrome e Brave'
    ],
    url: idea02LeakTestImg,
    implemented: true
  },
  {
    id: 'idea03',
    code: '03',
    name: 'Regole RegEx & Sandbox Live (Compatibili Pi-hole v6)',
    styleTag: 'Editor espressioni regolari · Test istantaneo su domini reali · Sync diretto con Pi-hole v6',
    summary:
      'Oltre alle liste statiche e alle wildcard semplici, ti permette di creare e testare espressioni regolari (es. `^ad[0-9]+\\..*` o sottodomini dinamici) con una Sandbox istantanea che mostra subito quali domini recenti verrebbero bloccati, sincronizzandole poi 1:1 con Pi-hole v6.',
    highlights: [
      'Sandbox live: scrivi una RegEx e vedi subito il match verde/rosso su domini di test',
      'Preset pronti all’uso per domini generati algoritmicamente, telemetria e tracker smart TV',
      'Sincronizzazione bidirezionale compatibile con le RegEx native di Pi-hole v6'
    ],
    url: idea03RegexSandboxImg,
    implemented: false
  },
  {
    id: 'idea04',
    code: '04',
    name: 'Esporta Log Forensi & Liste Hosts (.csv / .txt / .json)',
    styleTag: 'Export filtrato per app/periodo · Formati CSV, Hosts e JSON · Condivisione o analisi PC',
    summary:
      'Trasforma il registro DNS di NextShield in uno strumento di analisi serio: filtra per singola app, solo domini bloccati o finestra temporale ed esporta in un tap un file pulito `.csv` (per Excel), `.txt` (formato hosts/Pi-hole) o `.json` per condividerlo o archiviarlo.',
    highlights: [
      'Selettore formato immediato: CSV tabellare, lista Hosts standard o JSON strutturato',
      'Filtri pre-esportazione per app specifica, verdetto (Bloccati/Consentiti) e intervallo ore',
      'Anteprima in chiaro delle prime righe + condivisione nativa Android Share Sheet'
    ],
    url: idea04ForensicExportImg,
    implemented: false
  },
  {
    id: 'idea05',
    code: '05',
    name: 'Allarme Picchi & Loop Batteria ("Tracker Burst Alert")',
    styleTag: 'Rileva app bloccate in loop di retry · Risparmia batteria 5G · Sospensione intelligente',
    summary:
      'Quando blocchi un tracker aggressivo, alcune app entrano in un loop frenetico di centinaia di richieste al minuto che prosciugano la batteria e scaldano il telefono. NextShield intercetta i picchi anomali, segnala l’app colpevole e propone la risposta anti-loop (NXDOMAIN/Null/Throttle).',
    highlights: [
      'Rilevamento automatico di tempeste DNS (>60 retry/min dalla stessa app in background)',
      'Grafico picchi in tempo reale con stima dell’impatto batteria evitato su OnePlus 15',
      'Rimedio in 1 tap: risposta anti-loop dedicata o pausa temporanea selettiva'
    ],
    url: idea05BurstAlertImg,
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
