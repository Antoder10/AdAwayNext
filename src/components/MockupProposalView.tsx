import React, { useState } from 'react';
import { ArrowRight, CheckCircle2, Expand, Sparkles, X } from 'lucide-react';
import idea01SelfHealingImg from '../assets/images/mockup_self_healing_dns_1796940660900.jpg';
import idea02AutopilotContextImg from '../assets/images/mockup_autopilot_context_1796940664374.jpg';
import idea03EmailClipboardImg from '../assets/images/mockup_email_clipboard_guardian_1796940669366.jpg';
import idea04FamilyQrZeroScamImg from '../assets/images/mockup_family_qr_zero_scam_1796940671108.jpg';
import idea05AppPrivacyXrayImg from '../assets/images/mockup_app_privacy_xray_1796940677143.jpg';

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
    name: 'Auto-Guarisci App ("Smart Self-Healing DNS")',
    styleTag: 'Ripara app/siti rotti in 1 tap · Mai più spegnere lo scudo · Bypass chirurgico 10m',
    summary:
      'Risolve il problema #1 di ogni adblocker: quando un sito bancario, un login SPID o uno streaming non carica, tocchi «Ripara App in 1 Tap». NextShield isola solo il dominio essenziale (auth/3DS/CDN), lo sblocca per 10 minuti lasciando bloccati tutti i tracker e, se funziona, salva l’eccezione solo per quell’app.',
    highlights: [
      'Grafo locale integrato di dipendenze critiche (SPID/CIE, 3DS bancario, pagamenti, Captcha)',
      'Sblocco chirurgico di 10 minuti: i 14+ tracker pubblicitari restano completamente bloccati',
      'Conferma semplice «Funziona adesso? Sì, salva eccezione» senza mai dover leggere log DNS'
    ],
    url: idea01SelfHealingImg,
    implemented: true
  },
  {
    id: 'idea02',
    code: '02',
    name: 'Autopilot Contesto ("Casa · Viaggio · Banca · Notte")',
    styleTag: 'Zero interruttori manuali · Adattamento automatico · Captive Portal 90s + DoQ',
    summary:
      'Sostituisce decine di opzioni con un unico pilota automatico intelligente: a Casa delega al Pi-hole (0,2% batteria); in Viaggio su Wi-Fi pubblico sblocca il Captive Portal per 90s e forza DoQ cifrato; su app Bancarie massimizza l’integrità; di Notte silenzia tracker e distrazioni fino al mattino.',
    highlights: [
      '4 profili automatici in 1 tap o attivati dal contesto (Wi-Fi di casa, Wi-Fi aperto, orario, app)',
      'Gestione trasparente di hotel/aeroporti/treni con pausa mirata 90s che si richiude da sola',
      'Zero attrito quotidiano: lo imposti una volta e NextShield fa la scelta giusta al posto tuo'
    ],
    url: idea02AutopilotContextImg,
    implemented: false
  },
  {
    id: 'idea03',
    code: '03',
    name: 'Scudo Pixel Email & Appunti ("Zero-Tracking Guardian")',
    styleTag: 'Stop pixel spia 1×1 nelle email · Pulizia link copiati · Anti-Phishing istantaneo',
    summary:
      'Estende la privacy oltre le app e il browser: blocca a livello DNS i pixel invisibili 1×1 usati da newsletter ed email (Mailtrack, HubSpot, SendGrid) per sapere quando e da dove le apri, e rimuove automaticamente parametri traccianti (utm, fbclid, igsh) con controllo anti-phishing sui link copiati.',
    highlights: [
      'Blocco invisibile dei tracker di apertura email (ora, dispositivo e città mai più esposti)',
      'Pulizia automatica + verifica Anti-Phishing NRD prima che un link esca dagli appunti',
      'Riepilogo chiaro di pixel neutralizzati e parametri rimossi senza rallentare Gmail/Outlook'
    ],
    url: idea03EmailClipboardImg,
    implemented: true
  },
  {
    id: 'idea04',
    code: '04',
    name: 'Modalità «Zero-Truffe» & Clone QR Cifrato (Famiglia)',
    styleTag: 'Configura un altro telefono in 10s · AES-256 offline · UI 1-tasto per genitori',
    summary:
      'Porta la tua configurazione perfetta su un altro smartphone in 10 secondi senza cloud né account: genera un QR cifrato localmente (AES-256) con liste, banche fidate e scudo Anti-Phishing, e attiva la Modalità Semplice «Zero-Truffe» pensata per genitori o familiari (un solo grande scudo verde, impostazioni protette).',
    highlights: [
      'Clonazione istantanea via QR offline cifrato: zero server esterni, zero registrazioni',
      'Modalità Semplice «Zero-Truffe» con 1 solo pulsante e difesa massima contro truffe SMS/WhatsApp',
      'Preset pronti Famiglia: Genitori (Anti-Truffa), Bambini (SafeSearch & no-adult) e Standard'
    ],
    url: idea04FamilyQrZeroScamImg,
    implemented: true
  },
  {
    id: 'idea05',
    code: '05',
    name: 'Raggi X Privacy App & Attività Schermo Spento',
    styleTag: 'Voto Privacy A+–F · Ping notturni 00:00–06:00 · Controllo Scudo / Wi-Fi / Offline',
    summary:
      'Trasforma dati tecnici incomprensibili in trasparenza immediata: mostra quali app trasmettono dati di notte mentre dormi (00:00–06:00), assegna un voto privacy chiaro da A+ a F per ogni app e ti permette in un tap di metterla in «Scudo», «Solo Wi-Fi» o «Offline Totale» (perfetto per giochi pieni di pubblicità).',
    highlights: [
      'Timeline notturna «Attività a Schermo Spento» per scoprire subito le app che spiano in background',
      'Voto Privacy A+–F leggibile da chiunque con numero di tracker e ping notturni bloccati',
      'Selettore rapido a 3 stati per singola app: Scudo DNS, Solo Wi-Fi (risparmio 5G) o Offline Totale'
    ],
    url: idea05AppPrivacyXrayImg,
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
