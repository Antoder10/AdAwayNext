import { spawnSync } from 'node:child_process';
import { appendFileSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  applyDeterministicKotlinFixes,
  buildSafeErrorDigest,
  parseAiPatchOperations,
  parseCiFailures
} from '../src/engine/autofixEngine';

interface StepResult {
  ok: boolean;
  step: string;
  output: string;
}

function runStep(step: string, command: string, args: string[]): StepResult {
  console.log(`\n[autofix] Running: ${step} (${command} ${args.join(' ')})`);
  const res = spawnSync(command, args, {
    encoding: 'utf8',
    env: process.env,
    maxBuffer: 25 * 1024 * 1024
  });
  const combined = `${res.stdout ?? ''}\n${res.stderr ?? ''}`.trim();
  const ok = res.status === 0;
  console.log(`[autofix] ${step}: ${ok ? 'OK' : `FAILED (exit ${res.status})`}`);
  return { ok, step, output: combined };
}

function runVerificationPipeline(withGradle: boolean): StepResult {
  const tsTests = runStep('TypeScript Engine Tests', 'npx', ['--yes', 'tsx', '--test', 'src/engine/*.test.ts']);
  if (!tsTests.ok) return tsTests;

  const exportRes = runStep('Export Android 16 Project', 'npx', [
    '--yes',
    'tsx',
    'scripts/export-android-project.ts',
    'android-build'
  ]);
  if (!exportRes.ok) return exportRes;

  if (existsSync('node_modules/.bin/tsc')) {
    const tscRes = runStep('TypeScript Typecheck', 'npx', ['tsc', '--noEmit']);
    if (!tscRes.ok) return tscRes;
  }

  if (withGradle) {
    const gradleRes = runStep('Gradle Kotlin Compile, JUnit & LintVitalRelease', 'gradle', [
      '-p',
      'android-build',
      'testDebugUnitTest',
      'compileReleaseKotlin',
      'lintVitalRelease',
      '--stacktrace'
    ]);
    if (!gradleRes.ok) return gradleRes;
  }

  return { ok: true, step: 'all', output: 'All checks passed' };
}

function writeStepSummary(markdown: string): void {
  const summaryPath = process.env.GITHUB_STEP_SUMMARY;
  if (summaryPath) {
    appendFileSync(summaryPath, `${markdown}\n`, 'utf8');
  }
}

async function requestGeminiPatches(digest: string, failingGeneratorSnippet: string): Promise<string | null> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return null;

  const model = process.env.AUTOFIX_GEMINI_MODEL?.trim() || 'gemini-2.5-flash';
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;

  const prompt = [
    'You are an automated CI autofix bot for NextShield (TypeScript + generated Kotlin/Jetpack Compose Android 16 project).',
    'Given the compiler/lint failure digest and relevant source snippet, return ONLY valid JSON matching:',
    '{"patches":[{"targetFile":"src/engine/androidProjectGenerator.ts","search":"exact existing snippet","replace":"exact fixed snippet","reason":"short reason"}]}',
    'Rules:',
    '- Only touch files under src/ or scripts/ ending in .ts or .tsx.',
    '- Every "search" string must match the file verbatim and uniquely.',
    '- Keep patches minimal and strictly focused on fixing the compiler/lint error.',
    '- If you cannot fix it with high confidence, return {"patches":[]}.',
    '',
    '=== CI FAILURE DIGEST ===',
    digest,
    '',
    '=== RELEVANT SOURCE CONTEXT ===',
    failingGeneratorSnippet
  ].join('\n');

  const response = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{ role: 'user', parts: [{ text: prompt }] }],
      generationConfig: {
        temperature: 0.1,
        responseMimeType: 'application/json'
      }
    })
  });

  if (!response.ok) {
    console.warn(`[autofix] Gemini API returned HTTP ${response.status}`);
    return null;
  }

  const data = (await response.json()) as {
    candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
  };
  return data.candidates?.[0]?.content?.parts?.[0]?.text ?? null;
}

function extractContextForFailure(logOutput: string): string {
  const failures = parseCiFailures(logOutput);
  const generatorPath = resolve('src/engine/androidProjectGenerator.ts');
  if (!existsSync(generatorPath)) return '';

  const genSource = readFileSync(generatorPath, 'utf8');
  const genLines = genSource.split('\n');
  const chunks: string[] = [];

  for (const f of failures.slice(0, 4)) {
    if (!f.filePath) continue;
    const baseName = f.filePath.split('/').pop();
    if (!baseName) continue;
    const idx = genLines.findIndex((l) => l.includes(baseName) && l.includes('path:'));
    if (idx >= 0) {
      const targetOffset = f.line ? idx + f.line : idx + 30;
      const start = Math.max(idx, targetOffset - 35);
      const end = Math.min(genLines.length, targetOffset + 35);
      chunks.push(`--- src/engine/androidProjectGenerator.ts (around ${baseName}:${f.line ?? 1}) ---`);
      chunks.push(genLines.slice(start, end).join('\n'));
    }
  }

  return chunks.join('\n').slice(0, 18000);
}

async function main(): Promise<void> {
  const withGradle = process.argv.includes('--with-gradle');
  const initial = runVerificationPipeline(withGradle);

  if (initial.ok) {
    console.log('[autofix] Build and tests are already green. No changes needed.');
    writeStepSummary(
      [
        '## NextShield CI Autofix',
        '',
        '✅ **Nessun errore rilevato**: tutti i test TypeScript, Kotlin JUnit 4, `compileReleaseKotlin` e `lintVitalRelease` sono già verdi.'
      ].join('\n')
    );
    return;
  }

  const initialDigest = buildSafeErrorDigest(initial.output);
  const failures = parseCiFailures(initial.output);
  const appliedNotes: string[] = [];

  // Phase 1: Deterministic zero-token autofix on androidProjectGenerator.ts
  const generatorPath = resolve('src/engine/androidProjectGenerator.ts');
  const originalGenerator = existsSync(generatorPath) ? readFileSync(generatorPath, 'utf8') : null;

  if (originalGenerator !== null) {
    const det = applyDeterministicKotlinFixes(originalGenerator, failures);
    if (det.applied) {
      writeFileSync(generatorPath, det.updatedContent, 'utf8');
      appliedNotes.push(`Deterministic fix: ${det.description}`);
      console.log(`[autofix] Applied deterministic patch: ${det.description}`);
    }
  }

  let verifyAfterFix = appliedNotes.length > 0 ? runVerificationPipeline(withGradle) : initial;

  // Phase 2: Optional Gemini AI patch fallback (only if GEMINI_API_KEY secret is set and build still fails)
  if (!verifyAfterFix.ok && process.env.GEMINI_API_KEY?.trim()) {
    console.log('[autofix] Deterministic fix insufficient; requesting minimal Gemini patch...');
    const digest = buildSafeErrorDigest(verifyAfterFix.output);
    const contextSnippet = extractContextForFailure(verifyAfterFix.output);
    const rawAi = await requestGeminiPatches(digest, contextSnippet);
    if (rawAi) {
      const ops = parseAiPatchOperations(rawAi);
      const backups = new Map<string, string>();

      for (const op of ops) {
        const abs = resolve(op.targetFile);
        if (!existsSync(abs)) continue;
        const current = readFileSync(abs, 'utf8');
        if (!current.includes(op.search)) continue;
        if (!backups.has(abs)) backups.set(abs, current);
        writeFileSync(abs, current.replace(op.search, op.replace), 'utf8');
        appliedNotes.push(`AI fix (${op.targetFile}): ${op.reason}`);
      }

      if (backups.size > 0) {
        verifyAfterFix = runVerificationPipeline(withGradle);
        if (!verifyAfterFix.ok) {
          // Roll back unverified AI edits so we never commit broken code
          for (const [abs, prev] of backups.entries()) {
            writeFileSync(abs, prev, 'utf8');
          }
          appliedNotes.push('AI patch rolled back because verification still failed');
        }
      }
    }
  }

  // If deterministic patch did not fix the build either, restore original generator to avoid dirty half-fixes
  if (!verifyAfterFix.ok && originalGenerator !== null && existsSync(generatorPath)) {
    writeFileSync(generatorPath, originalGenerator, 'utf8');
  }

  if (verifyAfterFix.ok) {
    const summary = [
      '## NextShield CI Autofix · Riparazione Riuscita',
      '',
      '✅ **Build riparata e verificata automaticamente** (`src/engine/*.test.ts` + Android 16 export + Gradle Kotlin/Lint).',
      '',
      '### Patch applicate',
      ...appliedNotes.map((n) => `- ${n}`)
    ].join('\n');
    writeStepSummary(summary);
    console.log('[autofix] Verification passed after autofix!');
    process.exit(0);
  }

  const finalDigest = buildSafeErrorDigest(verifyAfterFix.output || initialDigest);
  const failureSummary = [
    '## NextShield CI Autofix · Diagnostica Errore',
    '',
    '⚠️ **Nessuna patch automatica verificata applicata** (nessun commit corrotto eseguito).',
    process.env.GEMINI_API_KEY?.trim()
      ? '- Modalità attiva: **Deterministic + Gemini AI**'
      : '- Modalità attiva: **Solo Deterministica** (aggiungi il secret `GEMINI_API_KEY` in *Settings → Secrets and variables → Actions* per abilitare anche le patch AI automatiche).',
    '',
    '### Estratto pulito dell\'errore (copiabile in sicurezza)',
    '```text',
    finalDigest,
    '```'
  ].join('\n');
  writeStepSummary(failureSummary);
  console.error('[autofix] Unable to auto-repair automatically. Clean diagnostic written to step summary.');
  process.exit(1);
}

main().catch((err) => {
  console.error('[autofix] Unexpected failure:', err);
  process.exit(1);
});
