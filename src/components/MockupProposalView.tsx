import React, { useState } from 'react';
import { ArrowRight, CheckCircle2, Expand, X } from 'lucide-react';
import idea01VpnCoexistImg from '../assets/images/idea_vpn_coexistence_mode_1796835321478.jpg';
import idea02BrokenSiteImg from '../assets/images/idea_broken_site_debugger_1796835322981.jpg';
import idea03ListOptimizerImg from '../assets/images/idea_list_optimizer_ram_1796835324298.jpg';
import idea04CookieShieldImg from '../assets/images/idea_cookie_cosmetic_shield_1796835348290.jpg';
import idea05ColorOsShieldImg from '../assets/images/idea_coloros_telemetry_catalog_1796835327070.jpg';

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
    name: 'Coesistenza VPN (WireGuard, Tailscale & VPN Esterne)',
    styleTag: 'Zero conflitto slot VPN Android · Fallback automatico Proxy :8118 o DNS Privato DoT',
    summary:
      'Su Android senza root puoi tenere attiva una sola VPN alla volta: quando accendi WireGuard, Tailscale, Proton o Mullvad, NextShield rileva la VPN esterna e passa automaticamente al Proxy Loopback (:8118 + PAC) o al DNS Privato Android 16, riattivando lo scudo locale appena chiudi la VPN.',
    highlights: [
      'Rilevamento automatico di WireGuard, Tailscale, Proton VPN e Mullvad',
      'Passaggio istantaneo a Proxy Loopback :8118 o DNS Privato DoT senza perdere il blocco',
      'Ripristino automatico del tunnel VpnService NextShield alla chiusura della VPN esterna'
    ],
    url: idea01VpnCoexistImg,
    implemented: true
  },
  {
    id: 'idea02',
    code: '02',
    name: 'Diagnostica "Sito Rotto?" & Sblocco Intelligente (Diff DNS 15s)',
    styleTag: 'Finestra cattura 15s · Classifica probabili cause (Login/SSO/Pagamenti) · Prova & Salva',
    summary:
      'Quando un’app bancaria, un checkout o uno streaming non carica con liste aggressive, avvia una finestra di cattura di 15 secondi: NextShield isola solo i domini bloccati per quell’app, li ordina per probabilità di rottura (SSO, pagamenti, CDN) e ti permette di testarli e salvarli in Whitelist + coda Pi-hole in 1 tap.',
    highlights: [
      'Isola solo i domini bloccati negli ultimi 15 secondi per l’app in primo piano',
      'Punteggio intelligente tra domini funzionali (SSO, Stripe, CDN) e tracker puri',
      'Flusso Prova → Ha funzionato? → Salva in Whitelist + Pi-hole oppure Riblocca subito'
    ],
    url: idea02BrokenSiteImg,
    implemented: true
  },
  {
    id: 'idea03',
    code: '03',
    name: 'Ottimizzatore Liste: Duplicati, Conflitti & Impatto RAM',
    styleTag: 'Deduplica tra HaGeZi/OISD/Pi-hole · Risparmio RAM reale · Risoluzione conflitti',
    summary:
      'Analizza tutte le sorgenti attive per mostrare quanta sovrapposizione esiste (es. OISD vs HaGeZi vs AdAway Default), compatta l’indice in memoria rimuovendo i domini duplicati per ridurre l’impronta RAM e segnala eventuali conflitti tra Blacklist e Whitelist.',
    highlights: [
      'Analisi sovrapposizione per singola lista con percentuale di domini unici vs duplicati',
      'Compattazione indice in memoria con riduzione misurabile della RAM su OnePlus 15',
      'Risoluzione automatica dei conflitti Blacklist vs Whitelist con report trasparente'
    ],
    url: idea03ListOptimizerImg,
    implemented: true
  },
  {
    id: 'idea04',
    code: '04',
    name: 'Scudo Anti-Cookie GDPR & Filtro Cosmetico (Proxy :8118)',
    styleTag: 'Rimozione popup cookie · Collasso spazi vuoti · Blocco "Apri in App" e auto-play',
    summary:
      'Completa il blocco DNS eliminando ciò che il solo DNS non può toccare: nasconde i banner Cookie GDPR ripetitivi, collassa i riquadri bianchi lasciati dagli annunci bloccati e blocca i popup "Apri nell’app" tramite il motore cosmetico Proxy :8118 e liste dedicate.',
    highlights: [
      'Interruttori separati per Cookie GDPR, spazi pubblicitari vuoti e popup Apri in App',
      'Supporto liste Fanboy Annoyances, Cookie Shield EU ed EasyList IT',
      'Contatore in tempo reale dei popup e degli elementi cosmetici rimossi'
    ],
    url: idea04CookieShieldImg,
    implemented: true
  },
  {
    id: 'idea05',
    code: '05',
    name: 'Scudo Telemetria OnePlus 15 · Catalogo Moduli ColorOS 16',
    styleTag: 'Moduli sistema OPPO/HeyTap granulari · Semaforo Sicuro/Protetto · OTA & 5G intatti',
    summary:
      'Un pannello su misura per OnePlus 15 con ColorOS 16 che separa la telemetria di sistema in moduli sicuri attivabili uno per uno (HeyTap Analytics, App Market Ads, Global Search/Shelf, Crash Log OPPO) blindando invece in sola-lettura gli endpoint critici (OTA, Wallet NFC, VoLTE/5G).',
    highlights: [
      'Moduli ColorOS 16 dedicati con semaforo di sicurezza (Sicuro · Consigliato · Protetto)',
      'Blocca pubblicità e tracciamento HeyTap, App Market, Global Search e Shelf',
      'Protezione bloccata contro errori su Aggiornamenti OTA, Wallet NFC e VoLTE 5G'
    ],
    url: idea05ColorOsShieldImg,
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
            <span>NextShield · Palette Nordic Sapphire</span>
            <span aria-hidden="true">·</span>
            <span>5 Moduli Rootless Attivi</span>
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
            Galleria Funzioni NextShield (Nordic Sapphire)
          </h1>
          <p className="text-sm text-[#4B6384] dark:text-[#A3BBE0]">
            Tutte e cinque le funzioni rootless per <strong>Android 16 / OnePlus 15</strong> sono
            già integrate nella Console Live e nel progetto Kotlin.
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

      {/* Large Featured Preview of Selected Module */}
      <section
        aria-label={`Modulo selezionato ${activeProposal.name}`}
        className="bg-white dark:bg-[#142646] rounded-[26px] overflow-hidden"
      >
        <div className="p-5 sm:p-6 pb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-1">
            <p className="text-xs font-mono text-[#2563EB] dark:text-[#93C5FD]">
              Modulo {activeProposal.code} / 05 · {activeProposal.styleTag}
            </p>
            <h2 className="text-base font-semibold text-[#0F1C2E] dark:text-[#F1F5F9]">
              {activeProposal.name}
            </h2>
          </div>

          <button
            type="button"
            onClick={() => setZoomedProposal(activeProposal)}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-full bg-[#E3ECF9] dark:bg-[#1E3764] hover:bg-[#D5E4FA] dark:hover:bg-[#27467C] text-[#0F1C2E] dark:text-[#F1F5F9] whitespace-nowrap cursor-pointer transition-colors"
          >
            <Expand className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Ingrandisci</span>
          </button>
        </div>

        <div className="px-5 sm:px-6 pb-6 space-y-4">
          <button
            type="button"
            onClick={() => setZoomedProposal(activeProposal)}
            className="w-full block rounded-[20px] overflow-hidden bg-[#0B1528] cursor-zoom-in"
          >
            {!failedUrls[activeProposal.url] ? (
              <img
                src={activeProposal.url}
                alt={`Modulo ${activeProposal.code} — ${activeProposal.name}`}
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

          <p className="text-xs sm:text-sm text-[#4B6384] dark:text-[#A3BBE0] leading-relaxed">
            {activeProposal.summary}
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {activeProposal.highlights.map((item) => (
              <div
                key={item}
                className="px-3.5 py-3 rounded-[18px] bg-[#F0F5FC] dark:bg-[#0E1B33] text-xs text-[#0F1C2E] dark:text-[#DCE8F8] flex items-start gap-2"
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
      </section>

      {/* All 5 Feature Modules Grid */}
      <div
        role="radiogroup"
        aria-label="Confronta tutti e 5 i moduli Nordic Sapphire di NextShield"
        className="grid grid-cols-1 lg:grid-cols-2 gap-4"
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
                <div className="px-5 pt-5 pb-3 flex items-start justify-between gap-2 w-full">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-[11px] font-semibold text-[#2563EB] dark:text-[#93C5FD]">
                        Modulo {proposal.code}
                      </span>
                      {proposal.implemented && (
                        <span className="text-[10.5px] font-semibold text-[#047857] dark:text-[#6EE7B7]">
                          · Attivo
                        </span>
                      )}
                    </div>
                    <h3 className="text-sm font-semibold text-[#0F1C2E] dark:text-[#F1F5F9] leading-snug mt-0.5">
                      {proposal.name}
                    </h3>
                    <p className="text-[11px] text-[#52698A] dark:text-[#A3BBE0] mt-0.5 leading-snug">
                      {proposal.styleTag}
                    </p>
                  </div>
                  {isSelected && (
                    <CheckCircle2
                      className="w-4 h-4 text-[#3B82F6] dark:text-[#60A5FA] shrink-0 mt-0.5"
                      aria-hidden="true"
                    />
                  )}
                </div>

                <div className="px-4 pb-3 w-full">
                  {!failedUrls[proposal.url] ? (
                    <img
                      src={proposal.url}
                      alt={`Modulo ${proposal.code} — ${proposal.name}`}
                      referrerPolicy="no-referrer"
                      onError={() =>
                        setFailedUrls((prev) => ({ ...prev, [proposal.url]: true }))
                      }
                      className="w-full aspect-[4/3] object-cover rounded-[18px] bg-[#0B1528]"
                    />
                  ) : (
                    <div className="w-full aspect-[4/3] flex items-center justify-center text-xs text-[#93A9C8] bg-[#0B1528] rounded-[18px]">
                      {proposal.name}
                    </div>
                  )}
                </div>
              </button>

              <div className="px-5 py-3 bg-[#F0F5FC] dark:bg-[#0E1B33] flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => handleChoose(proposal)}
                  className={`text-xs font-semibold cursor-pointer ${
                    isSelected
                      ? 'text-[#2563EB] dark:text-[#93C5FD]'
                      : 'text-[#4B6384] dark:text-[#A3BBE0] hover:text-[#0F1C2E] dark:hover:text-white'
                  }`}
                >
                  {isSelected ? 'Selezionato in alto' : 'Seleziona anteprima'}
                </button>
                <button
                  type="button"
                  onClick={() => setZoomedProposal(proposal)}
                  aria-label={`Ingrandisci Modulo ${proposal.code} ${proposal.name}`}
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
            className="max-w-5xl w-full bg-[#142646] rounded-[26px] overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 border-b border-[#22375C] flex items-center justify-between gap-3 text-xs text-white">
              <div className="flex items-center gap-2 min-w-0">
                <span className="font-mono text-[#93C5FD] shrink-0">
                  Modulo {zoomedProposal.code}
                </span>
                <span className="font-semibold truncate">{zoomedProposal.name}</span>
                <span className="text-[#A3BBE0] hidden sm:inline truncate">
                  · {zoomedProposal.styleTag}
                </span>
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
                alt={`Modulo ${zoomedProposal.code} — ${zoomedProposal.name}`}
                referrerPolicy="no-referrer"
                className="max-h-[72vh] w-auto max-w-full rounded-[20px]"
              />
              <p className="text-xs text-[#C7DDFE] text-center max-w-2xl">
                {zoomedProposal.summary}
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
