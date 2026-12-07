import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Plus,
  RefreshCw,
  Search,
  Settings,
  Trash2
} from 'lucide-react';
import {
  getActiveRuleCount,
  isValidDomainPattern,
  isValidIpv4,
  isValidSourceUrl,
  normalizeDomain
} from '../engine/filterEngine';
import type { AdAwayConfig } from '../engine/types';

interface ListsViewProps {
  config: AdAwayConfig;
  onToggleSource: (sourceId: string) => void;
  onAddSource: (label: string, url: string) => void;
  onDeleteSource: (sourceId: string) => void;
  onSyncSources: () => void;
  onAddRule: (list: 'blacklist' | 'whitelist', host: string, note?: string) => void;
  onDeleteRule: (list: 'blacklist' | 'whitelist', id: string) => void;
  onAddRedirection: (host: string, ip: string) => void;
  onDeleteRedirection: (id: string) => void;
  onOpenImportSettings: () => void;
}

type ListTab = 'sources' | 'blacklist' | 'whitelist' | 'redirections';

export const ListsView: React.FC<ListsViewProps> = ({
  config,
  onToggleSource,
  onAddSource,
  onDeleteSource,
  onSyncSources,
  onAddRule,
  onDeleteRule,
  onAddRedirection,
  onDeleteRedirection,
  onOpenImportSettings
}) => {
  const [activeTab, setActiveTab] = useState<ListTab>('sources');
  const [isUpdating, setIsUpdating] = useState(false);

  // Add Source Form
  const [srcLabel, setSrcLabel] = useState('');
  const [srcUrl, setSrcUrl] = useState('');
  const [srcError, setSrcError] = useState<string | null>(null);

  // Custom Rules Form
  const [ruleHost, setRuleHost] = useState('');
  const [ruleNote, setRuleNote] = useState('');
  const [ruleError, setRuleError] = useState<string | null>(null);
  const [ruleSearch, setRuleSearch] = useState('');

  // Redirection Form
  const [redirHost, setRedirHost] = useState('');
  const [redirIp, setRedirIp] = useState('192.168.1.50');
  const [redirError, setRedirError] = useState<string | null>(null);

  const enabledSourcesCount = useMemo(
    () => config.sources.filter((s) => s.enabled).length,
    [config.sources]
  );

  const activeRuleCount = useMemo(() => getActiveRuleCount(config), [config]);

  const latestUpdateStamp = useMemo(() => {
    const enabled = config.sources.filter((s) => s.enabled);
    if (enabled.length === 0) return 'Nessuna sorgente attiva';
    return enabled
      .map((s) => s.lastUpdated)
      .sort()
      .pop() ?? 'Aggiornato';
  }, [config.sources]);

  const filteredBlacklist = useMemo(() => {
    const q = ruleSearch.trim().toLowerCase();
    if (!q) return config.blacklist;
    return config.blacklist.filter((r) => r.host.toLowerCase().includes(q));
  }, [config.blacklist, ruleSearch]);

  const filteredWhitelist = useMemo(() => {
    const q = ruleSearch.trim().toLowerCase();
    if (!q) return config.whitelist;
    return config.whitelist.filter((r) => r.host.toLowerCase().includes(q));
  }, [config.whitelist, ruleSearch]);

  const handleTriggerUpdateLists = () => {
    setIsUpdating(true);
    onSyncSources();
    window.setTimeout(() => setIsUpdating(false), 500);
  };

  const handleAddSourceSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const label = srcLabel.trim();
    const url = srcUrl.trim();
    if (label.length < 3) {
      setSrcError('Inserisci un nome descrittivo per la lista (almeno 3 caratteri).');
      return;
    }
    if (!isValidSourceUrl(url)) {
      setSrcError('Inserisci un URL HTTPS valido (es. https://adaway.org/hosts.txt).');
      return;
    }
    setSrcError(null);
    onAddSource(label, url);
    setSrcLabel('');
    setSrcUrl('');
  };

  const handleAddRuleSubmit = (e: React.FormEvent, list: 'blacklist' | 'whitelist') => {
    e.preventDefault();
    const normalized = normalizeDomain(ruleHost);
    if (!isValidDomainPattern(normalized)) {
      setRuleError('Inserisci un dominio o wildcard valido (es. *.doubleclick.net).');
      return;
    }
    setRuleError(null);
    onAddRule(list, normalized, ruleNote.trim() || undefined);
    setRuleHost('');
    setRuleNote('');
  };

  const handleAddRedirSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const normalized = normalizeDomain(redirHost);
    if (!isValidDomainPattern(normalized) || normalized.includes('*')) {
      setRedirError('Inserisci un hostname esatto senza caratteri wildcard.');
      return;
    }
    if (!isValidIpv4(redirIp.trim())) {
      setRedirError('Inserisci un indirizzo IPv4 valido (es. 192.168.1.50).');
      return;
    }
    setRedirError(null);
    onAddRedirection(normalized, redirIp.trim());
    setRedirHost('');
  };

  return (
    <div className="space-y-6">
      {/* Header + Prominent Update Lists Primary CTA */}
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#0F1C2E] dark:text-[#F1F5F9]">
            Liste e Sorgenti DNS
          </h1>
          <p className="mt-1 text-sm text-[#4B6384] dark:text-[#A3BBE0]">
            Aggiorna le liste hosts attive e gestisci domini bloccati, consentiti e reindirizzamenti
            DNS locali.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            data-testid="lists-update-now-btn"
            onClick={handleTriggerUpdateLists}
            className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold rounded-full bg-[#3B82F6] hover:bg-[#2563EB] text-white transition-colors whitespace-nowrap cursor-pointer"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 ${isUpdating ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
            {isUpdating ? 'Aggiornamento...' : 'Aggiorna liste'}
          </button>

          <button
            type="button"
            onClick={onOpenImportSettings}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-semibold rounded-full bg-[#E3ECF9] dark:bg-[#142646] text-[#0F1C2E] dark:text-[#C7DDFE] hover:bg-[#D5E4FA] dark:hover:bg-[#1E3764] transition-colors whitespace-nowrap cursor-pointer"
          >
            <Settings className="w-3.5 h-3.5" aria-hidden="true" />
            Importa / Pi-hole
          </button>
        </div>
      </div>

      {/* Live Sync Summary Banner (Material 3 Tonal Card) */}
      <section
        aria-label="Stato aggiornamento liste hosts"
        className="bg-white dark:bg-[#142646] rounded-[24px] p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4"
      >
        <div className="flex items-center gap-3.5 min-w-0">
          <span className="w-10 h-10 rounded-full bg-[#C7DDFE] text-[#0B1528] inline-flex items-center justify-center shrink-0">
            <CheckCircle2 className="w-5 h-5" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <p className="text-sm font-semibold text-[#0F1C2E] dark:text-[#F1F5F9]">
              {activeRuleCount.toLocaleString('it-IT')} domini protetti · {enabledSourcesCount} di{' '}
              {config.sources.length} sorgenti attive
            </p>
            <p className="text-xs text-[#4B6384] dark:text-[#A3BBE0] mt-0.5">
              Ultimo aggiornamento: <span className="font-mono">{latestUpdateStamp}</span>
              {config.piHoleSync.enabled
                ? ` · Auto-Sync Pi-hole attivo ogni ${config.piHoleSync.intervalHours}h`
                : ' · Auto-Sync Pi-hole disattivato'}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleTriggerUpdateLists}
          className="px-4 py-2 text-xs font-semibold rounded-full bg-[#F0F5FC] dark:bg-[#1E3764] text-[#0F1C2E] dark:text-[#F1F5F9] hover:bg-[#E3ECF9] dark:hover:bg-[#27467C] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          Controlla aggiornamenti
        </button>
      </section>

      {/* Material 3 Expressive Pill Sub-Navigation */}
      <div
        role="tablist"
        aria-label="Categorie liste hosts"
        className="inline-flex flex-wrap p-1.5 rounded-full bg-[#E3ECF9] dark:bg-[#142646] gap-1"
      >
        {(
          [
            { id: 'sources', label: `Sorgenti (${config.sources.length})` },
            { id: 'blacklist', label: `Bloccati (${config.blacklist.length})` },
            { id: 'whitelist', label: `Consentiti (${config.whitelist.length})` },
            { id: 'redirections', label: `Redirect (${config.redirections.length})` }
          ] as { id: ListTab; label: string }[]
        ).map((tab) => {
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => {
                setActiveTab(tab.id);
                setRuleError(null);
              }}
              className={`px-4 py-1.5 text-xs font-semibold rounded-full transition-colors whitespace-nowrap cursor-pointer ${
                active
                  ? 'bg-[#C7DDFE] text-[#0B1528]'
                  : 'text-[#4B6384] dark:text-[#A3BBE0] hover:text-[#0F1C2E] dark:hover:text-[#F1F5F9]'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* TAB 1: HOSTS SOURCES */}
      {activeTab === 'sources' && (
        <div className="space-y-5">
          <div className="bg-white dark:bg-[#142646] rounded-[26px] p-4 sm:p-5 space-y-2.5">
            {config.sources.map((src) => (
              <div
                key={src.id}
                className="p-4 rounded-[20px] bg-[#F0F5FC] dark:bg-[#1E3764] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                    <h2 className="text-sm font-semibold text-[#0F1C2E] dark:text-[#F1F5F9]">
                      {src.label}
                    </h2>
                    <span className="text-xs text-[#4B6384] dark:text-[#A3BBE0]">
                      · {src.category}
                    </span>
                  </div>
                  <p className="font-mono text-xs text-[#3B5578] dark:text-[#8FB0DE] truncate">
                    {src.url}
                  </p>
                  <p className="text-xs text-[#4B6384] dark:text-[#A3BBE0] tabular-nums">
                    {src.entryCount.toLocaleString('it-IT')} domini · Aggiornata: {src.lastUpdated}
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    role="switch"
                    aria-checked={src.enabled}
                    aria-label={`Attiva o disattiva sorgente ${src.label}`}
                    onClick={() => onToggleSource(src.id)}
                    className={`px-4 py-1.5 text-xs font-semibold rounded-full transition-colors cursor-pointer ${
                      src.enabled
                        ? 'bg-[#3B82F6] text-white'
                        : 'bg-[#DCE7F7] dark:bg-[#142646] text-[#4B6384] dark:text-[#A3BBE0]'
                    }`}
                  >
                    {src.enabled ? 'Attiva' : 'Disattiva'}
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteSource(src.id)}
                    aria-label={`Elimina sorgente ${src.label}`}
                    className="p-2 rounded-full text-[#4B6384] dark:text-[#A3BBE0] hover:bg-[#DCE7F7] dark:hover:bg-[#142646] hover:text-[#E11D48] dark:hover:text-[#FDA4AF] transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          <form
            onSubmit={handleAddSourceSubmit}
            noValidate
            className="bg-white dark:bg-[#142646] rounded-[26px] p-5 sm:p-6 space-y-4"
          >
            <h3 className="text-sm font-semibold text-[#0F1C2E] dark:text-[#F1F5F9]">
              Aggiungi URL lista hosts manuale
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
              <div className="md:col-span-4">
                <label
                  htmlFor="source-label-input"
                  className="block text-xs text-[#4B6384] dark:text-[#A3BBE0] mb-1.5"
                >
                  Nome sorgente
                </label>
                <input
                  id="source-label-input"
                  type="text"
                  value={srcLabel}
                  onChange={(e) => setSrcLabel(e.target.value)}
                  placeholder="es. Firebog Tracking"
                  className="w-full px-4 py-2.5 text-sm bg-[#F0F5FC] dark:bg-[#1E3764] rounded-2xl text-[#0F1C2E] dark:text-[#F1F5F9] placeholder:text-[#7D95B8] focus:outline-none focus:ring-2 focus:ring-[#3B82F6]"
                />
              </div>
              <div className="md:col-span-6">
                <label
                  htmlFor="source-url-input"
                  className="block text-xs text-[#4B6384] dark:text-[#A3BBE0] mb-1.5"
                >
                  URL file hosts (HTTPS)
                </label>
                <input
                  id="source-url-input"
                  type="url"
                  value={srcUrl}
                  onChange={(e) => setSrcUrl(e.target.value)}
                  placeholder="https://v.firebog.net/hosts/Easyprivacy.txt"
                  className="w-full px-4 py-2.5 text-sm font-mono bg-[#F0F5FC] dark:bg-[#1E3764] rounded-2xl text-[#0F1C2E] dark:text-[#F1F5F9] placeholder:text-[#7D95B8] focus:outline-none focus:ring-2 focus:ring-[#3B82F6]"
                />
              </div>
              <div className="md:col-span-2 flex items-end">
                <button
                  type="submit"
                  className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-sm font-semibold rounded-full bg-[#3B82F6] hover:bg-[#2563EB] text-white transition-colors whitespace-nowrap cursor-pointer"
                >
                  <Plus className="w-4 h-4" aria-hidden="true" />
                  Aggiungi
                </button>
              </div>
            </div>
            {srcError && (
              <p role="alert" className="text-xs text-[#E11D48] dark:text-[#FDA4AF]">
                {srcError}
              </p>
            )}
          </form>
        </div>
      )}

      {/* TAB 2 & 3: BLACKLIST & WHITELIST */}
      {(activeTab === 'blacklist' || activeTab === 'whitelist') && (
        <div className="space-y-5">
          <form
            onSubmit={(e) => handleAddRuleSubmit(e, activeTab)}
            noValidate
            className="bg-white dark:bg-[#142646] rounded-[26px] p-5 sm:p-6 space-y-4"
          >
            <h2 className="text-sm font-semibold text-[#0F1C2E] dark:text-[#F1F5F9]">
              {activeTab === 'blacklist'
                ? 'Aggiungi dominio alla Lista Bloccati (supporta wildcard *)'
                : 'Aggiungi dominio alla Lista Consentiti (priorità assoluta)'}
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
              <div className="md:col-span-5">
                <label
                  htmlFor="rule-host-input"
                  className="block text-xs text-[#4B6384] dark:text-[#A3BBE0] mb-1.5"
                >
                  Dominio o wildcard
                </label>
                <input
                  id="rule-host-input"
                  type="text"
                  value={ruleHost}
                  onChange={(e) => setRuleHost(e.target.value)}
                  placeholder={activeTab === 'blacklist' ? '*.ads.example.com' : 'ota.oneplus.com'}
                  className="w-full px-4 py-2.5 text-sm font-mono bg-[#F0F5FC] dark:bg-[#1E3764] rounded-2xl text-[#0F1C2E] dark:text-[#F1F5F9] placeholder:text-[#7D95B8] focus:outline-none focus:ring-2 focus:ring-[#3B82F6]"
                />
              </div>
              <div className="md:col-span-5">
                <label
                  htmlFor="rule-note-input"
                  className="block text-xs text-[#4B6384] dark:text-[#A3BBE0] mb-1.5"
                >
                  Nota opzionale
                </label>
                <input
                  id="rule-note-input"
                  type="text"
                  value={ruleNote}
                  onChange={(e) => setRuleNote(e.target.value)}
                  placeholder="Motivo della regola..."
                  className="w-full px-4 py-2.5 text-sm bg-[#F0F5FC] dark:bg-[#1E3764] rounded-2xl text-[#0F1C2E] dark:text-[#F1F5F9] placeholder:text-[#7D95B8] focus:outline-none focus:ring-2 focus:ring-[#3B82F6]"
                />
              </div>
              <div className="md:col-span-2 flex items-end">
                <button
                  type="submit"
                  className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-sm font-semibold rounded-full bg-[#3B82F6] hover:bg-[#2563EB] text-white transition-colors whitespace-nowrap cursor-pointer"
                >
                  <Plus className="w-4 h-4" aria-hidden="true" />
                  Salva
                </button>
              </div>
            </div>
            {ruleError && (
              <p role="alert" className="text-xs text-[#E11D48] dark:text-[#FDA4AF]">
                {ruleError}
              </p>
            )}
          </form>

          <div className="bg-white dark:bg-[#142646] rounded-[26px] p-4 sm:p-5 space-y-3">
            <div className="relative max-w-sm">
              <Search
                className="w-4 h-4 text-[#6B84A8] dark:text-[#84A2CE] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <label htmlFor="rules-filter-input" className="sr-only">
                Filtra regole
              </label>
              <input
                id="rules-filter-input"
                type="search"
                value={ruleSearch}
                onChange={(e) => setRuleSearch(e.target.value)}
                placeholder="Filtra domini..."
                className="w-full pl-10 pr-4 py-2 text-xs bg-[#F0F5FC] dark:bg-[#1E3764] rounded-full text-[#0F1C2E] dark:text-[#F1F5F9] placeholder:text-[#7D95B8] focus:outline-none focus:ring-2 focus:ring-[#3B82F6]"
              />
            </div>

            <div className="space-y-2">
              {(activeTab === 'blacklist' ? filteredBlacklist : filteredWhitelist).map((rule) => (
                <div
                  key={rule.id}
                  className="px-4 py-3 rounded-[18px] bg-[#F0F5FC] dark:bg-[#1E3764] flex items-center justify-between gap-4"
                >
                  <div className="min-w-0">
                    <p className="font-mono text-xs font-semibold text-[#0F1C2E] dark:text-[#F1F5F9] truncate">
                      {rule.host}
                    </p>
                    {rule.note && (
                      <p className="text-xs text-[#4B6384] dark:text-[#A3BBE0] mt-0.5">
                        {rule.note} · {rule.addedAt}
                      </p>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => onDeleteRule(activeTab, rule.id)}
                    aria-label={`Rimuovi ${rule.host}`}
                    className="p-1.5 rounded-full text-[#4B6384] dark:text-[#A3BBE0] hover:text-[#E11D48] dark:hover:text-[#FDA4AF] cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>
              ))}
              {(activeTab === 'blacklist' ? filteredBlacklist : filteredWhitelist).length === 0 && (
                <div className="p-6 text-center text-sm text-[#4B6384] dark:text-[#A3BBE0]">
                  Nessuna regola trovata.
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: REDIRECTIONS */}
      {activeTab === 'redirections' && (
        <div className="space-y-5">
          <form
            onSubmit={handleAddRedirSubmit}
            noValidate
            className="bg-white dark:bg-[#142646] rounded-[26px] p-5 sm:p-6 space-y-4"
          >
            <h2 className="text-sm font-semibold text-[#0F1C2E] dark:text-[#F1F5F9]">
              Reindirizzamento DNS locale (Host → IPv4)
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
              <div className="md:col-span-6">
                <label
                  htmlFor="redir-host-input"
                  className="block text-xs text-[#4B6384] dark:text-[#A3BBE0] mb-1.5"
                >
                  Hostname
                </label>
                <input
                  id="redir-host-input"
                  type="text"
                  value={redirHost}
                  onChange={(e) => setRedirHost(e.target.value)}
                  placeholder="nas.casa.lan"
                  className="w-full px-4 py-2.5 text-sm font-mono bg-[#F0F5FC] dark:bg-[#1E3764] rounded-2xl text-[#0F1C2E] dark:text-[#F1F5F9] placeholder:text-[#7D95B8] focus:outline-none focus:ring-2 focus:ring-[#3B82F6]"
                />
              </div>
              <div className="md:col-span-4">
                <label
                  htmlFor="redir-ip-input"
                  className="block text-xs text-[#4B6384] dark:text-[#A3BBE0] mb-1.5"
                >
                  IPv4 destinazione
                </label>
                <input
                  id="redir-ip-input"
                  type="text"
                  value={redirIp}
                  onChange={(e) => setRedirIp(e.target.value)}
                  placeholder="192.168.1.50"
                  className="w-full px-4 py-2.5 text-sm font-mono bg-[#F0F5FC] dark:bg-[#1E3764] rounded-2xl text-[#0F1C2E] dark:text-[#F1F5F9] placeholder:text-[#7D95B8] focus:outline-none focus:ring-2 focus:ring-[#3B82F6]"
                />
              </div>
              <div className="md:col-span-2 flex items-end">
                <button
                  type="submit"
                  className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-sm font-semibold rounded-full bg-[#3B82F6] hover:bg-[#2563EB] text-white transition-colors whitespace-nowrap cursor-pointer"
                >
                  <Plus className="w-4 h-4" aria-hidden="true" />
                  Salva
                </button>
              </div>
            </div>
            {redirError && (
              <p role="alert" className="text-xs text-[#E11D48] dark:text-[#FDA4AF]">
                {redirError}
              </p>
            )}
          </form>

          <div className="bg-white dark:bg-[#142646] rounded-[26px] p-4 sm:p-5 space-y-2">
            {config.redirections.map((redir) => (
              <div
                key={redir.id}
                className="px-4 py-3 rounded-[18px] bg-[#F0F5FC] dark:bg-[#1E3764] flex items-center justify-between gap-4"
              >
                <div className="font-mono text-xs flex flex-wrap items-center gap-2">
                  <span className="font-semibold text-[#0F1C2E] dark:text-[#F1F5F9]">
                    {redir.host}
                  </span>
                  <span className="text-[#4B6384] dark:text-[#8FB0DE]">→</span>
                  <span className="text-[#2563EB] dark:text-[#93C5FD] tabular-nums">
                    {redir.ip}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => onDeleteRedirection(redir.id)}
                  aria-label={`Rimuovi reindirizzamento ${redir.host}`}
                  className="p-1.5 rounded-full text-[#4B6384] dark:text-[#A3BBE0] hover:text-[#E11D48] dark:hover:text-[#FDA4AF] cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
