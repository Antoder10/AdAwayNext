import React, { useMemo, useState } from 'react';
import { Check, Copy, Download } from 'lucide-react';
import { UPSTREAM_DNS_PROVIDERS } from '../engine/defaults';
import { generatePacScript } from '../engine/filterEngine';
import type {
  AdAwayConfig,
  ColorOsSettings,
  ColorOsTelemetrySettings,
  CosmeticFilterSettings,
  DnsBlockResponse,
  UpstreamDnsId,
  VpnCoexistenceSettings
} from '../engine/types';
import { PowerShieldPanels } from './PowerShieldPanels';

interface ColorOsCompatViewProps {
  config: AdAwayConfig;
  onUpdateColorOs: (patch: Partial<ColorOsSettings>) => void;
  onChangeUpstreamDns: (id: UpstreamDnsId) => void;
  onChangeDnsBlockResponse: (mode: DnsBlockResponse) => void;
  onUpdateVpnCoexistence: (patch: Partial<VpnCoexistenceSettings>) => void;
  onUpdateCosmeticFilter: (patch: Partial<CosmeticFilterSettings>) => void;
  onToggleColorOsTelemetryModule: (key: keyof ColorOsTelemetrySettings) => void;
  onDownloadPac: () => void;
  onNotify: (msg: string) => void;
}

interface SafeguardItem {
  key: keyof Pick<
    ColorOsSettings,
    | 'alwaysOnWatchdog'
    | 'ipv6DualStack'
    | 'excludeMeteredFlag'
    | 'specialUseForegroundService'
    | 'quickSettingsTile'
    | 'blockQuicHttp3Ads'
  >;
  title: string;
  apiTag: string;
  description: string;
}

const SAFEGUARDS: SafeguardItem[] = [
  {
    key: 'alwaysOnWatchdog',
    title: 'Watchdog anti-deadlock Always-On VPN',
    apiTag: 'Android 16 · API 36',
    description:
      'Intercetta MY_PACKAGE_REPLACED e ConnectivityManager.NetworkCallback per prevenire lo stallo UID di ConnectivityService dopo gli aggiornamenti app su Android 16.'
  },
  {
    key: 'specialUseForegroundService',
    title: 'Foreground Service tipo specialUse',
    apiTag: 'API 34–36 obbligatorio',
    description:
      'Dichiara FOREGROUND_SERVICE_SPECIAL_USE e PROPERTY_SPECIAL_USE_FGS_SUBTYPE per rispettare i limiti di esecuzione in background di Android 16 senza crash.'
  },
  {
    key: 'excludeMeteredFlag',
    title: 'Escludi flag rete a consumo (setMetered false)',
    apiTag: 'ColorOS 16 · Wi-Fi / 5G',
    description:
      'Impedisce a ColorOS 16 di trattare il tunnel VPN locale come connessione a consumo, preservando backup cloud e download OTA.'
  },
  {
    key: 'ipv6DualStack',
    title: 'Tunnel Dual-Stack IPv4 + IPv6',
    apiTag: 'OnePlus 15 · 5G SA / Wi-Fi 7',
    description:
      'Intercetta le query DNS AAAA su fd00:ad00::2 con checksum RFC 8200 evitando leak pubblicitari IPv6 sugli operatori mobili moderni.'
  },
  {
    key: 'quickSettingsTile',
    title: 'Tile rapido Centro di Controllo ColorOS',
    apiTag: 'TileService',
    description:
      'Aggiunge un pulsante rapido nel pannello impostazioni di ColorOS 16 per sospendere o riattivare VPN/Proxy con un tocco.'
  },
  {
    key: 'blockQuicHttp3Ads',
    title: 'Fallback anti-QUIC (UDP 443) su host bloccati',
    apiTag: 'Motore Rete',
    description:
      'Risponde con NOERROR pulito alle query HTTPS/SVCB sui domini bloccati per evitare ritardi o errori FORMERR su Chrome Android.'
  }
];

const ONEPLUS_SETUP_STEPS = [
  {
    id: 'step-battery',
    title: 'Disattiva ottimizzazione batteria ColorOS 16',
    detail:
      'Impostazioni > Batteria > Gestione batteria app > NextShield > attiva "Consenti attività in background" e "Consenti avvio automatico".'
  },
  {
    id: 'step-recents',
    title: 'Blocca NextShield nella schermata Recenti',
    detail:
      'Apri il selettore app recenti su OnePlus 15, tocca i tre puntini sopra NextShield e seleziona "Blocca" per impedire la pulizia RAM aggressiva.'
  },
  {
    id: 'step-alwayson',
    title: 'Abilita VPN sempre attiva (solo in modalità VPN Locale)',
    detail:
      'Impostazioni > Connessione e condivisione > VPN > NextShield > attiva "VPN sempre attiva". Lascia disattivato "Blocca connessioni senza VPN" durante gli aggiornamenti.'
  },
  {
    id: 'step-proxy',
    title: 'Modalità Proxy Locale (se usi già WireGuard / ProtonVPN)',
    detail:
      'Impostazioni > Wi-Fi > (i) sulla rete > Proxy > Manuale (127.0.0.1 e porta configurata) oppure Configurazione automatica con nextshield.pac.'
  }
];

export const ColorOsCompatView: React.FC<ColorOsCompatViewProps> = ({
  config,
  onUpdateColorOs,
  onChangeUpstreamDns,
  onChangeDnsBlockResponse,
  onUpdateVpnCoexistence,
  onUpdateCosmeticFilter,
  onToggleColorOsTelemetryModule,
  onDownloadPac,
  onNotify
}) => {
  const [checkedSteps, setCheckedSteps] = useState<Record<string, boolean>>({});
  const [copiedPac, setCopiedPac] = useState(false);
  const [portError, setPortError] = useState<string | null>(null);

  const pacScript = useMemo(() => generatePacScript(config), [config]);

  const handleCopyPac = async () => {
    try {
      await navigator.clipboard.writeText(pacScript);
      setCopiedPac(true);
      onNotify('Script PAC copiato negli appunti.');
      window.setTimeout(() => setCopiedPac(false), 1800);
    } catch {
      onNotify('Impossibile accedere agli appunti: usa il pulsante Scarica .pac.');
    }
  };

  const handlePortChange = (field: 'proxyPort' | 'localDnsPort', raw: string) => {
    const parsed = Number.parseInt(raw, 10);
    if (Number.isNaN(parsed) || parsed < 1024 || parsed > 65535) {
      setPortError('Inserisci una porta utente valida tra 1024 e 65535 (senza root).');
      return;
    }
    setPortError(null);
    onUpdateColorOs({ [field]: parsed });
  };

  return (
    <div className="space-y-6">
      {/* Coesistenza VPN, Filtro Cosmetico Anti-Cookie & Scudo Telemetria ColorOS 16 */}
      <PowerShieldPanels
        config={config}
        onUpdateVpnCoexistence={onUpdateVpnCoexistence}
        onUpdateCosmeticFilter={onUpdateCosmeticFilter}
        onToggleColorOsTelemetryModule={onToggleColorOsTelemetryModule}
        onNotify={onNotify}
      />

      {/* API 36 & ColorOS 16 Safeguards */}
      <section
        aria-label="Protezioni API 36 e ColorOS 16"
        className="bg-white dark:bg-[#142646] rounded-[26px] p-5 sm:p-6 space-y-4"
      >
        <div>
          <h2 className="text-base font-semibold text-[#0F1C2E] dark:text-[#F1F5F9]">
            Moduli di compatibilità di sistema (sincronizzati nel codice Kotlin)
          </h2>
        </div>

        <div className="space-y-2.5">
          {SAFEGUARDS.map((item) => {
            const active = config.colorOs[item.key];
            return (
              <div
                key={item.key}
                className="p-4 rounded-[20px] bg-[#F0F5FC] dark:bg-[#1E3764] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4"
              >
                <div className="space-y-1 max-w-2xl">
                  <div className="flex flex-wrap items-center gap-x-2">
                    <h3 className="text-sm font-semibold text-[#0F1C2E] dark:text-[#F1F5F9]">
                      {item.title}
                    </h3>
                    <span className="text-xs font-mono text-[#3B5578] dark:text-[#8FB0DE]">
                      · {item.apiTag}
                    </span>
                  </div>
                  <p className="text-xs text-[#4B6384] dark:text-[#A3BBE0] leading-relaxed">
                    {item.description}
                  </p>
                </div>

                <button
                  type="button"
                  role="switch"
                  aria-checked={active}
                  aria-label={item.title}
                  onClick={() => onUpdateColorOs({ [item.key]: !active })}
                  className={`px-4 py-2 text-xs font-semibold rounded-full transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-[#3B82F6] text-white'
                      : 'bg-[#DCE7F7] dark:bg-[#142646] text-[#4B6384] dark:text-[#A3BBE0]'
                  }`}
                >
                  {active ? 'Attivo' : 'Disattivato'}
                </button>
              </div>
            );
          })}
        </div>
      </section>

      {/* DNS-over-HTTPS Upstream & Block Response */}
      <section
        aria-label="Configurazione DNS-over-HTTPS e risposta blocco"
        className="bg-white dark:bg-[#142646] rounded-[26px] p-5 sm:p-6 space-y-5"
      >
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-[#0F1C2E] dark:text-[#F1F5F9]">
              Resolver Upstream DNS-over-HTTPS (DoH)
            </h2>
            <p className="mt-0.5 text-xs text-[#4B6384] dark:text-[#A3BBE0]">
              Cifra tutte le query consentite con cache LRU 60s e fallback UDP protetto su Android 16.
            </p>
          </div>

          <div
            role="group"
            aria-label="Tipo di risposta DNS per domini bloccati"
            className="inline-flex p-1.5 bg-[#E3ECF9] dark:bg-[#0B1528] rounded-full shrink-0 gap-1"
          >
            <button
              type="button"
              onClick={() => onChangeDnsBlockResponse('zero_ip')}
              className={`px-3.5 py-1.5 text-xs font-semibold rounded-full transition-colors whitespace-nowrap cursor-pointer ${
                config.dnsBlockResponse === 'zero_ip'
                  ? 'bg-[#C7DDFE] text-[#0B1528]'
                  : 'text-[#4B6384] dark:text-[#A3BBE0]'
              }`}
            >
              Rispondi 0.0.0.0 / ::
            </button>
            <button
              type="button"
              onClick={() => onChangeDnsBlockResponse('nxdomain')}
              className={`px-3.5 py-1.5 text-xs font-semibold rounded-full transition-colors whitespace-nowrap cursor-pointer ${
                config.dnsBlockResponse === 'nxdomain'
                  ? 'bg-[#C7DDFE] text-[#0B1528]'
                  : 'text-[#4B6384] dark:text-[#A3BBE0]'
              }`}
            >
              Rispondi NXDOMAIN
            </button>
          </div>
        </div>

        <div
          data-testid="dns-upstream-provider-grid"
          className="grid grid-cols-1 md:grid-cols-2 gap-3"
        >
          {UPSTREAM_DNS_PROVIDERS.map((dns) => {
            const selected = config.upstreamDns === dns.id;
            return (
              <button
                key={dns.id}
                type="button"
                onClick={() => onChangeUpstreamDns(dns.id)}
                aria-pressed={selected}
                className={`text-left p-4 rounded-[20px] transition-colors cursor-pointer flex flex-col justify-between gap-2 ${
                  selected
                    ? 'bg-[#C7DDFE] dark:bg-[#234378] ring-2 ring-[#3B82F6]'
                    : 'bg-[#F0F5FC] dark:bg-[#1E3764] hover:bg-[#E3ECF9] dark:hover:bg-[#264479]'
                }`}
              >
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-3">
                    <span
                      className={`text-sm font-semibold leading-snug ${
                        selected
                          ? 'text-[#0B1528] dark:text-[#F1F5F9]'
                          : 'text-[#0F1C2E] dark:text-[#F1F5F9]'
                      }`}
                    >
                      {dns.name}
                    </span>
                    <span
                      className={`text-[11px] font-semibold shrink-0 ${
                        selected
                          ? 'px-2.5 py-0.5 rounded-full bg-[#3B82F6] text-white'
                          : 'text-[#52698A] dark:text-[#8FB0DE]'
                      }`}
                    >
                      {selected ? 'Attivo' : 'Seleziona'}
                    </span>
                  </div>
                  <p
                    className={`font-mono text-xs tabular-nums break-all ${
                      selected
                        ? 'text-[#1E3A8A] dark:text-[#C7DDFE]'
                        : 'text-[#3B5578] dark:text-[#8FB0DE]'
                    }`}
                  >
                    {dns.ipv4} · {dns.ipv6}
                  </p>
                </div>
                <p
                  className={`text-xs leading-relaxed ${
                    selected
                      ? 'text-[#1E3A5F] dark:text-[#DCEAFE]'
                      : 'text-[#4B6384] dark:text-[#A3BBE0]'
                  }`}
                >
                  {dns.note}
                </p>
              </button>
            );
          })}
        </div>
      </section>

      {/* Local Proxy Ports & PAC Generator */}
      <section
        aria-label="Proxy Locale e Script PAC"
        className="bg-white dark:bg-[#142646] rounded-[26px] p-5 sm:p-6 space-y-5"
      >
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-[#0F1C2E] dark:text-[#F1F5F9]">
              Configurazione Proxy Locale (alternativa alla VPN)
            </h2>
            <p className="mt-0.5 text-xs text-[#4B6384] dark:text-[#A3BBE0]">
              Usa porte non privilegiate (&gt;1024) su loopback 127.0.0.1 per operare senza root in
              affiancamento a WireGuard o ProtonVPN su OnePlus 15.
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleCopyPac}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-full bg-[#E3ECF9] dark:bg-[#1E3764] text-[#0F1C2E] dark:text-[#F1F5F9] hover:bg-[#D5E4FA] dark:hover:bg-[#27467C] transition-colors whitespace-nowrap cursor-pointer"
            >
              {copiedPac ? (
                <Check className="w-3.5 h-3.5 text-[#34D399]" aria-hidden="true" />
              ) : (
                <Copy className="w-3.5 h-3.5" aria-hidden="true" />
              )}
              {copiedPac ? 'Copiato' : 'Copia PAC'}
            </button>
            <button
              type="button"
              onClick={onDownloadPac}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-full bg-[#3B82F6] hover:bg-[#2563EB] text-white transition-colors whitespace-nowrap cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              Scarica .pac
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label
              htmlFor="proxy-port-input"
              className="block text-xs text-[#4B6384] dark:text-[#A3BBE0] mb-1.5"
            >
              Porta Proxy HTTP/HTTPS CONNECT (127.0.0.1)
            </label>
            <input
              id="proxy-port-input"
              type="number"
              min={1024}
              max={65535}
              defaultValue={config.colorOs.proxyPort}
              onBlur={(e) => handlePortChange('proxyPort', e.target.value)}
              className="w-full px-4 py-2.5 text-sm font-mono tabular-nums bg-[#F0F5FC] dark:bg-[#1E3764] rounded-2xl text-[#0F1C2E] dark:text-[#F1F5F9] focus:outline-none focus:ring-2 focus:ring-[#3B82F6]"
            />
          </div>
          <div>
            <label
              htmlFor="dns-port-input"
              className="block text-xs text-[#4B6384] dark:text-[#A3BBE0] mb-1.5"
            >
              Porta DNS UDP Locale (127.0.0.1)
            </label>
            <input
              id="dns-port-input"
              type="number"
              min={1024}
              max={65535}
              defaultValue={config.colorOs.localDnsPort}
              onBlur={(e) => handlePortChange('localDnsPort', e.target.value)}
              className="w-full px-4 py-2.5 text-sm font-mono tabular-nums bg-[#F0F5FC] dark:bg-[#1E3764] rounded-2xl text-[#0F1C2E] dark:text-[#F1F5F9] focus:outline-none focus:ring-2 focus:ring-[#3B82F6]"
            />
          </div>
        </div>

        {portError && (
          <p role="alert" className="text-xs text-[#E11D48] dark:text-[#FDA4AF]">
            {portError}
          </p>
        )}

        <pre className="p-4 text-xs font-mono leading-relaxed overflow-x-auto bg-[#0B1528] rounded-[20px] text-[#DCEAFE]">
          {pacScript}
        </pre>
      </section>

      {/* OnePlus 15 / ColorOS 16 Manual Checklist */}
      <section
        aria-label="Checklist configurazione OnePlus 15"
        className="bg-white dark:bg-[#142646] rounded-[26px] p-5 sm:p-6 space-y-4"
      >
        <div>
          <h2 className="text-base font-semibold text-[#0F1C2E] dark:text-[#F1F5F9]">
            Checklist operativa su OnePlus 15 (ColorOS 16)
          </h2>
          <p className="mt-0.5 text-xs text-[#4B6384] dark:text-[#A3BBE0]">
            Passaggi consigliati dopo l&apos;installazione dell&apos;APK firmato per impedire la
            chiusura in background.
          </p>
        </div>

        <div className="space-y-2.5">
          {ONEPLUS_SETUP_STEPS.map((step, index) => {
            const done = Boolean(checkedSteps[step.id]);
            return (
              <label
                key={step.id}
                className="p-4 rounded-[20px] bg-[#F0F5FC] dark:bg-[#1E3764] flex items-start gap-3 cursor-pointer"
              >
                <input
                  type="checkbox"
                  checked={done}
                  onChange={() =>
                    setCheckedSteps((prev) => ({ ...prev, [step.id]: !prev[step.id] }))
                  }
                  className="mt-1 h-4 w-4 accent-[#3B82F6] rounded cursor-pointer shrink-0"
                />
                <div className="space-y-0.5">
                  <p
                    className={`text-sm font-medium ${
                      done
                        ? 'line-through text-[#7D95B8]'
                        : 'text-[#0F1C2E] dark:text-[#F1F5F9]'
                    }`}
                  >
                    0{index + 1}. {step.title}
                  </p>
                  <p className="text-xs text-[#4B6384] dark:text-[#A3BBE0] leading-relaxed">
                    {step.detail}
                  </p>
                </div>
              </label>
            );
          })}
        </div>
      </section>
    </div>
  );
};
