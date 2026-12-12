import React, { useState } from 'react';
import { ArrowRight, CheckCircle2, Expand, Sparkles, X } from 'lucide-react';
import idea01GeoShieldImg from '../assets/images/mockup_geoshield_dns_radar_1797068500365.jpg';
import idea02InAppBrowserImg from '../assets/images/mockup_inapp_browser_shield_1797068502379.jpg';
import idea03CheckoutShieldImg from '../assets/images/mockup_checkout_antiskimmer_v2_1797068528224.jpg';
import idea04HotspotGigaImg from '../assets/images/mockup_hotspot_giga_v2_1797068529013.jpg';
import idea05SmartTvPiHoleImg from '../assets/images/mockup_smarttv_iot_pihole_shield_1797068508040.jpg';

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
    name: 'Geo-Shield DNS & Paesi Server (Blocco Telemetria Extra-UE)',
    styleTag: 'Mappa Paesi UE / USA / Extra-UE · Blocco telemetria CN/RU/SG · CDN protetti',
    summary:
      'Ti mostra in tempo reale verso quali aree geografiche inviano dati le tue app (Europa/Italia, USA, Extra-UE) e ti permette di bloccare in 1 tap la telemetria OEM e i server di raccolta dati fuori dall’Unione Europea senza rompere i CDN legittimi.',
    highlights: [
      'Ripartizione live del traffico DNS per area geografica (UE, USA, Extra-UE) con mappa visiva',
      'Switch dedicato per bloccare telemetria OEM e analytics verso server extra-UE (CN / RU / SG)',
      'Salvaguardia automatica dei CDN globali per non rallentare app e navigazione'
    ],
    url: idea01GeoShieldImg,
    implemented: false
  },
  {
    id: 'idea02',
    code: '02',
    name: 'Scudo In-App Browser (Instagram · TikTok · X · LinkedIn)',
    styleTag: 'WebView Social · Blocco JS injection · Meta IAB · TikTok · X · LinkedIn',
    summary:
      'Quando apri un link dentro Instagram, TikTok, X o LinkedIn, il loro browser interno inietta script che tracciano tap e pagine lette: NextShield blocca gli endpoint di iniezione WebView per singola app e ti guida ad aprire sempre in Chrome/Brave.',
    highlights: [
      'Contatore giornaliero degli script in-app neutralizzati nei WebView di Instagram, TikTok, X e LinkedIn',
      'Switch separati per ogni browser interno social senza compromettere feed o messaggi diretti',
      'Checklist rapida ColorOS 16 per forzare l’apertura dei link nel browser esterno predefinito'
    ],
    url: idea02InAppBrowserImg,
    implemented: false
  },
  {
    id: 'idea03',
    code: '03',
    name: 'Checkout Pulito & Anti-Skimmer (Anti Session-Replay)',
    styleTag: 'Hotjar · Clarity · FullStory · LogRocket · Magecart · Whitelist 3DS/PayPal',
    summary:
      'Molti e-commerce caricano registratori di schermo (Hotjar, Microsoft Clarity, FullStory, Mouseflow) o script terze parti vulnerabili a skimming mentre inserisci carta e indirizzo: questo scudo li blocca proteggendo i gateway Nexi, Stripe e PayPal.',
    highlights: [
      'Blocca i 6 principali motori di session-replay (Hotjar, Clarity, FullStory, LogRocket, Mouseflow, Smartlook)',
      'Feed dedicato Anti-Skimmer Magecart contro script malevoli nei moduli checkout',
      'Whitelist automatica pagamenti 3DS (Nexi, Stripe, PayPal) per completare sempre gli acquisti'
    ],
    url: idea03CheckoutShieldImg,
    implemented: false
  },
  {
    id: 'idea04',
    code: '04',
    name: 'Hotspot 5G Pulito (Risparmio Giga & Telemetria PC/Tablet)',
    styleTag: 'Protezione tethering · Blocco telemetria Windows/macOS · Contatore MB 5G risparmiati',
    summary:
      'Quando usi l’Hotspot del OnePlus 15 per collegare laptop o tablet, Windows e macOS bruciano Giga in telemetria e aggiornamenti silenziosi: attiva il profilo Hotspot Pulito per filtrare annunci, tracker e ping OS risparmiando dati 5G.',
    highlights: [
      'Stima in tempo reale dei MB 5G risparmiati e dei dispositivi collegati (Laptop, Tablet, Ospiti)',
      'Switch dedicati per telemetria Windows/macOS, annunci hotspot e download background',
      'Profilo rapido «Modalità Risparmio Giga» pensato per viaggi e connessioni mobili a consumo'
    ],
    url: idea04HotspotGigaImg,
    implemented: false
  },
  {
    id: 'idea05',
    code: '05',
    name: 'Scudo Smart TV & IoT via Pi-hole LAN (Salotto)',
    styleTag: 'Samsung Tizen ACR · LG WebOS · Android/Google TV · Prese Smart IoT · Pi-hole v6',
    summary:
      'Usa la connessione al tuo Pi-hole v6 domestico per schermare anche il salotto: blocca in 1 tap lo spionaggio ACR (riconoscimento contenuti a schermo) di Smart TV Samsung/LG/Google TV e la telemetria delle prese smart IoT.',
    highlights: [
      'Preset pronti per marca: Samsung Tizen ACR, LG WebOS, Android/Google TV Ads e IoT Extra-UE',
      'Contatore dedicato dei ping TV/IoT bloccati sulla rete LAN di casa tramite Pi-hole v6',
      'Pulsante «Applica Regole al Gruppo Salotto» per sincronizzare senza toccare il profilo smartphone'
    ],
    url: idea05SmartTvPiHoleImg,
    implemented: false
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
