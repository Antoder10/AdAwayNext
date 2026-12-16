import React, { useMemo, useState } from 'react';
import { Cpu, ShieldCheck, Terminal } from 'lucide-react';
import { evaluateProDnsPipeline } from '../engine/shieldProEngine';
import type { AdAwayConfig, ProDnsEngineSettings } from '../engine/types';

interface ProDnsEngineCardProps {
  config: AdAwayConfig;
  onUpdateProDns: (patch: Partial<ProDnsEngineSettings>) => void;
}

const PRO_DNS_TEST_PRESETS: Array<{ label: string; value: string; qType: 'A' | 'AAAA' | 'HTTPS' }> = [
  { label: 'Bypass DoH (dns.google)', value: 'dns.google', qType: 'A' },
  { label: 'SDK Mobile (AppLovin)', value: 'd.applovin.com', qType: 'A' },
  { label: 'Canary DoH (RFC 9462)', value: 'use-application-dns.net', qType: 'A' },
  { label: 'CNAME Multi-Hop', value: 'metrics.corriere.it', qType: 'A' },
  { label: 'HTTPS Type 65 QUIC', value: 'googleads.g.doubleclick.net', qType: 'HTTPS' },
  { label: 'Adblock ||domain^', value: '||ads.sofascore.com^', qType: 'A' },
  { label: 'Eccezione @@||', value: '@@||api.sofascore.com^', qType: 'A' }
];

export const ProDnsEngineCard: React.FC<ProDnsEngineCardProps> = ({
  config,
  onUpdateProDns
}) => {
  const [probeInput, setProbeInput] = useState<string>('dns.google');
  const [queryType, setQueryType] = useState<'A' | 'AAAA' | 'HTTPS'>('A');
  const pro = config.proDnsEngine;

  const evaluation = useMemo(
    () => evaluateProDnsPipeline(probeInput, config, queryType),
    [probeInput, config, queryType]
  );

  const activeFeaturesCount = [
    pro.blockAppDnsBypass,
    pro.blockMobileAdSdks,
    pro.blockDohCanaries,
    pro.stripHttpsSvcbQuic,
    pro.deepMultiHopCname,
    pro.adblockSyntaxIndex,
    pro.fullIpv6Capture
  ].filter(Boolean).length;

  return (
    <section
      aria-label="Motore DNS Android Pro per 5G"
      data-testid="pro-dns-engine-section"
      className="rounded-[26px] bg-white dark:bg-[#142646] border border-[#DCE7F7] dark:border-[#1E3764] p-6 space-y-5"
    >
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-xs text-[#52698A] dark:text-[#93C5FD]">
            <span>Motore Kotlin API 36</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">{activeFeaturesCount}/7 moduli attivi</span>
            <span aria-hidden="true">·</span>
            <span>Obiettivo 97%+ in 5G</span>
          </div>
          <h2 className="text-base font-semibold text-[#0F1C2E] dark:text-[#F1F5F9]">
            Motore DNS Android Pro (Anti-Bypass 5G &amp; SDK Mobile)
          </h2>
          <p className="text-xs text-[#52698A] dark:text-[#A3BBE0] max-w-2xl">
            Chiude i bypass moderni di Chrome e app Android 16 (DNS pubblici hardcoded, DoH, SDK
            pubblicitari in-app, record HTTPS/SVCB HTTP/3 e CNAME nascosti) con toggle 1-tap.
          </p>
        </div>

        <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#047857] dark:text-[#6EE7B7] shrink-0">
          <Cpu className="w-4 h-4" aria-hidden="true" />
          <span className="font-mono tabular-nums">8 byte/dominio</span>
        </div>
      </div>

      {/* 7 Pro Engine Toggles */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <label className="flex items-start justify-between gap-3 rounded-[16px] bg-[#F7FAFE] dark:bg-[#0E1B33] border border-[#E3ECF9] dark:border-[#1E3764] p-3.5 cursor-pointer">
          <div className="space-y-0.5">
            <span className="block text-xs font-semibold text-[#0F1C2E] dark:text-white">
              Blocca bypass DNS/DoH delle app
            </span>
            <span className="block text-[11px] text-[#52698A] dark:text-[#A3BBE0]">
              Intercetta 8.8.8.8 / 1.1.1.1 nel tunnel VPN e blocca DoH di app come Sofascore e Tinder.
            </span>
          </div>
          <input
            type="checkbox"
            data-testid="toggle-pro-app-dns-bypass"
            checked={pro.blockAppDnsBypass}
            onChange={(e) => onUpdateProDns({ blockAppDnsBypass: e.target.checked })}
            className="mt-0.5 h-4 w-4 accent-[#3B82F6] cursor-pointer shrink-0"
          />
        </label>

        <label className="flex items-start justify-between gap-3 rounded-[16px] bg-[#F7FAFE] dark:bg-[#0E1B33] border border-[#E3ECF9] dark:border-[#1E3764] p-3.5 cursor-pointer">
          <div className="space-y-0.5">
            <span className="block text-xs font-semibold text-[#0F1C2E] dark:text-white">
              Scudo SDK Pubblicitari Mobile
            </span>
            <span className="block text-[11px] text-[#52698A] dark:text-[#A3BBE0]">
              Blocca AdMob, AppLovin, Unity, InMobi, IronSource e Vungle senza toccare login o chat.
            </span>
          </div>
          <input
            type="checkbox"
            data-testid="toggle-pro-mobile-ad-sdks"
            checked={pro.blockMobileAdSdks}
            onChange={(e) => onUpdateProDns({ blockMobileAdSdks: e.target.checked })}
            className="mt-0.5 h-4 w-4 accent-[#3B82F6] cursor-pointer shrink-0"
          />
        </label>

        <label className="flex items-start justify-between gap-3 rounded-[16px] bg-[#F7FAFE] dark:bg-[#0E1B33] border border-[#E3ECF9] dark:border-[#1E3764] p-3.5 cursor-pointer">
          <div className="space-y-0.5">
            <span className="block text-xs font-semibold text-[#0F1C2E] dark:text-white">
              Blocco Canary DoH Browser (NXDOMAIN)
            </span>
            <span className="block text-[11px] text-[#52698A] dark:text-[#A3BBE0]">
              Risponde NXDOMAIN a use-application-dns.net e mask.icloud.com per impedire il bypass DoH.
            </span>
          </div>
          <input
            type="checkbox"
            data-testid="toggle-pro-doh-canary"
            checked={pro.blockDohCanaries}
            onChange={(e) => onUpdateProDns({ blockDohCanaries: e.target.checked })}
            className="mt-0.5 h-4 w-4 accent-[#3B82F6] cursor-pointer shrink-0"
          />
        </label>

        <label className="flex items-start justify-between gap-3 rounded-[16px] bg-[#F7FAFE] dark:bg-[#0E1B33] border border-[#E3ECF9] dark:border-[#1E3764] p-3.5 cursor-pointer">
          <div className="space-y-0.5">
            <span className="block text-xs font-semibold text-[#0F1C2E] dark:text-white">
              Svuotamento Record HTTPS / SVCB (Type 65)
            </span>
            <span className="block text-[11px] text-[#52698A] dark:text-[#A3BBE0]">
              Impedisce a Chrome Android 16 di aprire annunci via HTTP/3 QUIC usando record HTTPS.
            </span>
          </div>
          <input
            type="checkbox"
            data-testid="toggle-pro-https-svcb"
            checked={pro.stripHttpsSvcbQuic}
            onChange={(e) => onUpdateProDns({ stripHttpsSvcbQuic: e.target.checked })}
            className="mt-0.5 h-4 w-4 accent-[#3B82F6] cursor-pointer shrink-0"
          />
        </label>

        <label className="flex items-start justify-between gap-3 rounded-[16px] bg-[#F7FAFE] dark:bg-[#0E1B33] border border-[#E3ECF9] dark:border-[#1E3764] p-3.5 cursor-pointer">
          <div className="space-y-0.5">
            <span className="block text-xs font-semibold text-[#0F1C2E] dark:text-white">
              Uncloaking CNAME Multi-Hop Profondo
            </span>
            <span className="block text-[11px] text-[#52698A] dark:text-[#A3BBE0]">
              Ispeziona ogni salto CNAME nella risposta DNS contro liste hosts, pixel spia e anti-phishing.
            </span>
          </div>
          <input
            type="checkbox"
            data-testid="toggle-pro-cname-multihop"
            checked={pro.deepMultiHopCname}
            onChange={(e) => onUpdateProDns({ deepMultiHopCname: e.target.checked })}
            className="mt-0.5 h-4 w-4 accent-[#3B82F6] cursor-pointer shrink-0"
          />
        </label>

        <label className="flex items-start justify-between gap-3 rounded-[16px] bg-[#F7FAFE] dark:bg-[#0E1B33] border border-[#E3ECF9] dark:border-[#1E3764] p-3.5 cursor-pointer">
          <div className="space-y-0.5">
            <span className="block text-xs font-semibold text-[#0F1C2E] dark:text-white">
              Parser Adblock Sicuro (||domain^ &amp; @@||)
            </span>
            <span className="block text-[11px] text-[#52698A] dark:text-[#A3BBE0]">
              Compila Hagezi Pro / OISD / AdGuard DNS nel CompactDomainSet scartando regole cosmetiche o path.
            </span>
          </div>
          <input
            type="checkbox"
            data-testid="toggle-pro-adblock-index"
            checked={pro.adblockSyntaxIndex}
            onChange={(e) => onUpdateProDns({ adblockSyntaxIndex: e.target.checked })}
            className="mt-0.5 h-4 w-4 accent-[#3B82F6] cursor-pointer shrink-0"
          />
        </label>

        <label className="md:col-span-2 flex items-start justify-between gap-3 rounded-[16px] bg-[#F7FAFE] dark:bg-[#0E1B33] border border-[#E3ECF9] dark:border-[#1E3764] p-3.5 cursor-pointer">
          <div className="space-y-0.5">
            <span className="block text-xs font-semibold text-[#0F1C2E] dark:text-white">
              Intercettazione Completa IPv6 5G (Dual-Stack fd00:ad00::/128)
            </span>
            <span className="block text-[11px] text-[#52698A] dark:text-[#A3BBE0]">
              Sigilla i pacchetti UDP IPv6 (checksum RFC 8200) per evitare leak AAAA sugli operatori mobili italiani.
            </span>
          </div>
          <input
            type="checkbox"
            data-testid="toggle-pro-ipv6-capture"
            checked={pro.fullIpv6Capture}
            onChange={(e) => onUpdateProDns({ fullIpv6Capture: e.target.checked })}
            className="mt-0.5 h-4 w-4 accent-[#3B82F6] cursor-pointer shrink-0"
          />
        </label>
      </div>

      {/* Live Pro DNS Pipeline Tester */}
      <div className="rounded-[18px] bg-[#EEF4FC] dark:bg-[#0E1B33] p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0F1C2E] dark:text-white">
            <Terminal className="w-3.5 h-3.5 text-[#3B82F6]" aria-hidden="true" />
            <span>Simulatore Pipeline DNS Pro</span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {PRO_DNS_TEST_PRESETS.map((preset) => (
              <button
                key={preset.label}
                type="button"
                onClick={() => {
                  setProbeInput(preset.value);
                  setQueryType(preset.qType);
                }}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-medium whitespace-nowrap cursor-pointer transition-colors ${
                  probeInput === preset.value && queryType === preset.qType
                    ? 'bg-[#3B82F6] text-white'
                    : 'bg-white dark:bg-[#142646] text-[#4B6384] dark:text-[#A3BBE0] hover:text-[#0F1C2E] dark:hover:text-white'
                }`}
              >
                {preset.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-col sm:flex-row gap-2">
          <label className="sr-only" htmlFor="pro-dns-probe-input">
            Dominio o regola Adblock da testare
          </label>
          <input
            id="pro-dns-probe-input"
            data-testid="pro-dns-probe-input"
            type="text"
            value={probeInput}
            onChange={(e) => setProbeInput(e.target.value)}
            placeholder="es. use-application-dns.net oppure ||ads.sofascore.com^"
            className="flex-1 rounded-xl bg-white dark:bg-[#142646] border border-[#D4E2F7] dark:border-[#1E3764] px-3.5 py-2 text-xs font-mono text-[#0F1C2E] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#3B82F6]"
          />

          <div
            role="group"
            aria-label="Tipo record DNS"
            className="inline-flex items-center gap-1 p-1 rounded-xl bg-white dark:bg-[#142646] border border-[#D4E2F7] dark:border-[#1E3764] shrink-0"
          >
            {(['A', 'AAAA', 'HTTPS'] as const).map((qt) => (
              <button
                key={qt}
                type="button"
                onClick={() => setQueryType(qt)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-mono font-semibold whitespace-nowrap cursor-pointer transition-colors ${
                  queryType === qt
                    ? 'bg-[#3B82F6] text-white'
                    : 'text-[#4B6384] dark:text-[#A3BBE0] hover:text-[#0F1C2E] dark:hover:text-white'
                }`}
              >
                {qt}
              </button>
            ))}
          </div>
        </div>

        <div
          data-testid="pro-dns-probe-result"
          className="rounded-xl bg-white dark:bg-[#142646] border border-[#DCE7F7] dark:border-[#1E3764] p-3.5 space-y-1.5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2 font-mono">
              <ShieldCheck
                className={`w-4 h-4 shrink-0 ${
                  evaluation.verdict === 'blocked'
                    ? 'text-[#10B981]'
                    : 'text-[#3B82F6]'
                }`}
                aria-hidden="true"
              />
              <span className="font-semibold text-[#0F1C2E] dark:text-white">
                {evaluation.normalizedDomain || '—'}
              </span>
              <span aria-hidden="true" className="text-[#8CA8D4]">
                →
              </span>
              <span
                className={`font-semibold ${
                  evaluation.verdict === 'blocked'
                    ? 'text-[#047857] dark:text-[#6EE7B7]'
                    : 'text-[#2563EB] dark:text-[#93C5FD]'
                }`}
              >
                {evaluation.dnsResponse}
              </span>
            </div>
            <span className="text-[11px] text-[#52698A] dark:text-[#8CA8D4]">
              {evaluation.verdict === 'blocked' ? 'Bloccato' : 'Consentito'} · {queryType}
            </span>
          </div>
          <p className="text-xs text-[#4B6384] dark:text-[#A3BBE0] leading-relaxed">
            {evaluation.reason}
          </p>
        </div>
      </div>
    </section>
  );
};
