import React, { useEffect, useMemo, useState } from 'react';
import {
  Baby,
  CheckCircle2,
  Copy,
  KeyRound,
  Lock,
  QrCode,
  ShieldCheck,
  Sliders,
  Upload,
  Users
} from 'lucide-react';
import {
  buildPortableFamilyProfile,
  decryptFamilyProfileAesGcm,
  encryptFamilyProfileAesGcm,
  generateQrMatrix,
  type PortableFamilyProfile
} from '../engine/nextLevelShieldEngine';
import type { AdAwayConfig, FamilyPresetId, FamilyQrSettings } from '../engine/types';

interface FamilyQrZeroScamCardProps {
  config: AdAwayConfig;
  onUpdateFamilyQr: (patch: Partial<FamilyQrSettings>) => void;
  onApplyFamilyPreset: (preset: FamilyPresetId) => void;
  onImportDecryptedProfile: (profile: PortableFamilyProfile) => void;
  onNotify: (msg: string) => void;
}

const PRESET_CARDS: {
  id: FamilyPresetId;
  label: string;
  subtitle: string;
  icon: React.ReactNode;
}[] = [
  {
    id: 'parents_zero_scam',
    label: 'Genitori (Anti-Truffa)',
    subtitle: '1 tasto · NRD 30g + SMS Banche al massimo',
    icon: <Users className="w-4 h-4" aria-hidden="true" />
  },
  {
    id: 'kids_safesearch',
    label: 'Bambini (SafeSearch)',
    subtitle: 'AdGuard Family + filtro contenuti adulti',
    icon: <Baby className="w-4 h-4" aria-hidden="true" />
  },
  {
    id: 'standard',
    label: 'Standard',
    subtitle: 'Tutti i controlli avanzati sbloccati',
    icon: <Sliders className="w-4 h-4" aria-hidden="true" />
  }
];

export const FamilyQrZeroScamCard: React.FC<FamilyQrZeroScamCardProps> = ({
  config,
  onUpdateFamilyQr,
  onApplyFamilyPreset,
  onImportDecryptedProfile,
  onNotify
}) => {
  const fam = config.familyQr;
  const [pin, setPin] = useState('4829');
  const [encryptedPayload, setEncryptedPayload] = useState<string>('');
  const [cryptoError, setCryptoError] = useState<string | null>(null);
  const [importPayload, setImportPayload] = useState('');
  const [importPin, setImportPin] = useState('4829');
  const [importStatus, setImportStatus] = useState<string | null>(null);

  const portableProfile = useMemo(() => buildPortableFamilyProfile(config), [config]);

  useEffect(() => {
    let cancelled = false;
    const run = async () => {
      if (pin.trim().length < 4) {
        setCryptoError('Inserisci un PIN di almeno 4 cifre/caratteri.');
        return;
      }
      try {
        const cipher = await encryptFamilyProfileAesGcm(portableProfile, pin);
        if (!cancelled) {
          setEncryptedPayload(cipher);
          setCryptoError(null);
        }
      } catch (err) {
        if (!cancelled) {
          setCryptoError(err instanceof Error ? err.message : 'Errore cifratura AES-256-GCM');
        }
      }
    };
    void run();
    return () => {
      cancelled = true;
    };
  }, [portableProfile, pin]);

  const qrMatrix = useMemo(
    () => generateQrMatrix(encryptedPayload || 'NSQR1:PENDING'),
    [encryptedPayload]
  );

  const handleCopyPayload = async () => {
    if (!encryptedPayload) return;
    try {
      await navigator.clipboard.writeText(encryptedPayload);
      onUpdateFamilyQr({ lastExportedAt: new Date().toTimeString().slice(0, 5) });
      onNotify('Payload QR cifrato AES-256 copiato negli appunti.');
    } catch {
      onNotify('Payload QR cifrato pronto per il trasferimento offline.');
    }
  };

  const handleDecryptAndImport = async (e: React.FormEvent) => {
    e.preventDefault();
    const candidate = importPayload.trim() || encryptedPayload;
    if (!candidate) return;
    try {
      const profile = await decryptFamilyProfileAesGcm(candidate, importPin);
      onImportDecryptedProfile(profile);
      setImportStatus(
        `Profilo decifrato (${profile.preset}) · ${profile.enabledSourceIds.length} liste sincronizzate.`
      );
    } catch {
      setImportStatus('PIN errato o codice QR corrotto: decifratura AES-256-GCM rifiutata.');
    }
  };

  return (
    <section
      aria-label="Modalità Zero-Truffe e Clone QR Cifrato Famiglia"
      className="bg-white dark:bg-[#142646] rounded-[26px] p-5 sm:p-6 space-y-5"
    >
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-[14px] bg-[#E3ECF9] dark:bg-[#1E3764] text-[#2563EB] dark:text-[#60A5FA] flex items-center justify-center shrink-0">
            <QrCode className="w-5 h-5" aria-hidden="true" />
          </div>
          <div>
            <h2 className="text-base sm:text-lg font-semibold text-[#0F1C2E] dark:text-[#F1F5F9]">
              Famiglia, Modalità «Zero-Truffe» &amp; Clone QR Cifrato
            </h2>
            <p className="text-xs text-[#4B6384] dark:text-[#A3BBE0] mt-0.5">
              Proteggi lo smartphone di genitori o familiari in 10 secondi con un QR locale AES-256
              (zero cloud, zero account, nessun token esportato).
            </p>
          </div>
        </div>

        <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#DCFCE7] dark:bg-[#0E3335] text-[#047857] dark:text-[#6EE7B7] text-xs font-semibold self-start sm:self-auto whitespace-nowrap">
          <Lock className="w-3.5 h-3.5" aria-hidden="true" />
          <span>AES-256-GCM Locale · Zero Cloud</span>
        </span>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[260px_1fr] gap-5 items-start">
        {/* Left: Crisp Glowing Nordic Sapphire QR Card */}
        <div className="rounded-[22px] bg-[#0B1528] p-4 flex flex-col items-center text-center space-y-3 border border-[#22375C]">
          <div className="p-3 rounded-[18px] bg-[#0E1B33] border-2 border-[#C7DDFE]/80 shadow-[0_0_24px_rgba(59,130,246,0.28)]">
            <svg
              viewBox={`0 0 ${qrMatrix.length} ${qrMatrix.length}`}
              className="w-44 h-44"
              role="img"
              aria-label="Codice QR cifrato AES-256 NextShield Famiglia"
            >
              <rect width={qrMatrix.length} height={qrMatrix.length} fill="#0E1B33" />
              {qrMatrix.map((row, r) =>
                row.map((dark, c) =>
                  dark ? (
                    <rect
                      key={`${r}-${c}`}
                      x={c}
                      y={r}
                      width={0.92}
                      height={0.92}
                      rx={0.18}
                      fill="#C7DDFE"
                    />
                  ) : null
                )
              )}
            </svg>
          </div>

          <div className="space-y-1">
            <p className="text-sm font-semibold text-[#F1F5F9]">
              Proteggi un altro telefono in 10s
            </p>
            <p className="text-[11px] text-[#A3BBE0]">
              Clona {portableProfile.enabledSourceIds.length} liste, banche fidate e Scudo
              Anti-Phishing NRD ({portableProfile.nrdWindowDays}g)
            </p>
          </div>

          <div className="w-full space-y-2 pt-1">
            <label className="block text-left">
              <span className="text-[11px] font-medium text-[#A3BBE0] flex items-center gap-1 mb-1">
                <KeyRound className="w-3 h-3" aria-hidden="true" />
                PIN cifratura QR (min 4 caratteri)
              </span>
              <input
                type="text"
                value={pin}
                onChange={(e) => setPin(e.target.value)}
                aria-label="PIN cifratura QR"
                className="w-full px-3 py-1.5 rounded-full bg-[#142646] border border-[#2D4B82] text-xs font-mono text-[#F1F5F9] focus:outline-none focus:ring-2 focus:ring-[#3B82F6]"
              />
            </label>
            {cryptoError && <p className="text-[11px] text-[#FDA4AF]">{cryptoError}</p>}
            <button
              type="button"
              onClick={handleCopyPayload}
              disabled={!encryptedPayload}
              className="w-full inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-full bg-[#3B82F6] hover:bg-[#2563EB] disabled:opacity-50 text-white text-xs font-semibold cursor-pointer transition-colors"
            >
              <Copy className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Copia Codice QR Cifrato</span>
            </button>
          </div>
        </div>

        {/* Right: Zero-Scam Simple Mode + Family Presets + Offline Decrypt Tester */}
        <div className="space-y-4">
          {/* Modalità Semplice Zero-Truffe */}
          <div className="rounded-[20px] bg-[#F0F5FC] dark:bg-[#0E1B33] p-4 flex items-center justify-between gap-4 border border-[#D6E3F4] dark:border-[#1E3764]">
            <div className="flex items-start gap-3">
              <div className="w-11 h-11 rounded-[16px] bg-[#DCFCE7] dark:bg-[#0E3335] text-[#047857] dark:text-[#6EE7B7] flex items-center justify-center shrink-0">
                <ShieldCheck className="w-6 h-6" aria-hidden="true" />
              </div>
              <div>
                <p className="text-sm font-semibold text-[#0F1C2E] dark:text-[#F1F5F9]">
                  Modalità Semplice «Zero-Truffe»
                </p>
                <p className="text-xs text-[#4B6384] dark:text-[#A3BBE0] mt-0.5">
                  Ideale per genitori e anziani: 1 solo interruttore sul telefono, impostazioni
                  avanzate bloccate e difesa SMS/NRD al massimo. Attivala per vederla live sul
                  OnePlus 15 qui accanto.
                </p>
              </div>
            </div>
            <button
              type="button"
              role="switch"
              data-testid="toggle-simple-zero-scam-mode"
              aria-checked={fam.simpleModeEnabled}
              aria-label="Attiva Modalità Semplice Zero-Truffe"
              onClick={() => onUpdateFamilyQr({ simpleModeEnabled: !fam.simpleModeEnabled })}
              className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors cursor-pointer focus:outline-none focus:ring-2 focus:ring-[#10B981] ${
                fam.simpleModeEnabled
                  ? 'bg-[#10B981]'
                  : 'bg-[#CBD5E1] dark:bg-[#22375C]'
              }`}
            >
              <span
                className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform ${
                  fam.simpleModeEnabled ? 'translate-x-6' : 'translate-x-1'
                }`}
              />
            </button>
          </div>

          {/* Preset Famiglia */}
          <div className="space-y-2">
            <p className="text-xs font-semibold text-[#0F1C2E] dark:text-[#F1F5F9]">
              Preset Rapidi Famiglia
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {PRESET_CARDS.map((preset) => {
                const active = fam.activePreset === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => onApplyFamilyPreset(preset.id)}
                    aria-pressed={active}
                    className={`p-3 rounded-[18px] text-left transition-colors cursor-pointer border ${
                      active
                        ? 'bg-[#E3ECF9] dark:bg-[#1E3764] border-[#3B82F6] text-[#0F1C2E] dark:text-[#F1F5F9]'
                        : 'bg-[#F0F5FC] dark:bg-[#0E1B33] border-transparent text-[#4B6384] dark:text-[#A3BBE0] hover:border-[#3B82F6]/40'
                    }`}
                  >
                    <div className="flex items-center gap-2 text-xs font-semibold text-[#0F1C2E] dark:text-[#F1F5F9]">
                      <span className="text-[#2563EB] dark:text-[#60A5FA]">{preset.icon}</span>
                      <span>{preset.label}</span>
                    </div>
                    <p className="text-[11px] text-[#52698A] dark:text-[#A3BBE0] mt-1">
                      {preset.subtitle}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* What to include + Test Decrypt */}
          <div className="rounded-[20px] bg-[#F0F5FC] dark:bg-[#0E1B33] p-4 space-y-3">
            <div className="flex flex-wrap gap-4 text-xs">
              <label className="inline-flex items-center gap-2 cursor-pointer text-[#0F1C2E] dark:text-[#C7DDFE]">
                <input
                  type="checkbox"
                  checked={fam.includeTrustedBanks}
                  onChange={(e) => onUpdateFamilyQr({ includeTrustedBanks: e.target.checked })}
                  className="accent-[#3B82F6]"
                />
                <span>Includi banche protette &amp; eccezioni</span>
              </label>
              <label className="inline-flex items-center gap-2 cursor-pointer text-[#0F1C2E] dark:text-[#C7DDFE]">
                <input
                  type="checkbox"
                  checked={fam.includeCustomRules}
                  onChange={(e) => onUpdateFamilyQr({ includeCustomRules: e.target.checked })}
                  className="accent-[#3B82F6]"
                />
                <span>Includi blacklist/whitelist personali</span>
              </label>
            </div>

            <form
              onSubmit={handleDecryptAndImport}
              className="pt-3 border-t border-[#D6E3F4] dark:border-[#1E3764] space-y-2"
            >
              <p className="text-xs font-semibold text-[#0F1C2E] dark:text-[#F1F5F9]">
                Verifica o importa un codice QR cifrato (AES-256-GCM)
              </p>
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="text"
                  value={importPayload}
                  onChange={(e) => setImportPayload(e.target.value)}
                  placeholder="Lascia vuoto per testare il QR sopra, oppure incolla NSQR1:..."
                  aria-label="Incolla codice QR cifrato NSQR1"
                  className="flex-1 min-w-0 px-3 py-1.5 rounded-full bg-white dark:bg-[#142646] border border-[#D6E3F4] dark:border-[#22375C] text-xs font-mono text-[#0F1C2E] dark:text-[#F1F5F9]"
                />
                <input
                  type="text"
                  value={importPin}
                  onChange={(e) => setImportPin(e.target.value)}
                  placeholder="PIN"
                  aria-label="PIN per decifrare QR"
                  className="w-24 px-3 py-1.5 rounded-full bg-white dark:bg-[#142646] border border-[#D6E3F4] dark:border-[#22375C] text-xs font-mono text-[#0F1C2E] dark:text-[#F1F5F9]"
                />
                <button
                  type="submit"
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-1.5 rounded-full bg-[#1E3764] hover:bg-[#27467C] text-white text-xs font-semibold whitespace-nowrap cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Decifra &amp; Applica</span>
                </button>
              </div>
              {importStatus && (
                <p className="text-[11px] flex items-center gap-1.5 text-[#047857] dark:text-[#6EE7B7]">
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>{importStatus}</span>
                </p>
              )}
            </form>
          </div>
        </div>
      </div>
    </section>
  );
};
