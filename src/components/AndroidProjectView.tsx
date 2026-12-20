import React, { useMemo, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Copy,
  Download,
  FileCode2,
  KeyRound,
  RotateCcw,
  ShieldCheck,
  XCircle
} from 'lucide-react';
import { auditAndroidProject } from '../engine/androidProjectAudit';
import { generateAndroidProject } from '../engine/androidProjectGenerator';
import type { AdAwayConfig, GeneratedProjectFile } from '../engine/types';

const KEYTOOL_CMD =
  'keytool -genkeypair -v -keystore adawaynext-release.jks -alias adawaynext -keyalg RSA -keysize 2048 -validity 10000';
const BASE64_MAC_LINUX_CMD = 'base64 -i adawaynext-release.jks | tr -d "\\n"';
const BASE64_WINDOWS_CMD =
  '[Convert]::ToBase64String([IO.File]::ReadAllBytes("adawaynext-release.jks"))';

interface AndroidProjectViewProps {
  config: AdAwayConfig;
  onDownloadZip: () => void;
  onExportJsonBackup: () => void;
  onResetDefaults: () => void;
  onNotify: (msg: string) => void;
}

export const AndroidProjectView: React.FC<AndroidProjectViewProps> = ({
  config,
  onDownloadZip,
  onExportJsonBackup,
  onResetDefaults,
  onNotify
}) => {
  const files = useMemo(() => generateAndroidProject(config), [config]);
  const auditChecks = useMemo(() => auditAndroidProject(files), [files]);
  const passedCount = useMemo(
    () => auditChecks.filter((c) => c.passed).length,
    [auditChecks]
  );

  const [selectedPath, setSelectedPath] = useState<string>(
    '.github/workflows/build-apk.yml'
  );
  const [copiedFile, setCopiedFile] = useState(false);
  const [copiedCmdId, setCopiedCmdId] = useState<string | null>(null);

  const activeFile: GeneratedProjectFile =
    files.find((f) => f.path === selectedPath) ?? files[0];

  const groupedFiles = useMemo(() => {
    const groups = new Map<GeneratedProjectFile['category'], GeneratedProjectFile[]>();
    for (const file of files) {
      const list = groups.get(file.category) ?? [];
      list.push(file);
      groups.set(file.category, list);
    }
    return Array.from(groups.entries());
  }, [files]);

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(activeFile.content);
      setCopiedFile(true);
      onNotify(`Copiato ${activeFile.path} negli appunti.`);
      window.setTimeout(() => setCopiedFile(false), 1800);
    } catch {
      onNotify('Copia non disponibile: usa Scarica progetto Android (.zip).');
    }
  };

  const handleCopyCommand = async (id: string, command: string, label: string) => {
    try {
      await navigator.clipboard.writeText(command);
      setCopiedCmdId(id);
      onNotify(`Copiato ${label} negli appunti.`);
      window.setTimeout(() => setCopiedCmdId(null), 1800);
    } catch {
      onNotify('Copia non disponibile in questo browser.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#0F1C2E] dark:text-[#F1F5F9]">
            Progetto Android 16 (Kotlin · Gradle · GitHub CI)
          </h1>
          <p className="mt-1 text-sm text-[#4B6384] dark:text-[#A3BBE0]">
            Workflow già integrato nella root (.github/workflows/build-apk.yml) e nello ZIP: 4
            suite JUnit 4, versionCode incrementale e APK Release V2/V3 aggiornabile su OnePlus 15.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onExportJsonBackup}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-full bg-[#E3ECF9] dark:bg-[#142646] text-[#0F1C2E] dark:text-[#F1F5F9] hover:bg-[#D5E4FA] dark:hover:bg-[#1E3764] transition-colors whitespace-nowrap cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            Backup JSON
          </button>

          <button
            type="button"
            onClick={onResetDefaults}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-full bg-[#E3ECF9] dark:bg-[#142646] text-[#4B6384] dark:text-[#A3BBE0] hover:text-[#0F1C2E] dark:hover:text-[#F1F5F9] transition-colors whitespace-nowrap cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            Ripristina
          </button>

          <button
            type="button"
            onClick={onDownloadZip}
            className="inline-flex items-center gap-1.5 px-5 py-2 text-xs font-semibold rounded-full bg-[#3B82F6] hover:bg-[#2563EB] text-white transition-colors whitespace-nowrap cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            Scarica progetto (.zip)
          </button>
        </div>
      </div>

      {/* Persistent APK Signing & In-Place Release Upgrade Guide */}
      <section
        aria-label="Firma persistente e aggiornamenti APK su GitHub"
        className="bg-white dark:bg-[#142646] rounded-[26px] p-5 sm:p-6 space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="w-9 h-9 rounded-full bg-[#3B82F6] text-white inline-flex items-center justify-center shrink-0">
              <KeyRound className="w-4.5 h-4.5" aria-hidden="true" />
            </span>
            <div>
              <h2 className="text-base font-semibold text-[#0F1C2E] dark:text-[#F1F5F9]">
                APK firmato aggiornabile ad ogni Release (senza disinstallare)
              </h2>
              <p className="text-xs text-[#4B6384] dark:text-[#A3BBE0]">
                Imposta una sola volta il tuo keystore nei GitHub Secrets: ogni push o tag v*
                incrementa versionCode e firma con la stessa chiave V2/V3.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setSelectedPath('.github/workflows/build-apk.yml')}
            className="px-3.5 py-1.5 rounded-full bg-[#E3ECF9] dark:bg-[#1E3764] text-[#1D4ED8] dark:text-[#93C5FD] text-xs font-semibold hover:bg-[#D5E4FA] dark:hover:bg-[#27467C] transition-colors cursor-pointer"
          >
            Ispeziona build-apk.yml
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
          <div className="p-4 rounded-[20px] bg-[#F0F5FC] dark:bg-[#1E3764] space-y-2">
            <div className="flex items-center justify-between gap-2">
              <p className="font-semibold text-[#0F1C2E] dark:text-[#F1F5F9]">
                1. Crea il tuo keystore personale (una volta sola)
              </p>
              <button
                type="button"
                onClick={() => handleCopyCommand('keytool', KEYTOOL_CMD, 'comando keytool')}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/80 dark:bg-[#142646] text-[#1D4ED8] dark:text-[#93C5FD] font-semibold cursor-pointer"
              >
                {copiedCmdId === 'keytool' ? (
                  <Check className="w-3 h-3 text-[#10B981]" aria-hidden="true" />
                ) : (
                  <Copy className="w-3 h-3" aria-hidden="true" />
                )}
                Copia
              </button>
            </div>
            <pre className="p-2.5 rounded-[14px] bg-[#0B1528] text-[#DCEAFE] font-mono text-[11px] overflow-x-auto">
              <code>{KEYTOOL_CMD}</code>
            </pre>
            <p className="text-[#4B6384] dark:text-[#A3BBE0] leading-relaxed">
              Conserva al sicuro <span className="font-mono">adawaynext-release.jks</span> e le
              password (non committare mai il file .jks su GitHub).
            </p>
          </div>

          <div className="p-4 rounded-[20px] bg-[#F0F5FC] dark:bg-[#1E3764] space-y-2">
            <div className="flex items-center justify-between gap-2">
              <p className="font-semibold text-[#0F1C2E] dark:text-[#F1F5F9]">
                2. Converti il keystore in Base64
              </p>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() =>
                    handleCopyCommand('b64-unix', BASE64_MAC_LINUX_CMD, 'comando Base64 macOS/Linux')
                  }
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/80 dark:bg-[#142646] text-[#1D4ED8] dark:text-[#93C5FD] font-semibold cursor-pointer"
                >
                  {copiedCmdId === 'b64-unix' ? (
                    <Check className="w-3 h-3 text-[#10B981]" aria-hidden="true" />
                  ) : (
                    <Copy className="w-3 h-3" aria-hidden="true" />
                  )}
                  Mac/Linux
                </button>
                <button
                  type="button"
                  onClick={() =>
                    handleCopyCommand('b64-win', BASE64_WINDOWS_CMD, 'comando Base64 PowerShell')
                  }
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/80 dark:bg-[#142646] text-[#1D4ED8] dark:text-[#93C5FD] font-semibold cursor-pointer"
                >
                  {copiedCmdId === 'b64-win' ? (
                    <Check className="w-3 h-3 text-[#10B981]" aria-hidden="true" />
                  ) : (
                    <Copy className="w-3 h-3" aria-hidden="true" />
                  )}
                  Win
                </button>
              </div>
            </div>
            <pre className="p-2.5 rounded-[14px] bg-[#0B1528] text-[#DCEAFE] font-mono text-[11px] overflow-x-auto">
              <code>{BASE64_MAC_LINUX_CMD}</code>
            </pre>
            <p className="text-[#4B6384] dark:text-[#A3BBE0] leading-relaxed">
              Incolla la stringa risultante nei GitHub Secrets al passo 3.
            </p>
          </div>

          <div className="p-4 rounded-[20px] bg-[#F0F5FC] dark:bg-[#1E3764] space-y-2">
            <p className="font-semibold text-[#0F1C2E] dark:text-[#F1F5F9]">
              3. Salva i 4 GitHub Secrets nel repository
            </p>
            <p className="text-[#4B6384] dark:text-[#A3BBE0]">
              Su GitHub apri <span className="font-semibold text-[#0F1C2E] dark:text-[#F1F5F9]">Settings → Secrets and variables → Actions → New repository secret</span>:
            </p>
            <div className="flex flex-wrap gap-1.5 font-mono text-[11px]">
              {['KEYSTORE_BASE64', 'KEYSTORE_PASSWORD', 'KEY_ALIAS', 'KEY_PASSWORD'].map((sec) => (
                <span
                  key={sec}
                  className="px-2.5 py-1 rounded-full bg-[#0B1528] text-[#93C5FD] font-semibold"
                >
                  {sec}
                </span>
              ))}
            </div>
          </div>

          <div className="p-4 rounded-[20px] bg-[#F0F5FC] dark:bg-[#1E3764] space-y-2">
            <p className="font-semibold text-[#0F1C2E] dark:text-[#F1F5F9]">
              4. Genera e aggiorna l&apos;APK su OnePlus 15
            </p>
            <p className="text-[#4B6384] dark:text-[#A3BBE0] leading-relaxed">
              Dopo il push su GitHub, apri la tab <span className="font-semibold text-[#0F1C2E] dark:text-[#F1F5F9]">Actions → Android 16 CI &amp; Signed Release APK → Run workflow</span> (oppure crea un tag <span className="font-mono">v7.3.0</span>). Troverai l&apos;APK firmato pronto nella pagina <span className="font-semibold text-[#0F1C2E] dark:text-[#F1F5F9]">Releases</span> da installare sopra la versione precedente senza perdere dati.
            </p>
          </div>
        </div>
      </section>

      {/* GitHub CI & Kotlin Preflight Verification Card */}
      <section
        aria-label="Verifica conformità compilazione GitHub e Android 16"
        className="bg-white dark:bg-[#142646] rounded-[26px] p-5 sm:p-6 space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="w-9 h-9 rounded-full bg-[#C7DDFE] text-[#0B1528] inline-flex items-center justify-center shrink-0">
              <ShieldCheck className="w-4.5 h-4.5" aria-hidden="true" />
            </span>
            <div>
              <h2 className="text-base font-semibold text-[#0F1C2E] dark:text-[#F1F5F9]">
                Audit pre-push GitHub Actions &amp; OnePlus 15
              </h2>
              <p className="text-xs text-[#4B6384] dark:text-[#A3BBE0]">
                Ogni controllo verifica SDK 36, firma APK, Dual-Stack DNS e zero errori Kotlin.
              </p>
            </div>
          </div>

          <span
            data-testid="ci-audit-score"
            className="px-4 py-1.5 rounded-full bg-[#10B981]/15 text-[#047857] dark:text-[#6EE7B7] font-mono text-xs tabular-nums font-semibold"
          >
            {passedCount}/{auditChecks.length} controlli superati · {files.length} file
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
          {auditChecks.map((check) => (
            <div
              key={check.id}
              className="p-3.5 rounded-[18px] bg-[#F0F5FC] dark:bg-[#1E3764] flex items-start gap-2.5 text-xs"
            >
              {check.passed ? (
                <CheckCircle2
                  className="w-4 h-4 text-[#10B981] dark:text-[#34D399] shrink-0 mt-0.5"
                  aria-hidden="true"
                />
              ) : (
                <XCircle
                  className="w-4 h-4 text-[#E11D48] dark:text-[#FDA4AF] shrink-0 mt-0.5"
                  aria-hidden="true"
                />
              )}
              <div className="min-w-0">
                <p className="font-semibold text-[#0F1C2E] dark:text-[#F1F5F9]">{check.label}</p>
                <p className="text-[#4B6384] dark:text-[#A3BBE0] mt-0.5 leading-relaxed">
                  {check.detail}
                </p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Split Explorer + Code Preview */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* File Tree */}
        <aside
          aria-label="File del progetto Android"
          className="lg:col-span-4 bg-white dark:bg-[#142646] rounded-[26px] p-4 space-y-4"
        >
          {groupedFiles.map(([category, groupFiles]) => (
            <div key={category} className="space-y-1.5">
              <h3 className="px-3 text-[11px] font-semibold uppercase tracking-wider text-[#4B6384] dark:text-[#8FB0DE]">
                {category}
              </h3>
              <div className="space-y-1">
                {groupFiles.map((file) => {
                  const fileName =
                    file.path === 'app/build.gradle.kts'
                      ? 'app/build.gradle.kts'
                      : (file.path.split('/').pop() ?? file.path);
                  const isSelected = file.path === activeFile.path;
                  return (
                    <button
                      key={file.path}
                      type="button"
                      onClick={() => setSelectedPath(file.path)}
                      aria-current={isSelected ? 'true' : undefined}
                      className={`w-full text-left px-3.5 py-2 rounded-full flex items-center gap-2 text-xs transition-colors cursor-pointer ${
                        isSelected
                          ? 'bg-[#C7DDFE] text-[#0B1528] font-semibold'
                          : 'text-[#334E73] dark:text-[#CBD9EC] hover:bg-[#F0F5FC] dark:hover:bg-[#1E3764]'
                      }`}
                    >
                      <FileCode2 className="w-3.5 h-3.5 shrink-0 opacity-80" aria-hidden="true" />
                      <span className="font-mono break-all leading-snug">{fileName}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </aside>

        {/* Code Viewer */}
        <div className="lg:col-span-8 bg-white dark:bg-[#142646] rounded-[26px] overflow-hidden">
          <div className="px-5 py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div className="min-w-0">
              <p className="font-mono text-xs font-semibold text-[#0F1C2E] dark:text-[#F1F5F9] break-all leading-snug">
                {activeFile.path}
              </p>
              <p className="mt-0.5 text-xs text-[#4B6384] dark:text-[#A3BBE0]">
                {activeFile.description}
              </p>
            </div>
            <button
              type="button"
              onClick={handleCopyCode}
              className="inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-semibold rounded-full bg-[#E3ECF9] dark:bg-[#1E3764] text-[#0F1C2E] dark:text-[#F1F5F9] hover:bg-[#D5E4FA] dark:hover:bg-[#27467C] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {copiedFile ? (
                <Check className="w-3.5 h-3.5 text-[#34D399]" aria-hidden="true" />
              ) : (
                <Copy className="w-3.5 h-3.5" aria-hidden="true" />
              )}
              {copiedFile ? 'Copiato' : 'Copia file'}
            </button>
          </div>

          <div className="mx-3 mb-3 rounded-[20px] bg-[#0B1528] text-[#DCEAFE] overflow-x-auto max-h-[600px] overflow-y-auto">
            <pre
              data-testid="android-code-viewer"
              className="p-5 text-xs font-mono leading-relaxed whitespace-pre"
            >
              <code>{activeFile.content}</code>
            </pre>
          </div>
        </div>
      </div>
    </div>
  );
};
