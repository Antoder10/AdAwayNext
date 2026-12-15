import React from 'react';
import { AlertTriangle, CheckCircle2, Layers, RefreshCw, ShieldCheck } from 'lucide-react';
import { normalizePiHoleBaseUrl } from '../engine/piholeSync';
import type { AdAwayConfig } from '../engine/types';

interface PiHoleGroupsSyncCardProps {
  config: AdAwayConfig;
  onSelectGroup: (groupId: number) => void;
  onToggleAutoSync: (enabled: boolean) => void;
  onSyncGroupNow: () => void;
}

export const PiHoleGroupsSyncCard: React.FC<PiHoleGroupsSyncCardProps> = ({
  config,
  onSelectGroup,
  onToggleAutoSync,
  onSyncGroupNow
}) => {
  const groupCfg = config.piHoleGroups;
  const selectedGroup =
    groupCfg.groups.find((g) => g.id === groupCfg.selectedGroupId) ?? groupCfg.groups[0];

  const piHoleHost = (() => {
    const normalized = normalizePiHoleBaseUrl(config.piHoleSync.baseUrl);
    try {
      return new URL(normalized).host;
    } catch {
      return '10.10.3.4';
    }
  })();

  const rulesForSelectedGroup = groupCfg.groupRules.filter(
    (r) => r.groupId === groupCfg.selectedGroupId
  );

  return (
    <section
      aria-label="Sync Intelligente Gruppi Pi-hole v6"
      data-testid="pihole-groups-section"
      className="rounded-[26px] bg-white dark:bg-[#142646] border border-[#DCE7F7] dark:border-[#1E3764] p-6 space-y-5"
    >
      {/* Header + Sync CTA */}
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2 text-xs text-[#52698A] dark:text-[#93C5FD]">
            <span className="inline-flex items-center gap-1 font-semibold text-[#2563EB] dark:text-[#60A5FA]">
              <Layers className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Pi-hole v6 /api/groups</span>
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">{piHoleHost}</span>
            <span aria-hidden="true">·</span>
            <span>Isolamento LAN Smart TV &amp; IoT</span>
          </div>
          <h2 className="text-base font-semibold text-[#0F1C2E] dark:text-[#F1F5F9]">
            Sync Intelligente Gruppi Pi-hole v6
          </h2>
          <p className="text-xs text-[#52698A] dark:text-[#A3BBE0] max-w-2xl">
            Invia ogni sblocco o blocco effettuato dal OnePlus 15 esclusivamente al gruppo Pi-hole
            selezionato, mantenendo intatte le regole più severe di Smart TV LAN e dispositivi IoT.
          </p>
        </div>

        <button
          type="button"
          data-testid="pihole-groups-sync-btn"
          onClick={onSyncGroupNow}
          className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-full bg-[#3B82F6] hover:bg-[#2563EB] text-white text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors"
        >
          <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Sincronizza Gruppo Ora</span>
        </button>
      </div>

      {/* Group Selector Chips */}
      <div className="space-y-2.5">
        <p className="text-xs font-semibold text-[#0F1C2E] dark:text-[#F1F5F9]">
          Gruppo target su Pi-hole v6 (payload <code className="font-mono">groups: [{groupCfg.selectedGroupId}]</code>)
        </p>
        <div
          role="radiogroup"
          aria-label="Seleziona gruppo Pi-hole v6 per le regole del telefono"
          className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-2.5"
        >
          {groupCfg.groups.map((group) => {
            const isSelected = group.id === groupCfg.selectedGroupId;
            return (
              <button
                key={group.id}
                type="button"
                role="radio"
                aria-checked={isSelected}
                data-testid={`pihole-group-btn-${group.id}`}
                onClick={() => onSelectGroup(group.id)}
                className={`rounded-[18px] p-3.5 text-left transition-colors cursor-pointer border ${
                  isSelected
                    ? 'bg-[#EEF4FC] dark:bg-[#1E3764] border-[#3B82F6] text-[#0F1C2E] dark:text-white'
                    : 'bg-[#F7FAFE] dark:bg-[#0E1B33] border-[#E4EDF9] dark:border-[#1E3764] text-[#4B6384] dark:text-[#A3BBE0] hover:border-[#93C5FD]'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <span className="text-xs font-semibold text-[#0F1C2E] dark:text-[#F1F5F9] break-words leading-snug">
                    {group.name}
                  </span>
                  <span className="font-mono text-[11px] tabular-nums text-[#2563EB] dark:text-[#93C5FD] shrink-0">
                    ID {group.id}
                  </span>
                </div>
                <p className="text-[11px] text-[#52698A] dark:text-[#8CA8D4] mt-1 leading-snug">
                  {group.description}
                </p>
                {group.protectedLan && (
                  <p className="text-[10.5px] font-semibold text-[#B45309] dark:text-[#FCD34D] mt-1.5">
                    Gruppo LAN protetto
                  </p>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Isolation Status + Silent Auto-Sync Toggle */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
        <div
          data-testid="pihole-groups-isolation-banner"
          className={`lg:col-span-7 rounded-[18px] p-4 flex items-start gap-3 ${
            selectedGroup?.protectedLan
              ? 'bg-[#FEF3C7] dark:bg-[#3A280A] text-[#92400E] dark:text-[#FDE68A]'
              : 'bg-[#EEF4FC] dark:bg-[#0E1B33] text-[#0F1C2E] dark:text-[#DCE8F8]'
          }`}
        >
          {selectedGroup?.protectedLan ? (
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-[#D97706] dark:text-[#FCD34D]" aria-hidden="true" />
          ) : (
            <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5 text-[#047857] dark:text-[#6EE7B7]" aria-hidden="true" />
          )}
          <div className="space-y-0.5 text-xs leading-relaxed">
            <p className="font-semibold">
              {selectedGroup?.protectedLan
                ? `Attenzione: hai selezionato un gruppo LAN protetto (${selectedGroup.name})`
                : `Isolamento attivo su «${selectedGroup?.name ?? 'Smartphone OnePlus 15'}» (ID ${groupCfg.selectedGroupId})`}
            </p>
            <p className="opacity-85">
              {selectedGroup?.protectedLan
                ? 'Le whitelist inviate da NextShield si applicheranno anche a questo gruppo LAN. Per proteggere Smart TV e IoT, consigliamo «Smartphone OnePlus 15» (ID 2).'
                : 'Le eccezioni del OnePlus 15 vengono scritte solo con groups: [' +
                  groupCfg.selectedGroupId +
                  '], lasciando Smart TV LAN (ID 1) e IoT (ID 3) completamente intatti.'}
            </p>
          </div>
        </div>

        <div className="lg:col-span-5 rounded-[18px] bg-[#EEF4FC] dark:bg-[#0E1B33] p-4 flex items-center justify-between gap-3">
          <div className="space-y-0.5 min-w-0">
            <p className="text-xs font-semibold text-[#0F1C2E] dark:text-[#F1F5F9]">
              Sync silenziosa Wi-Fi Casa / WireGuard
            </p>
            <p
              data-testid="pihole-groups-last-sync"
              className="text-[11px] text-[#52698A] dark:text-[#A3BBE0] tabular-nums"
            >
              Ultima sincronizzazione: {groupCfg.lastGroupSyncAt}
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={groupCfg.autoSyncOnHomeOrWireguard}
            data-testid="pihole-groups-autosync-toggle"
            onClick={() => onToggleAutoSync(!groupCfg.autoSyncOnHomeOrWireguard)}
            className={`px-3.5 py-1.5 rounded-full text-xs font-semibold cursor-pointer transition-colors shrink-0 ${
              groupCfg.autoSyncOnHomeOrWireguard
                ? 'bg-[#3B82F6] text-white hover:bg-[#2563EB]'
                : 'bg-white dark:bg-[#142646] border border-[#CBD8EC] dark:border-[#2C4A7E] text-[#4B6384] dark:text-[#A3BBE0]'
            }`}
          >
            {groupCfg.autoSyncOnHomeOrWireguard ? 'Attiva' : 'Manuale'}
          </button>
        </div>
      </div>

      {/* Synced Rules for Selected Group */}
      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <p className="text-xs font-semibold text-[#0F1C2E] dark:text-[#F1F5F9]">
            Regole sincronizzate nel gruppo «{selectedGroup?.name ?? 'Smartphone OnePlus 15'}»
          </p>
          <span className="text-[11px] font-mono tabular-nums text-[#52698A] dark:text-[#93C5FD]">
            {rulesForSelectedGroup.length} regole · groups: [{groupCfg.selectedGroupId}]
          </span>
        </div>

        <div
          data-testid="pihole-group-rules-list"
          className="divide-y divide-[#E4EDF9] dark:divide-[#1E3764] rounded-[20px] bg-[#EEF4FC] dark:bg-[#0E1B33] overflow-hidden"
        >
          {rulesForSelectedGroup.length === 0 ? (
            <div className="px-4 py-4 text-xs text-[#52698A] dark:text-[#A3BBE0]">
              Nessuna regola personalizzata ancora inviata al gruppo ID {groupCfg.selectedGroupId}.
              Premi «Sincronizza Gruppo Ora» o usa Consenti/Blocca nella Console Companion qui sopra.
            </div>
          ) : (
            rulesForSelectedGroup.map((rule) => (
              <div
                key={`${rule.groupId}-${rule.domain}`}
                className="px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <CheckCircle2
                    className={`w-3.5 h-3.5 shrink-0 ${
                      rule.listType === 'allow'
                        ? 'text-[#047857] dark:text-[#6EE7B7]'
                        : 'text-[#E11D48] dark:text-[#FB7185]'
                    }`}
                    aria-hidden="true"
                  />
                  <span className="font-mono font-semibold text-[#0F1C2E] dark:text-[#F1F5F9] break-all">
                    {rule.domain}
                  </span>
                </div>
                <div className="flex items-center gap-2.5 text-[11px] font-mono tabular-nums text-[#52698A] dark:text-[#A3BBE0]">
                  <span
                    className={`font-semibold ${
                      rule.listType === 'allow'
                        ? 'text-[#047857] dark:text-[#6EE7B7]'
                        : 'text-[#E11D48] dark:text-[#FB7185]'
                    }`}
                  >
                    {rule.listType === 'allow' ? 'ALLOW' : 'DENY'}
                  </span>
                  <span>groups: [{rule.groupId}]</span>
                  <span>{rule.syncedAt}</span>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </section>
  );
};
