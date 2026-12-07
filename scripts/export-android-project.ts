import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { auditAndroidProject } from '../src/engine/androidProjectAudit';
import { generateAndroidProject } from '../src/engine/androidProjectGenerator';
import { DEFAULT_CONFIG } from '../src/engine/defaults';
import type { AdAwayConfig } from '../src/engine/types';

function loadConfig(configPathArg?: string): AdAwayConfig {
  const candidate = configPathArg
    ? resolve(configPathArg)
    : resolve('adaway-config.json');

  if (!existsSync(candidate)) {
    return DEFAULT_CONFIG;
  }

  const raw = JSON.parse(readFileSync(candidate, 'utf8')) as Partial<AdAwayConfig>;
  return {
    ...DEFAULT_CONFIG,
    ...raw,
    colorOs: {
      ...DEFAULT_CONFIG.colorOs,
      ...(raw.colorOs ?? {})
    },
    piHoleSync: {
      ...DEFAULT_CONFIG.piHoleSync,
      ...(raw.piHoleSync ?? {})
    }
  };
}

const outDir = resolve(process.argv[2] ?? 'android-build');
const config = loadConfig(process.argv[3]);
const files = generateAndroidProject(config);
const audit = auditAndroidProject(files);
const failed = audit.filter((check) => !check.passed);

if (failed.length > 0) {
  console.error('Android 16 preflight audit failed:');
  for (const check of failed) {
    console.error(` - [${check.id}] ${check.label}: ${check.detail}`);
  }
  process.exit(1);
}

rmSync(outDir, { recursive: true, force: true });
mkdirSync(outDir, { recursive: true });

for (const file of files) {
  const destination = resolve(outDir, file.path);
  mkdirSync(dirname(destination), { recursive: true });
  writeFileSync(destination, file.content, 'utf8');
}

console.log(
  `Exported ${files.length} Android 16 (API 36) project files to ${outDir} (${audit.length}/${audit.length} preflight checks passed).`
);
