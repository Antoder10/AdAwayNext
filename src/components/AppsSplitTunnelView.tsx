import React, { useMemo, useState } from 'react';
import { Plus, Search } from 'lucide-react';
import type { AdAwayConfig, AppCategory } from '../engine/types';

interface AppsSplitTunnelViewProps {
  config: AdAwayConfig;
  onToggleAppBypass: (packageName: string) => void;
  onAddApp: (packageName: string, appName: string, category: AppCategory) => void;
}

const PACKAGE_REGEX = /^[a-z][a-z0-9_]*(\.[a-z0-9_]+)+$/i;

const CATEGORIES: ('Tutte' | AppCategory)[] = [
  'Tutte',
  'Sistema ColorOS',
  'Finanza e Banca',
  'Media e Browser',
  'Social e Messaggi'
];

export const AppsSplitTunnelView: React.FC<AppsSplitTunnelViewProps> = ({
  config,
  onToggleAppBypass,
  onAddApp
}) => {
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState<'Tutte' | AppCategory>('Tutte');
  const [newPkg, setNewPkg] = useState('');
  const [newName, setNewName] = useState('');
  const [newCategory, setNewCategory] = useState<AppCategory>('Sistema ColorOS');
  const [formError, setFormError] = useState<string | null>(null);

  const bypassedCount = useMemo(
    () => config.apps.filter((app) => app.bypassed).length,
    [config.apps]
  );

  const filteredApps = useMemo(() => {
    const q = search.trim().toLowerCase();
    return config.apps.filter((app) => {
      if (category !== 'Tutte' && app.category !== category) return false;
      if (!q) return true;
      return (
        app.appName.toLowerCase().includes(q) ||
        app.packageName.toLowerCase().includes(q)
      );
    });
  }, [config.apps, search, category]);

  const handleAddAppSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const pkg = newPkg.trim();
    const name = newName.trim();
    if (!name) {
      setFormError("Inserisci il nome dell'applicazione.");
      return;
    }
    if (!PACKAGE_REGEX.test(pkg)) {
      setFormError('Inserisci un nome pacchetto Android valido (es. com.oplus.wallet).');
      return;
    }
    if (config.apps.some((a) => a.packageName === pkg)) {
      setFormError('Questo pacchetto è già presente nella lista.');
      return;
    }
    setFormError(null);
    onAddApp(pkg, name, newCategory);
    setNewPkg('');
    setNewName('');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#0F1C2E] dark:text-[#F1F5F9]">
            App e Split Tunnel (OnePlus 15)
          </h1>
          <p className="mt-1 text-sm text-[#4B6384] dark:text-[#A3BBE0]">
            Le app in bypass vengono inserite in{' '}
            <code className="font-mono text-xs text-[#1E3A8A] dark:text-[#C7DDFE]">
              VpnService.Builder.addDisallowedApplication()
            </code>{' '}
            per proteggere OTA ColorOS 16, Android Auto e app bancarie.
          </p>
        </div>

        <div className="px-4 py-2 rounded-full bg-[#E3ECF9] dark:bg-[#142646] text-xs font-medium text-[#1E3A8A] dark:text-[#C7DDFE] tabular-nums whitespace-nowrap self-start sm:self-auto">
          {bypassedCount} / {config.apps.length} app in bypass
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
        <div
          role="group"
          aria-label="Filtra per categoria app"
          className="inline-flex flex-wrap p-1.5 bg-[#E3ECF9] dark:bg-[#142646] rounded-full gap-1"
        >
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={`px-3.5 py-1.5 text-xs font-medium rounded-full transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                category === cat
                  ? 'bg-[#C7DDFE] text-[#0B1528] font-semibold'
                  : 'text-[#4B6384] dark:text-[#A3BBE0] hover:text-[#0F1C2E] dark:hover:text-[#F1F5F9]'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        <div className="relative w-full lg:w-64">
          <Search
            className="w-4 h-4 text-[#6B84A8] dark:text-[#84A2CE] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <label htmlFor="apps-search-input" className="sr-only">
            Cerca app o pacchetto Android
          </label>
          <input
            id="apps-search-input"
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cerca app o com.oplus..."
            className="w-full pl-10 pr-4 py-2.5 text-xs bg-white dark:bg-[#142646] rounded-full text-[#0F1C2E] dark:text-[#F1F5F9] placeholder:text-[#7D95B8] focus:outline-none focus:ring-2 focus:ring-[#3B82F6]"
          />
        </div>
      </div>

      {/* App List Container */}
      <section
        aria-label="Elenco applicazioni Split Tunnel"
        className="bg-white dark:bg-[#142646] rounded-[26px] p-4 sm:p-5 space-y-2.5"
      >
        {filteredApps.map((app) => (
          <div
            key={app.packageName}
            className="p-4 rounded-[20px] bg-[#F0F5FC] dark:bg-[#1E3764] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 transition-colors"
          >
            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                <h3 className="text-sm font-semibold text-[#0F1C2E] dark:text-[#F1F5F9]">
                  {app.appName}
                </h3>
                <span className="text-xs text-[#4B6384] dark:text-[#A3BBE0]">
                  · {app.category}
                  {app.recommendedBypass ? ' · Consigliato' : ''}
                </span>
              </div>
              <p className="font-mono text-xs text-[#3B5578] dark:text-[#8FB0DE] truncate">
                {app.packageName}
              </p>
              <p className="text-xs text-[#4B6384] dark:text-[#A3BBE0]">{app.reason}</p>
            </div>

            <button
              type="button"
              role="switch"
              aria-checked={app.bypassed}
              aria-label={`Split Tunnel per ${app.appName} (${app.packageName})`}
              onClick={() => onToggleAppBypass(app.packageName)}
              className={`px-4 py-2 text-xs font-semibold rounded-full transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                app.bypassed
                  ? 'bg-[#C7DDFE] text-[#0B1528]'
                  : 'bg-[#DCE7F7] dark:bg-[#142646] text-[#334E73] dark:text-[#C7DDFE]'
              }`}
            >
              {app.bypassed ? 'Bypass attivo' : 'Traffico filtrato'}
            </button>
          </div>
        ))}
        {filteredApps.length === 0 && (
          <div className="p-8 text-center text-sm text-[#4B6384] dark:text-[#A3BBE0]">
            Nessuna applicazione corrisponde alla ricerca.
          </div>
        )}
      </section>

      {/* Add Custom Package */}
      <form
        onSubmit={handleAddAppSubmit}
        noValidate
        className="bg-white dark:bg-[#142646] rounded-[26px] p-5 sm:p-6 space-y-4"
      >
        <h2 className="text-base font-semibold text-[#0F1C2E] dark:text-[#F1F5F9]">
          Aggiungi pacchetto Android personalizzato
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <div className="md:col-span-3">
            <label
              htmlFor="new-app-name"
              className="block text-xs text-[#4B6384] dark:text-[#A3BBE0] mb-1.5"
            >
              Nome app
            </label>
            <input
              id="new-app-name"
              type="text"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="es. Fineco"
              className="w-full px-4 py-2.5 text-sm bg-[#F0F5FC] dark:bg-[#1E3764] rounded-2xl text-[#0F1C2E] dark:text-[#F1F5F9] placeholder:text-[#7D95B8] focus:outline-none focus:ring-2 focus:ring-[#3B82F6]"
            />
          </div>
          <div className="md:col-span-4">
            <label
              htmlFor="new-app-pkg"
              className="block text-xs text-[#4B6384] dark:text-[#A3BBE0] mb-1.5"
            >
              Package ID
            </label>
            <input
              id="new-app-pkg"
              type="text"
              value={newPkg}
              onChange={(e) => setNewPkg(e.target.value)}
              placeholder="com.fineco.it"
              className="w-full px-4 py-2.5 text-sm font-mono bg-[#F0F5FC] dark:bg-[#1E3764] rounded-2xl text-[#0F1C2E] dark:text-[#F1F5F9] placeholder:text-[#7D95B8] focus:outline-none focus:ring-2 focus:ring-[#3B82F6]"
            />
          </div>
          <div className="md:col-span-3">
            <label
              htmlFor="new-app-cat"
              className="block text-xs text-[#4B6384] dark:text-[#A3BBE0] mb-1.5"
            >
              Categoria
            </label>
            <select
              id="new-app-cat"
              value={newCategory}
              onChange={(e) => setNewCategory(e.target.value as AppCategory)}
              className="w-full px-4 py-2.5 text-sm bg-[#F0F5FC] dark:bg-[#1E3764] rounded-2xl text-[#0F1C2E] dark:text-[#F1F5F9] focus:outline-none focus:ring-2 focus:ring-[#3B82F6]"
            >
              <option value="Sistema ColorOS">Sistema ColorOS</option>
              <option value="Finanza e Banca">Finanza e Banca</option>
              <option value="Media e Browser">Media e Browser</option>
              <option value="Social e Messaggi">Social e Messaggi</option>
            </select>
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
        {formError && (
          <p role="alert" className="text-xs text-[#E11D48] dark:text-[#FDA4AF]">
            {formError}
          </p>
        )}
      </form>
    </div>
  );
};
