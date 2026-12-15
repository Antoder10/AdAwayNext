import React, { useMemo, useState } from 'react';
import {
  Check,
  Cookie,
  Copy,
  Lock,
  Network,
  Shield,
  ShieldCheck
} from 'lucide-react';
import {
  buildCosmeticCssPayload,
  COSMETIC_LIST_CATALOG,
  countBlockedColorOsModules,
  evaluateVpnCoexistence,
  getColorOsTelemetryModules
} from '../engine/powerShieldEngine';
import type {
  AdAwayConfig,
  ColorOsTelemetrySettings,
  CosmeticFilterSettings,
  CosmeticListId,
  ExternalVpnAppId,
  VpnCoexistenceFallbackMode,
  VpnCoexistenceSettings
} from '../engine/types';

interface PowerShieldPanelsProps {
  config: AdAwayConfig;
  onUpdateVpnCoexistence: (patch: Partial<VpnCoexistenceSettings>) => void;
  onUpdateCosmeticFilter: (patch: Partial<CosmeticFilterSettings>) => void;
  onToggleColorOsTelemetryModule: (key: keyof ColorOsTelemetrySettings) => void;
  onNotify: (msg: string) => void;
}

const SIMULATED_VPNS: { id: ExternalVpnAppId; label: string }[] = [
  { id: 'none', label: 'Nessuna' },
  { id: 'wireguard', label: 'WireGuard' },
  { id: 'tailscale', label: 'Tailscale' },
  { id: 'proton', label: 'Proton VPN' },
  { id: 'mullvad', label: 'Mullvad' }
];

const FALLBACK_MODES: {
  id: VpnCoexistenceFallbackMode;
  title: string;
  desc: string;
}[] = [
  {
    id: 'proxy_pac',
    title: 'Proxy Loopback :8118 + PAC',
    desc: 'Filtra browser e app senza rubare lo slot VPN a WireGuard o Tailscale.'
  },
  {
    id: 'private_dns_dot',
    title: 'DNS Privato Android 16 (DoT)',
    desc: 'Delega temporaneamente il filtro al DNS Privato di sistema (es. dns.adguard-dns.com).'
  },
  {
    id: 'auto_restore_vpn',
    title: 'Ripristina VPN NextShield',
    desc: 'Sospende lo scudo locale mentre usi la VPN esterna e lo riattiva appena la chiudi.'
  }
];

export const PowerShieldPanels: React.FC<PowerShieldPanelsProps> = ({
  config,
  onUpdateVpnCoexistence,
  onUpdateCosmeticFilter,
  onToggleColorOsTelemetryModule,
  onNotify
}) => {
  const [copiedCss, setCopiedCss] = useState(false);

  const vpnStatus = useMemo(() => evaluateVpnCoexistence(config), [config]);
  const cosmeticCss = useMemo(
    () => buildCosmeticCssPayload(config.cosmeticFilter),
    [config.cosmeticFilter]
  );
  const telemetryModules = useMemo(() => getColorOsTelemetryModules(config), [config]);
  const telemetryCounts = useMemo(() => countBlockedColorOsModules(config), [config]);

  const handleToggleCosmeticList = (id: CosmeticListId) => {
    const current = config.cosmeticFilter.activeLists;
    const exists = current.includes(id);
    const next = exists ? current.filter((x) => x !== id) : [...current, id];
    onUpdateCosmeticFilter({ activeLists: next });
  };

  const handleCopyCosmeticCss = async () => {
    try {
      await navigator.clipboard.writeText(cosmeticCss);
    } catch {
      // Clipboard API fallback ignored in headless mode
    }
    setCopiedCss(true);
    onNotify('Regole CSS cosmetiche copiate per Proxy :8118 / Browser Android.');
    window.setTimeout(() => setCopiedCss(false), 1800);
  };

  return (
    <div className="space-y-6">
      {/* 1. COESISTENZA VPN (WIREGUARD & TAILSCALE) */}
      <section
        aria-label="Coesistenza VPN WireGuard e Tailscale"
        data-testid="vpn-coexistence-card"
        className="rounded-[26px] bg-white dark:bg-[#142646] p-6 space-y-5"
      >
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-full bg-[#DBEAFE] dark:bg-[#1E3764] flex items-center justify-center text-[#2563EB] dark:text-[#C7DDFE] shrink-0">
              <Network className="w-4 h-4" aria-hidden="true" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-[#0F1C2E] dark:text-[#F1F5F9]">
                Coesistenza VPN (WireGuard &amp; Tailscale)
              </h2>
              <p className="text-xs text-[#52698A] dark:text-[#A3BBE0]">
                Evita il conflitto dello slot VPN unico di Android 16 mantenendo il blocco pubblicità attivo.
              </p>
            </div>
          </div>

          <button
            type="button"
            role="switch"
            aria-checked={config.vpnCoexistence.enabled}
            data-testid="vpn-coexistence-toggle"
            onClick={() =>
              onUpdateVpnCoexistence({ enabled: !config.vpnCoexistence.enabled })
            }
            className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#EEF4FC] dark:bg-[#0E1B33] text-xs font-semibold text-[#0F1C2E] dark:text-[#F1F5F9] cursor-pointer self-start sm:self-auto"
          >
            <span>Fallback automatico</span>
            <span
              className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                config.vpnCoexistence.enabled
                  ? 'bg-[#6EE7B7] text-[#0B1528]'
                  : 'bg-[#CBD5E1] dark:bg-[#1E3764] text-[#475569] dark:text-[#A3BBE0]'
              }`}
            >
              {config.vpnCoexistence.enabled ? 'ON' : 'OFF'}
            </span>
          </button>
        </div>

        {/* Live Coexistence Status Banner */}
        <div
          data-testid="vpn-coexistence-status-banner"
          className={`rounded-[18px] px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 ${
            vpnStatus.externalVpnActive
              ? 'bg-[#D1FAE5] dark:bg-[#0E3335] text-[#065F46] dark:text-[#6EE7B7]'
              : 'bg-[#EEF4FC] dark:bg-[#0E1B33] text-[#0F1C2E] dark:text-[#F1F5F9]'
          }`}
        >
          <div className="space-y-0.5">
            <p className="text-xs font-semibold">{vpnStatus.badgeText}</p>
            <p className="text-[11px] opacity-90">{vpnStatus.detailText}</p>
          </div>
          <span className="text-[11px] font-mono font-semibold shrink-0 px-2.5 py-1 rounded-full bg-white/70 dark:bg-[#142646] text-[#0F1C2E] dark:text-[#C7DDFE]">
            {vpnStatus.effectiveModeLabel}
          </span>
        </div>

        {/* Selectable fallback modes */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {FALLBACK_MODES.map((mode) => {
            const active = config.vpnCoexistence.fallbackMode === mode.id;
            return (
              <button
                key={mode.id}
                type="button"
                data-testid={`vpn-fallback-mode-${mode.id}`}
                onClick={() => onUpdateVpnCoexistence({ fallbackMode: mode.id })}
                className={`text-left rounded-[18px] p-4 border transition-colors cursor-pointer space-y-1.5 ${
                  active
                    ? 'bg-[#E8F1FD] dark:bg-[#1B3460] border-[#3B82F6]'
                    : 'bg-[#EEF4FC] dark:bg-[#0E1B33] border-transparent hover:border-[#3B82F6]/40'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[#0F1C2E] dark:text-[#F1F5F9]">
                    {mode.title}
                  </span>
                  {active && (
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#C7DDFE] text-[#0B1528]">
                      Attivo
                    </span>
                  )}
                </div>
                <p className="text-[11px] text-[#52698A] dark:text-[#A3BBE0] leading-relaxed">
                  {mode.desc}
                </p>
              </button>
            );
          })}
        </div>

        {/* Simulated External VPN Tester */}
        <div className="rounded-[18px] bg-[#EEF4FC] dark:bg-[#0E1B33] px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <span className="text-xs font-medium text-[#0F1C2E] dark:text-[#F1F5F9]">
            Simula app VPN esterna su OnePlus 15:
          </span>
          <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Simula VPN esterna">
            {SIMULATED_VPNS.map((vpn) => {
              const selected = config.vpnCoexistence.simulatedExternalVpn === vpn.id;
              return (
                <button
                  key={vpn.id}
                  type="button"
                  data-testid={`sim-external-vpn-${vpn.id}`}
                  onClick={() => onUpdateVpnCoexistence({ simulatedExternalVpn: vpn.id })}
                  className={`px-3 py-1 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
                    selected
                      ? 'bg-[#3B82F6] text-white'
                      : 'bg-white dark:bg-[#142646] text-[#52698A] dark:text-[#C7DDFE] hover:text-[#0F1C2E] dark:hover:text-white'
                  }`}
                >
                  {vpn.label}
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* 2. SCUDO ANTI-COOKIE GDPR & FILTRO COSMETICO (PROXY :8118) */}
      <section
        aria-label="Scudo Anti-Cookie GDPR e Filtro Cosmetico"
        data-testid="cosmetic-filter-card"
        className="rounded-[26px] bg-white dark:bg-[#142646] p-6 space-y-5"
      >
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-full bg-[#DBEAFE] dark:bg-[#1E3764] flex items-center justify-center text-[#2563EB] dark:text-[#C7DDFE] shrink-0">
              <Cookie className="w-4 h-4" aria-hidden="true" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-[#0F1C2E] dark:text-[#F1F5F9]">
                Scudo Anti-Cookie GDPR &amp; Filtro Cosmetico
              </h2>
              <p className="text-xs text-[#52698A] dark:text-[#A3BBE0]">
                Motore Cosmetico Proxy :{config.colorOs.proxyPort} per rimuovere banner cookie e spazi vuoti.
              </p>
            </div>
          </div>

          <span
            data-testid="cosmetic-popups-badge"
            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#D1FAE5] dark:bg-[#0E3335] text-[#047857] dark:text-[#6EE7B7] text-xs font-semibold self-start sm:self-auto"
          >
            {config.cosmeticFilter.enabled
              ? `Attivo · ${config.cosmeticFilter.popupsRemovedCount} popup rimossi`
              : 'Motore cosmetico in pausa'}
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {(
            [
              {
                key: 'hideCookieBanners',
                label: 'Nascondi banner Cookie GDPR',
                desc: 'Sopprime overlay OneTrust, Didomi, Quantcast e Iubenda.'
              },
              {
                key: 'collapseAdPlaceholders',
                label: 'Collassa spazi vuoti pubblicitari',
                desc: 'Elimina i riquadri bianchi lasciati dai domini bloccati via DNS.'
              },
              {
                key: 'blockOpenInAppPopups',
                label: 'Blocca popup "Apri in App"',
                desc: 'Rimuove i banner invasivi che forzano l’apertura di app esterne.'
              },
              {
                key: 'blockChatAndAutoplay',
                label: 'Blocca widget chat e video auto-play',
                desc: 'Nasconde chat flottanti Intercom/Crisp e player video automatici.'
              }
            ] as const
          ).map((row) => {
            const on = config.cosmeticFilter[row.key];
            return (
              <div
                key={row.key}
                className="rounded-[18px] bg-[#EEF4FC] dark:bg-[#0E1B33] p-4 flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-[#0F1C2E] dark:text-[#F1F5F9]">
                    {row.label}
                  </p>
                  <p className="text-[11px] text-[#52698A] dark:text-[#A3BBE0] mt-0.5">
                    {row.desc}
                  </p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={on}
                  data-testid={`cosmetic-toggle-${row.key}`}
                  onClick={() => onUpdateCosmeticFilter({ [row.key]: !on })}
                  className={`px-3 py-1 rounded-full text-[11px] font-bold transition-colors cursor-pointer shrink-0 ${
                    on
                      ? 'bg-[#C7DDFE] text-[#0B1528]'
                      : 'bg-[#CBD5E1] dark:bg-[#1E3764] text-[#475569] dark:text-[#A3BBE0]'
                  }`}
                >
                  {on ? 'ON' : 'OFF'}
                </button>
              </div>
            );
          })}
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-[18px] bg-[#EEF4FC] dark:bg-[#0E1B33] px-4 py-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold text-[#0F1C2E] dark:text-[#F1F5F9]">
              Liste cosmetiche attive:
            </span>
            {COSMETIC_LIST_CATALOG.map((list) => {
              const active = config.cosmeticFilter.activeLists.includes(list.id);
              return (
                <button
                  key={list.id}
                  type="button"
                  data-testid={`cosmetic-list-${list.id}`}
                  onClick={() => handleToggleCosmeticList(list.id)}
                  className={`px-3 py-1 rounded-full text-[11px] font-semibold transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#C7DDFE] text-[#0B1528]'
                      : 'bg-white dark:bg-[#142646] text-[#52698A] dark:text-[#A3BBE0]'
                  }`}
                >
                  {list.label}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            data-testid="copy-cosmetic-css-btn"
            onClick={handleCopyCosmeticCss}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#3B82F6] hover:bg-[#2563EB] text-white text-xs font-semibold cursor-pointer shrink-0 self-start sm:self-auto"
          >
            {copiedCss ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copiedCss ? 'CSS copiato' : 'Copia regole CSS'}</span>
          </button>
        </div>
      </section>

      {/* 3. SCUDO TELEMETRIA ONEPLUS 15 · CATALOGO MODULI COLOROS 16 */}
      <section
        aria-label="Scudo Telemetria OnePlus 15 ColorOS 16"
        data-testid="coloros-telemetry-card"
        className="rounded-[26px] bg-white dark:bg-[#142646] p-6 space-y-5"
      >
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-full bg-[#D1FAE5] dark:bg-[#0E3335] flex items-center justify-center text-[#047857] dark:text-[#6EE7B7] shrink-0">
              <ShieldCheck className="w-4 h-4" aria-hidden="true" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-[#0F1C2E] dark:text-[#F1F5F9]">
                Scudo Telemetria OnePlus 15 · ColorOS 16
              </h2>
              <p className="text-xs text-[#52698A] dark:text-[#A3BBE0]">
                Moduli sistema filtrati:{' '}
                <strong data-testid="coloros-telemetry-count">
                  {telemetryCounts.blocked} su {telemetryCounts.total}
                </strong>{' '}
                · Endpoint critici blindati contro errori.
              </p>
            </div>
          </div>

          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#D1FAE5] dark:bg-[#0E3335] text-[#047857] dark:text-[#6EE7B7] text-xs font-semibold self-start sm:self-auto">
            <Shield className="w-3.5 h-3.5" aria-hidden="true" />
            OTA &amp; 5G Protetti
          </span>
        </div>

        <div className="space-y-2.5" data-testid="coloros-telemetry-modules-list">
          {telemetryModules.map((mod) => {
            const safetyClass =
              mod.safety === 'sicuro'
                ? 'bg-[#D1FAE5] dark:bg-[#0E3335] text-[#047857] dark:text-[#6EE7B7]'
                : mod.safety === 'consigliato'
                  ? 'bg-[#DBEAFE] dark:bg-[#1E3764] text-[#1D4ED8] dark:text-[#C7DDFE]'
                  : 'bg-[#FFE4E6] dark:bg-[#3A1B2E] text-[#BE123C] dark:text-[#FB7185]';

            const safetyLabel =
              mod.safety === 'sicuro'
                ? 'Sicuro'
                : mod.safety === 'consigliato'
                  ? 'Consigliato'
                  : 'Sempre consentito';

            return (
              <div
                key={mod.id}
                data-testid={`coloros-module-${mod.id}`}
                className="rounded-[18px] bg-[#EEF4FC] dark:bg-[#0E1B33] px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="min-w-0 space-y-0.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-semibold text-[#0F1C2E] dark:text-[#F1F5F9]">
                      {mod.label}
                    </span>
                    <span className={`px-2 py-0.5 rounded-full text-[10.5px] font-semibold ${safetyClass}`}>
                      {safetyLabel}
                    </span>
                  </div>
                  <p className="text-[11px] text-[#52698A] dark:text-[#A3BBE0]">
                    {mod.description}
                  </p>
                  <p className="text-[10.5px] font-mono text-[#64748B] dark:text-[#7E9CC8] break-words leading-snug">
                    {mod.domains.join(' · ')}
                  </p>
                </div>

                {mod.locked ? (
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#E2E8F0] dark:bg-[#162744] text-[#64748B] dark:text-[#8EA9D4] text-[11px] font-semibold shrink-0 self-start sm:self-auto">
                    <Lock className="w-3 h-3" aria-hidden="true" />
                    Protetto
                  </span>
                ) : (
                  <button
                    type="button"
                    role="switch"
                    aria-checked={mod.blocked}
                    data-testid={`coloros-module-toggle-${mod.id}`}
                    onClick={() =>
                      onToggleColorOsTelemetryModule(
                        mod.id as keyof ColorOsTelemetrySettings
                      )
                    }
                    className={`px-3.5 py-1 rounded-full text-[11px] font-bold transition-colors cursor-pointer shrink-0 self-start sm:self-auto ${
                      mod.blocked
                        ? 'bg-[#3B82F6] text-white'
                        : 'bg-[#CBD5E1] dark:bg-[#1E3764] text-[#475569] dark:text-[#A3BBE0]'
                    }`}
                  >
                    {mod.blocked ? 'Bloccato' : 'Spento'}
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
};
