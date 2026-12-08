import React, { useState } from 'react';
import { ArrowRight, CheckCircle2, Expand, X } from 'lucide-react';
import idea01StatsImg from '../assets/images/idea_01_stats_dashboard_1796731697379.jpg';
import idea02ProfilesImg from '../assets/images/idea_02_profiles_categories_1796731701293.jpg';
import idea03WifiAutoImg from '../assets/images/idea_03_wifi_automation_1796731704244.jpg';
import idea04WidgetsNotifImg from '../assets/images/idea_04_widgets_notification_1796731706634.jpg';
import idea05DnsPowerImg from '../assets/images/idea_05_dns_power_rules_1796731709775.jpg';

export type MockupConceptId = 'idea01' | 'idea02' | 'idea03' | 'idea04' | 'idea05';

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
    id: 'idea01',
    code: '01',
    name: 'Statistiche & Top Tracker',
    styleTag: 'Grafico orario · % Blocco · MB risparmiati · Classifica tracker',
    summary:
      'Dashboard analitica integrata in stile Nordic Sapphire con selettore Oggi / 7 giorni / 30 giorni, grafico orario Consentiti vs Bloccati, metriche di traffico (% Blocco, MB risparmiati, latenza DoH) e classifica dei domini più bloccati con sblocco rapido 1-tap.',
    highlights: [
      'Grafico orario blu/corallo con filtro Oggi, 7 giorni e 30 giorni',
      'KPI di impatto reale: % Blocco, MB risparmiati e latenza media DoH',
      'Classifica Top Tracker con barre di peso e pulsante 1-tap Consenti'
    ],
    url: idea01StatsImg
  },
  {
    id: 'idea02',
    code: '02',
    name: 'Profili Rapidi & Blocco Categorie',
    styleTag: 'Standard · Massima Privacy · Focus programmabile · Famiglia',
    summary:
      'Cambia livello di protezione con un solo tocco tra 4 profili preconfigurati (inclusa Modalità Focus con fascia oraria automatica) e interruttori dedicati per bloccare intere categorie: Telemetria OnePlus/ColorOS, Social, Pubblicità, Phishing/Malware, Crypto-miner e SafeSearch.',
    highlights: [
      '4 profili istantanei (Standard, Massima Privacy, Focus, Famiglia)',
      'Interruttore dedicato per la telemetria OEM OnePlus / ColorOS',
      'Blocco Social programmabile (es. TikTok/Instagram in orario lavoro)'
    ],
    url: idea02ProfilesImg
  },
  {
    id: 'idea03',
    code: '03',
    name: 'Automazione Wi-Fi di Casa (Pi-hole)',
    styleTag: 'Pausa automatica su Wi-Fi fidati · Riattivazione 5G · Sync al rientro',
    summary:
      'Riconosce automaticamente il Wi-Fi di casa dove hai già Pi-hole attivo: mette in pausa lo Scudo locale per risparmiare batteria e non fare doppio filtraggio, lo riattiva istantaneamente appena passi al 5G o a Wi-Fi esterni e sincronizza le liste dal Pi-hole al rientro.',
    highlights: [
      'Lista reti Wi-Fi fidate con pausa automatica quando sei sotto Pi-hole',
      'Riattivazione istantanea dello Scudo su 5G o Wi-Fi pubblici',
      'Auto-sync silenzioso delle liste Pi-hole appena rientri in casa'
    ],
    url: idea03WifiAutoImg
  },
  {
    id: 'idea04',
    code: '04',
    name: 'Widget Home Screen & Notifica Interattiva',
    styleTag: 'Widget 4×1 / 4×2 OnePlus 15 · Azioni rapide in tendina · Quick Tile',
    summary:
      'Controlla NextShield senza mai aprire l’app: widget Nordic Sapphire 4×1 e 4×2 sulla Home di OnePlus 15 con contatore bloccati e pulsante pausa, più tasti rapidi Pausa 15m / Pausa 1h / Spegni direttamente nella notifica persistente e nel pannello Impostazioni Rapide.',
    highlights: [
      'Widget Home 4×1 compatto e 4×2 con stato, contatore e pausa rapida',
      'Azioni dirette in notifica: Pausa 15m, Pausa 1h e Spegni Scudo',
      'Quick Tile dedicato nella tendina ColorOS 16 per pausa 1-tap'
    ],
    url: idea04WidgetsNotifImg
  },
  {
    id: 'idea05',
    code: '05',
    name: 'Redirect LAN, Wildcard & Backup Completo',
    styleTag: 'DNS locali (nas.casa) · Regole wildcard · Export .json · Test DoH',
    summary:
      'Strumenti avanzati per power-user: reindirizzamenti DNS locali per la tua LAN (es. nas.casa → 192.168.1.50, pihole.lan → 192.168.1.10), regole wildcard (*.tracker.com), backup/ripristino completo in un unico file .json e test integrato di sicurezza DoH / IPv6.',
    highlights: [
      'DNS Rewrites locali per accedere a NAS, Pi-hole e servizi LAN per nome',
      'Gestione regole Wildcard e Whitelist con ricerca immediata',
      'Export/Import completo .json e controllo sicurezza DNS/DoH/IPv6'
    ],
    url: idea05DnsPowerImg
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
            <span>5 Nuove Funzionalità Rootless</span>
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
            5 Nuove Idee per NextShield (Nordic Sapphire)
          </h1>
          <p className="text-xs sm:text-sm text-[#475D7C] dark:text-[#9FB4D1]">
            Cinque funzionalità ad alto impatto progettate per <strong>Android 16 / OnePlus 15</strong>{' '}
            senza root, già coerenti con il Layout 01 e i colori attuali dell’app.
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
        aria-label={`Idea selezionata ${activeProposal.name}`}
        className="bg-[#0B1528] border border-[#3B82F6]/60 rounded-2xl overflow-hidden text-[#F1F5F9]"
      >
        <div className="p-4 sm:p-5 border-b border-[#22375C] flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-0.5">
            <p className="text-[11px] font-mono text-[#60A5FA]">
              Idea {activeProposal.code} / 05 · {activeProposal.styleTag}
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
                alt={`Idea ${activeProposal.code} — ${activeProposal.name}`}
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

      {/* All 5 Feature Ideas Grid */}
      <div
        role="radiogroup"
        aria-label="Confronta tutte e 5 le nuove idee Nordic Sapphire per NextShield"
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
                      Idea {proposal.code}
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
                      alt={`Idea ${proposal.code} — ${proposal.name}`}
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
                  {isSelected ? 'Selezionata in alto' : 'Esplora idea'}
                </button>
                <button
                  type="button"
                  onClick={() => setZoomedProposal(proposal)}
                  aria-label={`Ingrandisci Idea ${proposal.code} ${proposal.name}`}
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
                  Idea {zoomedProposal.code}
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
                alt={`Idea ${zoomedProposal.code} — ${zoomedProposal.name}`}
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
