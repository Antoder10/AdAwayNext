#!/usr/bin/env node
/**
 * NextShield / Android Self-Healing CI Auto-Fix Engine (Zero-Dependency Node.js ESM)
 *
 * Exit codes:
 *   0 -> Build succeeded (BUILD SUCCESSFUL) after surgical fix(es); signed APKs ready on disk
 *   1 -> Configuration or Gemini API error
 *   2 -> Gemini returned no applicable surgical edits
 *   3 -> Edits were applied, but Gradle build still failed after all iterative rounds
 */

import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const DEFAULT_PREFERRED_MODELS = ['gemini-4-hydrogen', 'gemini-3.5-flash-lite'];
const MAX_ROUNDS = Math.max(1, Math.min(6, Number(process.env.AUTOFIX_MAX_ROUNDS || '4') || 4));
const GEMINI_API_BASE = 'https://generativelanguage.googleapis.com/v1beta';

/**
 * Checks whether a repository-relative path points to a sensitive or forbidden file.
 */
export function isSensitiveFile(filePath) {
  if (!filePath || typeof filePath !== 'string') return true;
  const normalized = filePath.replace(/\\/g, '/').trim().replace(/^\.\//, '');
  if (!normalized || normalized.startsWith('/') || normalized.includes('..') || normalized.includes('\0')) {
    return true;
  }

  const lower = normalized.toLowerCase();
  const baseName = path.posix.basename(lower);

  if (lower === '.github/workflows' || lower.startsWith('.github/workflows/')) return true;
  if (lower === '.github/scripts' || lower.startsWith('.github/scripts/')) return true;
  if (lower.endsWith('.jks') || lower.endsWith('.keystore')) return true;
  if (baseName === 'google-services.json') return true;
  if (baseName === '.env' || baseName.startsWith('.env.')) return true;
  if (baseName === 'local.properties') return true;
  if (baseName.startsWith('.ci-signing') || lower.includes('/.ci-signing')) return true;

  return false;
}

/**
 * Normalizes a compiler file path to a clean repo-relative POSIX path.
 */
export function normalizeErrorFilePath(rawPath, repoRoot, gradleDir = '.') {
  if (!rawPath) return null;
  let cleaned = rawPath.trim().replace(/^file:\/\//i, '').replace(/\\/g, '/');
  const rootPosix = path.resolve(repoRoot).replace(/\\/g, '/').replace(/\/$/, '');

  if (cleaned.startsWith(rootPosix + '/')) {
    cleaned = cleaned.slice(rootPosix.length + 1);
  } else if (path.isAbsolute(cleaned)) {
    const rel = path.relative(repoRoot, cleaned).replace(/\\/g, '/');
    if (!rel.startsWith('..')) {
      cleaned = rel;
    } else {
      // Try matching well-known module paths inside CI runner paths (e.g. /home/runner/work/Repo/Repo/...)
      const match = cleaned.match(/\/((?:android-build\/)?(?:[a-zA-Z0-9_-]+\/)?src\/.+|(?:android-build\/)?(?:[a-zA-Z0-9_-]+\/)?build\.gradle(?:\.kts)?|(?:android-build\/)?settings\.gradle(?:\.kts)?)$/);
      if (match) cleaned = match[1];
    }
  }

  cleaned = cleaned.replace(/^\.\//, '');
  if (gradleDir !== '.' && !cleaned.startsWith(gradleDir + '/')) {
    const candidate = path.posix.join(gradleDir.replace(/\\/g, '/'), cleaned);
    if (fs.existsSync(path.resolve(repoRoot, candidate))) {
      cleaned = candidate;
    }
  }
  return cleaned;
}

/**
 * Extracts real Kotlin K2, Java, XML/AAPT2, and Gradle build errors from raw log text.
 */
export function extractBuildErrors(logText, repoRoot = process.cwd(), gradleDir = '.') {
  const errors = [];
  const seen = new Set();
  const lines = (logText || '').split(/\r?\n/);

  const pushError = (err) => {
    const key = `${err.kind}|${err.file ?? ''}|${err.line ?? 0}|${err.message}`;
    if (seen.has(key)) return;
    seen.add(key);
    errors.push(err);
  };

  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];

    // 1. Kotlin K2 / kotlinc: e: file:///path/File.kt:524:42 Message
    let m = line.match(/^e:\s+(?:file:\/\/)?(.+?\.(?:kt|kts)):(\d+):(\d+)\s+(.+)$/);
    if (m) {
      pushError({
        kind: 'kotlin',
        file: normalizeErrorFilePath(m[1], repoRoot, gradleDir),
        line: Number(m[2]),
        column: Number(m[3]),
        message: m[4].trim()
      });
      continue;
    }

    // 2. Kotlin legacy: e: /path/File.kt: (524, 42): Message
    m = line.match(/^e:\s+(?:file:\/\/)?(.+?\.(?:kt|kts)):\s*\((\d+),\s*(\d+)\):\s*(.+)$/);
    if (m) {
      pushError({
        kind: 'kotlin',
        file: normalizeErrorFilePath(m[1], repoRoot, gradleDir),
        line: Number(m[2]),
        column: Number(m[3]),
        message: m[4].trim()
      });
      continue;
    }

    // 3. Java compiler: /path/File.java:123: error: message
    m = line.match(/^\s*(.+\.java):(\d+):\s*error:\s*(.+)$/);
    if (m) {
      pushError({
        kind: 'java',
        file: normalizeErrorFilePath(m[1], repoRoot, gradleDir),
        line: Number(m[2]),
        column: 1,
        message: m[3].trim()
      });
      continue;
    }

    // 4. Android XML / AAPT2 / resource errors
    m = line.match(/^(?:ERROR:\s*|e:\s*)?(.+?\.xml):(\d+)(?::(\d+))?:\s*(?:error:\s*)?(.+)$/i);
    if (m && !line.trim().startsWith('w:')) {
      pushError({
        kind: 'xml',
        file: normalizeErrorFilePath(m[1], repoRoot, gradleDir),
        line: Number(m[2]),
        column: m[3] ? Number(m[3]) : 1,
        message: m[4].trim()
      });
      continue;
    }

    // 5. Gradle build script / DSL error: Build file '/.../build.gradle.kts' line: 42
    m = line.match(/^Build file '(.+?)' line:\s*(\d+)/);
    if (m) {
      const nextMsg = (lines[i + 2] || lines[i + 1] || '').trim();
      pushError({
        kind: 'gradle',
        file: normalizeErrorFilePath(m[1], repoRoot, gradleDir),
        line: Number(m[2]),
        column: 1,
        message: nextMsg || line.trim()
      });
      continue;
    }

    // 6. Gradle Script compilation error: Script '/.../build.gradle.kts': line 42: ...
    m = line.match(/Script '(.+?)':\s*line\s*(\d+):\s*(.+)$/);
    if (m) {
      pushError({
        kind: 'gradle',
        file: normalizeErrorFilePath(m[1], repoRoot, gradleDir),
        line: Number(m[2]),
        column: 1,
        message: m[3].trim()
      });
      continue;
    }

    // 7. JUnit 4 / Gradle test failure lines (e.g. "com.pkg.MyTest > testFoo FAILED" + stacktrace "(MyTest.kt:42)")
    m = line.match(/^\s*([A-Za-z0-9_.$-]+)\s*>\s*([A-Za-z0-9_ ()[\]-]+?)\s+FAILED\s*$/);
    if (m) {
      const testClass = m[1];
      const testMethod = m[2].trim();
      const detailLines = lines.slice(i + 1, i + 12).map((l) => l.trim()).filter(Boolean);
      const causeLine = detailLines.find((l) => /AssertionError|Exception|Error|expected:/i.test(l)) || detailLines[0] || '';
      const frameMatch = detailLines
        .map((l) => l.match(/\(([A-Za-z0-9_]+\.(?:kt|java)):(\d+)\)/))
        .find(Boolean);
      pushError({
        kind: 'junit',
        file: frameMatch ? resolveSourceFileByBaseName(frameMatch[1], repoRoot, gradleDir) : null,
        line: frameMatch ? Number(frameMatch[2]) : null,
        column: 1,
        message: `${testClass}.${testMethod} FAILED${causeLine ? `: ${causeLine}` : ''}`
      });
      continue;
    }

    // 8. Generic Gradle failure & Lint fatal errors
    if (/^> Task :.+ FAILED$/.test(line.trim())) {
      pushError({ kind: 'gradle-task', file: null, line: null, column: null, message: line.trim() });
      continue;
    }

    if (/Error:\s+.+\[[A-Za-z0-9_]+\]/.test(line)) {
      const fileLine = lines[i - 1]?.match(/^(.+?\.(?:kt|java|xml)):(\d+):/);
      pushError({
        kind: 'lint',
        file: fileLine ? normalizeErrorFilePath(fileLine[1], repoRoot, gradleDir) : null,
        line: fileLine ? Number(fileLine[2]) : null,
        column: 1,
        message: line.trim()
      });
      continue;
    }

    if (line.trim() === '* What went wrong:') {
      const detail = lines.slice(i + 1, i + 6).map((l) => l.trim()).filter(Boolean).join(' | ');
      if (detail) {
        pushError({ kind: 'gradle', file: null, line: null, column: null, message: detail });
      }
    }
  }

  return errors.slice(0, 40);
}

function resolveSourceFileByBaseName(baseName, repoRoot, gradleDir = '.') {
  if (!baseName) return null;
  const searchRoot = path.resolve(repoRoot, gradleDir);
  const files = listModuleSourceFiles(searchRoot, 500);
  const match = files.find((absPath) => path.basename(absPath) === baseName);
  return match ? path.relative(repoRoot, match).replace(/\\/g, '/') : null;
}

function decodeXmlEntities(raw) {
  return (raw || '')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, '&');
}

/**
 * Scans Gradle JUnit XML reports (<gradleDir>/<module>/build/test-results/<task>/TEST-*.xml)
 * so unit test assertion failures always provide exact file, line, and assertion details to Gemini.
 */
export function extractJUnitXmlFailures(repoRoot = process.cwd(), gradleDir = '.') {
  const results = [];
  const baseRoot = path.resolve(repoRoot, gradleDir);
  if (!fs.existsSync(baseRoot)) return results;

  const xmlFiles = [];
  function walkTestResults(dir, depth = 0) {
    if (depth > 6 || xmlFiles.length >= 40) return;
    let entries;
    try {
      entries = fs.readdirSync(dir, { withFileTypes: true });
    } catch {
      return;
    }
    for (const entry of entries) {
      if (entry.name === '.git' || entry.name === 'node_modules' || entry.name === '.gradle') continue;
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        if (entry.name === 'test-results' || dir.includes(`${path.sep}test-results`) || depth < 3) {
          walkTestResults(full, depth + 1);
        }
      } else if (dir.includes(`${path.sep}test-results`) && /^TEST-.+\.xml$/.test(entry.name)) {
        xmlFiles.push(full);
      }
    }
  }
  walkTestResults(baseRoot);

  for (const xmlPath of xmlFiles) {
    let xml;
    try {
      xml = fs.readFileSync(xmlPath, 'utf8');
    } catch {
      continue;
    }
    for (const tcMatch of xml.matchAll(/<testcase\b([^>]*)>([\s\S]*?)<\/testcase>/g)) {
      const attrs = tcMatch[1] || '';
      const body = tcMatch[2] || '';
      const failMatch = body.match(/<(?:failure|error)\b([^>]*)>([\s\S]*?)<\/(?:failure|error)>/);
      if (!failMatch) continue;

      const className = attrs.match(/classname="([^"]+)"/)?.[1] || path.basename(xmlPath, '.xml');
      const testName = attrs.match(/name="([^"]+)"/)?.[1] || 'unknownTest';
      const failAttrs = failMatch[1] || '';
      const attrMessage = decodeXmlEntities(failAttrs.match(/message="([^"]*)"/)?.[1] || '');
      const stackText = decodeXmlEntities(failMatch[2] || '').trim();
      const firstLine = stackText.split(/\r?\n/).map((l) => l.trim()).find(Boolean) || '';
      const frameMatch = stackText.match(/\(([A-Za-z0-9_]+\.(?:kt|java)):(\d+)\)/);
      const resolvedFile = frameMatch
        ? resolveSourceFileByBaseName(frameMatch[1], repoRoot, gradleDir)
        : resolveSourceFileByBaseName(`${className.split('.').pop()}.kt`, repoRoot, gradleDir);
      const summaryMsg = attrMessage || firstLine || 'Assertion failed';

      results.push({
        kind: 'junit',
        file: resolvedFile,
        line: frameMatch ? Number(frameMatch[2]) : null,
        column: 1,
        message: `${className}.${testName} FAILED: ${summaryMsg.slice(0, 320)}`
      });
    }
  }

  return results.slice(0, 20);
}

/**
 * Extracts imports, enclosing class/object/function header, and line windows around error lines.
 */
export function buildFileContextSnippet(fileContent, errorLines, windowRadius = 25) {
  const lines = fileContent.split(/\r?\n/);
  const total = lines.length;

  // Package & imports
  const headerLines = [];
  for (let i = 0; i < Math.min(total, 120); i += 1) {
    const trimmed = lines[i].trim();
    if (trimmed.startsWith('package ') || trimmed.startsWith('import ')) {
      headerLines.push(`${i + 1}: ${lines[i]}`);
    } else if (headerLines.length > 0 && trimmed.length > 0 && !trimmed.startsWith('//') && !trimmed.startsWith('/*') && !trimmed.startsWith('*')) {
      break;
    }
  }

  // Enclosing class/object/interface headers for each error line
  const enclosingHeaders = new Map();
  for (const errLine of errorLines) {
    if (!errLine || errLine < 1) continue;
    const startIdx = Math.min(total - 1, errLine - 1);
    for (let j = startIdx; j >= 0; j -= 1) {
      if (/^\s*(?:(?:public|private|internal|protected|open|abstract|sealed|data|enum|annotation|value)\s+)*(?:class|object|interface)\s+[A-Za-z_]/.test(lines[j])) {
        enclosingHeaders.set(j + 1, `${j + 1}: ${lines[j]}`);
        break;
      }
    }
  }

  // Merge windows around error lines
  const ranges = errorLines
    .filter((n) => typeof n === 'number' && n > 0)
    .map((n) => [Math.max(1, n - windowRadius), Math.min(total, n + windowRadius)])
    .sort((a, b) => a[0] - b[0]);

  const merged = [];
  for (const [start, end] of ranges) {
    if (merged.length === 0 || start > merged[merged.length - 1][1] + 2) {
      merged.push([start, end]);
    } else {
      merged[merged.length - 1][1] = Math.max(merged[merged.length - 1][1], end);
    }
  }

  if (merged.length === 0) {
    merged.push([1, Math.min(total, 80)]);
  }

  const sections = [];
  if (headerLines.length > 0) {
    sections.push('// Imports & package\n' + headerLines.join('\n'));
  }
  if (enclosingHeaders.size > 0) {
    sections.push('// Enclosing class/object header(s)\n' + Array.from(enclosingHeaders.values()).join('\n'));
  }
  for (const [start, end] of merged) {
    const chunk = [];
    for (let ln = start; ln <= end; ln += 1) {
      const marker = errorLines.includes(ln) ? '>>>' : '   ';
      chunk.push(`${marker} ${ln}: ${lines[ln - 1]}`);
    }
    sections.push(`// Lines ${start}-${end}\n${chunk.join('\n')}`);
  }

  return sections.join('\n\n');
}

/**
 * Recursively collects source files across all Gradle modules (app/, wear/, etc.).
 */
function listModuleSourceFiles(rootDir, maxFiles = 400) {
  const results = [];
  const skipDirs = new Set(['.git', 'node_modules', 'build', '.gradle', 'dist', 'dist-apk', 'release-assets']);

  function walk(dir) {
    if (results.length >= maxFiles) return;
    let entries;
    try {
      entries = fs.readdirSync(dir, { withFileTypes: true });
    } catch {
      return;
    }
    for (const entry of entries) {
      if (results.length >= maxFiles) return;
      if (skipDirs.has(entry.name)) continue;
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        walk(full);
      } else if (/\.(?:kt|java|xml)$/.test(entry.name)) {
        results.push(full);
      }
    }
  }

  walk(rootDir);
  return results;
}

/**
 * Finds cross-file declarations for unresolved symbols and Android resources mentioned in errors.
 */
export function findCrossFileDeclarations(errors, repoRoot, gradleDir = '.') {
  const symbols = new Set();
  let needsDrawableList = false;
  let needsStringList = false;

  for (const err of errors) {
    const msg = err.message || '';
    for (const m of msg.matchAll(/Unresolved reference(?:\s*:\s*|\s+)'?([A-Za-z_][A-Za-z0-9_]*)'?/g)) {
      symbols.add(m[1]);
    }
    for (const m of msg.matchAll(/Cannot access '([A-Za-z_][A-Za-z0-9_]*)'/g)) {
      symbols.add(m[1]);
    }
    for (const m of msg.matchAll(/R\.drawable\.([A-Za-z0-9_]+)/g)) {
      symbols.add(m[1]);
      needsDrawableList = true;
    }
    for (const m of msg.matchAll(/R\.string\.([A-Za-z0-9_]+)/g)) {
      symbols.add(m[1]);
      needsStringList = true;
    }
    if (/ic_[a-z0-9_]+/i.test(msg)) needsDrawableList = true;
  }

  const searchRoot = path.resolve(repoRoot, gradleDir);
  const files = listModuleSourceFiles(searchRoot);
  const declarations = [];
  const drawables = [];
  const stringNames = [];

  for (const absPath of files) {
    const rel = path.relative(repoRoot, absPath).replace(/\\/g, '/');
    if (needsDrawableList && rel.includes('/res/drawable/') && rel.endsWith('.xml')) {
      drawables.push(path.basename(rel, '.xml'));
    }
    if (needsStringList && rel.endsWith('/res/values/strings.xml')) {
      const xml = fs.readFileSync(absPath, 'utf8');
      for (const m of xml.matchAll(/<string\s+name="([^"]+)"/g)) {
        stringNames.push(m[1]);
      }
    }

    if (symbols.size === 0 || !/\.(?:kt|java)$/.test(rel)) continue;
    const text = fs.readFileSync(absPath, 'utf8');
    const lines = text.split(/\r?\n/);

    for (const sym of symbols) {
      if (sym.length < 2) continue;
      const declRegex = new RegExp(
        `^\\s*(?:(?:public|private|internal|protected|open|abstract|sealed|data|enum|suspend|inline|override|const)\\s+)*(?:class|object|interface|fun|val|var|typealias)\\s+${sym}\\b`
      );
      for (let i = 0; i < lines.length; i += 1) {
        if (declRegex.test(lines[i])) {
          const preview = lines.slice(i, Math.min(lines.length, i + 6)).join('\n');
          declarations.push(`// ${rel}:${i + 1}\n${preview}`);
          break;
        }
      }
      if (declarations.length >= 20) break;
    }
  }

  const out = [];
  if (declarations.length > 0) {
    out.push('### Cross-file symbol declarations\n' + declarations.slice(0, 20).join('\n\n'));
  }
  if (drawables.length > 0) {
    out.push(`### Available R.drawable resources\n${Array.from(new Set(drawables)).sort().join(', ')}`);
  }
  if (stringNames.length > 0) {
    out.push(`### Available R.string resources\n${Array.from(new Set(stringNames)).sort().join(', ')}`);
  }
  return out.join('\n\n');
}

/**
 * In monorepo mode (where android-build/ is generated from src/engine/androidProjectGenerator.ts),
 * extracts the matching generator snippet so Gemini can patch the real tracked source directly.
 */
function findMonorepoGeneratorSnippets(errors, repoRoot) {
  const genRel = 'src/engine/androidProjectGenerator.ts';
  const genAbs = path.resolve(repoRoot, genRel);
  if (!fs.existsSync(genAbs)) return '';

  const genSource = fs.readFileSync(genAbs, 'utf8');
  const genLines = genSource.split(/\r?\n/);
  const chunks = [];
  const seenFiles = new Set();

  for (const err of errors) {
    if (!err.file) continue;
    const baseName = path.posix.basename(err.file);
    if (!baseName || seenFiles.has(baseName)) continue;
    seenFiles.add(baseName);

    const startIdx = genLines.findIndex((l) => l.includes('path:') && l.includes(baseName));
    if (startIdx < 0) continue;

    // Locate content start after `content: \``
    let contentStart = startIdx;
    for (let k = startIdx; k < Math.min(genLines.length, startIdx + 12); k += 1) {
      if (genLines[k].includes('content:')) {
        contentStart = k;
        break;
      }
    }

    const approxLine = err.line ? contentStart + err.line : contentStart + 20;
    const lo = Math.max(startIdx, approxLine - 30);
    const hi = Math.min(genLines.length, approxLine + 30);
    const snippet = genLines
      .slice(lo, hi)
      .map((l, idx) => `${lo + idx + 1}: ${l}`)
      .join('\n');
    chunks.push(`### Monorepo source ${genRel} (generator for ${baseName}, around line ${lo + 1})\n${snippet}`);
  }

  return chunks.join('\n\n').slice(0, 22000);
}

/**
 * Dynamically discovers available Gemini models via GET /v1beta/models so we never fail with 404.
 */
export async function discoverFallbackModels(apiKey, fetchImpl = fetch) {
  try {
    const res = await fetchImpl(`${GEMINI_API_BASE}/models?key=${encodeURIComponent(apiKey)}`);
    if (!res.ok) return [];
    const data = await res.json();
    const models = Array.isArray(data?.models) ? data.models : [];

    const usable = models
      .filter((m) => Array.isArray(m.supportedGenerationMethods) && m.supportedGenerationMethods.includes('generateContent'))
      .map((m) => String(m.name || '').replace(/^models\//, ''))
      .filter((name) => name.startsWith('gemini-') && !/embedding|imagen|veo|tts|aqa|robotics|computer-use/i.test(name));

    const score = (name) => {
      if (/^gemini-4/i.test(name)) return 100;
      if (/^gemini-3\.5.*flash/i.test(name)) return 90;
      if (/^gemini-3.*pro/i.test(name)) return 85;
      if (/^gemini-3.*flash/i.test(name)) return 80;
      if (/^gemini-2\.5-pro/i.test(name)) return 75;
      if (/^gemini-2\.5-flash(?!-lite)/i.test(name)) return 70;
      if (/^gemini-2\.5-flash-lite/i.test(name)) return 65;
      if (/flash/i.test(name)) return 50;
      return 30;
    };

    return usable.sort((a, b) => score(b) - score(a));
  } catch {
    return [];
  }
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Calls Gemini REST API with structured JSON output, exponential backoff on 429/500/503,
 * and dynamic model discovery on 404.
 */
export async function requestGeminiFix({ apiKey, prompt, preferredModels, fetchImpl = fetch, sleepImpl = sleep }) {
  const queue = [];
  for (const m of preferredModels || []) {
    if (m && !queue.includes(m)) queue.push(m);
  }
  for (const m of DEFAULT_PREFERRED_MODELS) {
    if (!queue.includes(m)) queue.push(m);
  }

  let discoveredDynamic = false;
  let lastError = 'No models attempted';

  for (let idx = 0; idx < queue.length; idx += 1) {
    const model = queue[idx];
    const url = `${GEMINI_API_BASE}/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;
    const body = JSON.stringify({
      contents: [{ role: 'user', parts: [{ text: prompt }] }],
      generationConfig: {
        temperature: 0.1,
        responseMimeType: 'application/json',
        responseSchema: {
          type: 'OBJECT',
          properties: {
            summary: { type: 'STRING' },
            edits: {
              type: 'ARRAY',
              items: {
                type: 'OBJECT',
                properties: {
                  file: { type: 'STRING' },
                  oldString: { type: 'STRING' },
                  newString: { type: 'STRING' }
                },
                required: ['file', 'oldString', 'newString']
              }
            }
          },
          required: ['summary', 'edits']
        }
      }
    });

    const backoffDelays = [1500, 3500, 7000];
    let moveToNextModel = false;

    for (let attempt = 0; attempt <= backoffDelays.length; attempt += 1) {
      let res;
      try {
        res = await fetchImpl(url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body
        });
      } catch (err) {
        lastError = `Network error on ${model}: ${err instanceof Error ? err.message : String(err)}`;
        if (attempt < backoffDelays.length) {
          await sleepImpl(backoffDelays[attempt]);
          continue;
        }
        moveToNextModel = true;
        break;
      }

      if (res.status === 404) {
        lastError = `Model ${model} returned 404`;
        console.warn(`[auto-fix] Model "${model}" not found (404).`);
        if (!discoveredDynamic) {
          discoveredDynamic = true;
          const discovered = await discoverFallbackModels(apiKey, fetchImpl);
          for (const d of discovered) {
            if (!queue.includes(d)) queue.push(d);
          }
          if (discovered.length > 0) {
            console.log(`[auto-fix] Discovered fallback models via /v1beta/models: ${discovered.slice(0, 6).join(', ')}`);
          }
        }
        moveToNextModel = true;
        break;
      }

      if (res.status === 429 || res.status === 500 || res.status === 503) {
        lastError = `Model ${model} returned HTTP ${res.status}`;
        if (attempt < backoffDelays.length) {
          const waitMs = backoffDelays[attempt] + Math.floor(Math.random() * 400);
          console.warn(`[auto-fix] HTTP ${res.status} on ${model}; retrying in ${waitMs}ms...`);
          await sleepImpl(waitMs);
          continue;
        }
        moveToNextModel = true;
        break;
      }

      if (!res.ok) {
        const errText = await res.text().catch(() => '');
        lastError = `Model ${model} returned HTTP ${res.status}: ${errText.slice(0, 300)}`;
        moveToNextModel = true;
        break;
      }

      const payload = await res.json();
      const rawText = payload?.candidates?.[0]?.content?.parts?.[0]?.text;
      if (!rawText) {
        lastError = `Empty response text from ${model}`;
        moveToNextModel = true;
        break;
      }

      try {
        const parsed = JSON.parse(rawText);
        if (parsed && Array.isArray(parsed.edits)) {
          return {
            model,
            summary: typeof parsed.summary === 'string' ? parsed.summary : '',
            edits: parsed.edits
          };
        }
        lastError = `Malformed JSON schema from ${model}`;
        moveToNextModel = true;
        break;
      } catch (err) {
        lastError = `Invalid JSON from ${model}: ${err instanceof Error ? err.message : String(err)}`;
        moveToNextModel = true;
        break;
      }
    }

    if (!moveToNextModel) break;
  }

  throw new Error(`All Gemini models failed: ${lastError}`);
}

/**
 * Applies surgical search-and-replace edits while strictly blocking sensitive files.
 * In monorepo mode, if an edit targets android-build/..., also mirrors the patch into
 * src/engine/androidProjectGenerator.ts when uniquely matched.
 */
export function applySurgicalEdits(edits, repoRoot, options = {}) {
  const { gradleDir = '.' } = options;
  const applied = [];
  const skipped = [];
  const rootResolved = path.resolve(repoRoot);
  const monorepoGenAbs = path.resolve(repoRoot, 'src/engine/androidProjectGenerator.ts');
  const hasMonorepoGenerator = gradleDir !== '.' && fs.existsSync(monorepoGenAbs);

  for (const edit of edits) {
    if (!edit || typeof edit.file !== 'string' || typeof edit.oldString !== 'string' || typeof edit.newString !== 'string') {
      skipped.push({ file: edit?.file ?? '<invalid>', reason: 'Malformed edit object' });
      continue;
    }

    const relFile = edit.file.replace(/\\/g, '/').trim().replace(/^\.\//, '');
    if (isSensitiveFile(relFile)) {
      skipped.push({ file: relFile, reason: 'Blocked sensitive file' });
      continue;
    }
    if (!edit.oldString || edit.oldString === edit.newString) {
      skipped.push({ file: relFile, reason: 'Empty or no-op edit' });
      continue;
    }

    const absFile = path.resolve(repoRoot, relFile);
    if (!absFile.startsWith(rootResolved + path.sep) || !fs.existsSync(absFile)) {
      skipped.push({ file: relFile, reason: 'File does not exist inside repository' });
      continue;
    }

    const current = fs.readFileSync(absFile, 'utf8');
    let next = null;
    if (current.includes(edit.oldString)) {
      next = current.replace(edit.oldString, edit.newString);
    } else {
      const normalizedCurrent = current.replace(/\r\n/g, '\n');
      const normalizedOld = edit.oldString.replace(/\r\n/g, '\n');
      if (normalizedCurrent.includes(normalizedOld)) {
        next = normalizedCurrent.replace(normalizedOld, edit.newString.replace(/\r\n/g, '\n'));
      }
    }

    if (next === null || next === current) {
      skipped.push({ file: relFile, reason: 'oldString not found in file' });
      continue;
    }

    fs.writeFileSync(absFile, next, 'utf8');
    applied.push({ file: relFile, oldString: edit.oldString, newString: edit.newString });

    // Mirror patch from generated android-build/... into src/engine/androidProjectGenerator.ts when applicable
    if (hasMonorepoGenerator && relFile.startsWith(gradleDir.replace(/\\/g, '/') + '/')) {
      const genContent = fs.readFileSync(monorepoGenAbs, 'utf8');
      if (genContent.includes(edit.oldString)) {
        fs.writeFileSync(monorepoGenAbs, genContent.replace(edit.oldString, edit.newString), 'utf8');
        applied.push({ file: 'src/engine/androidProjectGenerator.ts', mirroredFrom: relFile });
      }
    }
  }

  return { applied, skipped };
}

function runShellCommand(command, cwd, env) {
  const res = spawnSync('bash', ['-lc', command], {
    cwd,
    env,
    encoding: 'utf8',
    maxBuffer: 40 * 1024 * 1024
  });
  return {
    status: res.status ?? 1,
    output: `${res.stdout ?? ''}\n${res.stderr ?? ''}`
  };
}

function runGradleBuild({ repoRoot, gradleDir, tasks, extraArgs, preBuildCmd }) {
  if (preBuildCmd) {
    console.log(`[auto-fix] Running pre-build command: ${preBuildCmd}`);
    const pre = runShellCommand(preBuildCmd, repoRoot, process.env);
    if (pre.status !== 0) {
      return { ok: false, output: `[pre-build failed]\n${pre.output}` };
    }
  }

  const absGradleDir = path.resolve(repoRoot, gradleDir);
  const gradlewPath = path.join(absGradleDir, 'gradlew');
  const hasGradlew = fs.existsSync(gradlewPath);
  const cmd = hasGradlew ? './gradlew' : 'gradle';
  const cwd = hasGradlew ? absGradleDir : repoRoot;

  const args = [];
  if (!hasGradlew && gradleDir !== '.') {
    args.push('-p', gradleDir);
  }
  args.push(...tasks, '--stacktrace', ...extraArgs);

  console.log(`[auto-fix] Executing: ${cmd} ${args.filter((a) => !/Password=/i.test(a)).join(' ')}`);
  const res = spawnSync(cmd, args, {
    cwd,
    env: process.env,
    encoding: 'utf8',
    maxBuffer: 50 * 1024 * 1024
  });

  const combined = `${res.stdout ?? ''}\n${res.stderr ?? ''}`;
  const ok = res.status === 0 && (combined.includes('BUILD SUCCESSFUL') || res.status === 0);
  return { ok, output: combined };
}

function parseShellArgs(raw) {
  if (!raw || !raw.trim()) return [];
  const args = [];
  let current = '';
  let quote = null;
  for (let i = 0; i < raw.length; i += 1) {
    const ch = raw[i];
    if (quote) {
      if (ch === quote) quote = null;
      else current += ch;
    } else if (ch === '"' || ch === "'") {
      quote = ch;
    } else if (/\s/.test(ch)) {
      if (current) {
        args.push(current);
        current = '';
      }
    } else {
      current += ch;
    }
  }
  if (current) args.push(current);
  return args;
}

function writeReport(reportLines) {
  const markdown = reportLines.join('\n');
  const reportPath = process.env.AUTOFIX_REPORT_PATH;
  if (reportPath) {
    fs.writeFileSync(reportPath, markdown, 'utf8');
  }
  const summaryPath = process.env.GITHUB_STEP_SUMMARY;
  if (summaryPath) {
    fs.appendFileSync(summaryPath, `\n${markdown}\n`, 'utf8');
  }
}

async function main() {
  const repoRoot = process.cwd();
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  const logPath = process.env.FAILED_LOG_PATH || 'build-failure.log';

  if (!apiKey) {
    console.error('[auto-fix] GEMINI_API_KEY is not configured.');
    process.exit(1);
  }
  if (!fs.existsSync(logPath)) {
    console.error(`[auto-fix] Build log not found at FAILED_LOG_PATH=${logPath}`);
    process.exit(1);
  }

  const gradleDir =
    process.env.GRADLE_PROJECT_DIR ||
    (fs.existsSync(path.resolve(repoRoot, 'build.gradle.kts')) || fs.existsSync(path.resolve(repoRoot, 'build.gradle'))
      ? '.'
      : fs.existsSync(path.resolve(repoRoot, 'android-build/build.gradle.kts'))
        ? 'android-build'
        : '.');

  const gradleTasks = parseShellArgs(process.env.GRADLE_TASKS || 'assembleRelease');
  const gradleExtraArgs = parseShellArgs(process.env.GRADLE_EXTRA_ARGS || '');
  const preBuildCmd = process.env.PRE_BUILD_CMD?.trim() || '';
  const preferredModels = process.env.GEMINI_MODEL?.trim()
    ? [process.env.GEMINI_MODEL.trim(), ...DEFAULT_PREFERRED_MODELS]
    : [...DEFAULT_PREFERRED_MODELS];

  const isMonorepo = gradleDir !== '.' && fs.existsSync(path.resolve(repoRoot, 'src/engine/androidProjectGenerator.ts'));

  let currentLog = fs.readFileSync(logPath, 'utf8');
  let totalAppliedEdits = 0;
  const roundHistory = [];
  const reportLines = ['## Self-Healing CI Auto-Fix Report', ''];

  for (let round = 1; round <= MAX_ROUNDS; round += 1) {
    console.log(`\n[auto-fix] === Round ${round}/${MAX_ROUNDS} ===`);
    const extracted = extractBuildErrors(currentLog, repoRoot, gradleDir);
    const junitXmlErrors = extractJUnitXmlFailures(repoRoot, gradleDir);
    const errors = [...junitXmlErrors, ...extracted].slice(0, 40);
    const errorDigest =
      errors.length > 0
        ? errors.map((e) => `- [${e.kind}] ${e.file ?? '<build>'}${e.line ? `:${e.line}` : ''}: ${e.message}`).join('\n')
        : currentLog.split(/\r?\n/).slice(-80).join('\n');

    // Collect source snippets for each failing file
    const fileLinesMap = new Map();
    for (const err of errors) {
      if (!err.file) continue;
      if (!fileLinesMap.has(err.file)) fileLinesMap.set(err.file, []);
      if (err.line) fileLinesMap.get(err.file).push(err.line);
    }

    const fileContexts = [];
    for (const [relFile, errLines] of fileLinesMap.entries()) {
      const absFile = path.resolve(repoRoot, relFile);
      if (!fs.existsSync(absFile) || isSensitiveFile(relFile)) continue;
      const content = fs.readFileSync(absFile, 'utf8');
      fileContexts.push(`### File: ${relFile}\n${buildFileContextSnippet(content, errLines, 25)}`);
    }

    const crossFile = findCrossFileDeclarations(errors, repoRoot, gradleDir);
    const monorepoContext = isMonorepo ? findMonorepoGeneratorSnippets(errors, repoRoot) : '';

    const prompt = [
      'You are an expert Android (Kotlin K2, Jetpack Compose, Java, XML, Gradle) CI auto-fix engineer.',
      'Analyze the build failure below and return ONLY minimal, surgical search-and-replace edits in JSON matching { "summary": string, "edits": [{ "file": string, "oldString": string, "newString": string }] }.',
      'Strict rules:',
      '- NEVER edit .github/workflows/, .github/scripts/, *.jks, *.keystore, google-services.json, .env*, or local.properties.',
      '- Every oldString MUST match the target file verbatim (including exact indentation).',
      isMonorepo
        ? '- This repository generates android-build/ from src/engine/androidProjectGenerator.ts. Prefer emitting edits directly against src/engine/androidProjectGenerator.ts (matching the exact TypeScript template content) so the fix persists in git.'
        : '- Emit edits directly against the failing module source files (app/, wear/, build.gradle.kts, etc.).',
      '- Keep changes minimal and strictly focused on resolving the compiler/Gradle error.',
      roundHistory.length > 0 ? `\nPrevious rounds attempted:\n${roundHistory.join('\n')}` : '',
      '\n=== EXTRACTED BUILD ERRORS ===',
      errorDigest,
      fileContexts.length > 0 ? `\n=== FAILING FILE CONTEXTS ===\n${fileContexts.join('\n\n')}` : '',
      crossFile ? `\n=== CROSS-FILE DECLARATIONS & RESOURCES ===\n${crossFile}` : '',
      monorepoContext ? `\n=== MONOREPO GENERATOR SOURCE ===\n${monorepoContext}` : ''
    ]
      .filter(Boolean)
      .join('\n')
      .slice(0, 95000);

    let aiResult;
    try {
      aiResult = await requestGeminiFix({ apiKey, prompt, preferredModels });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      console.error(`[auto-fix] Gemini API failure: ${msg}`);
      reportLines.push(`- ❌ Round ${round}: errore API Gemini (${msg})`);
      writeReport(reportLines);
      process.exit(1);
    }

    console.log(`[auto-fix] Model ${aiResult.model} proposed ${aiResult.edits.length} edit(s): ${aiResult.summary}`);
    const { applied, skipped } = applySurgicalEdits(aiResult.edits, repoRoot, { gradleDir });

    if (skipped.length > 0) {
      console.warn(`[auto-fix] Skipped ${skipped.length} edit(s):`, skipped);
    }

    if (applied.length === 0) {
      reportLines.push(`- ⚠️ Round ${round} (${aiResult.model}): nessuna patch applicabile (${aiResult.summary || 'nessun edit'})`);
      if (totalAppliedEdits === 0) {
        writeReport(reportLines);
        process.exit(2);
      }
      break;
    }

    totalAppliedEdits += applied.length;
    const touchedFiles = Array.from(new Set(applied.map((a) => a.file)));
    roundHistory.push(`Round ${round}: ${aiResult.summary} (files: ${touchedFiles.join(', ')})`);
    reportLines.push(`- 🔧 Round ${round} (${aiResult.model}): ${aiResult.summary} (\`${touchedFiles.join('`, `')}\`)`);

    const buildRes = runGradleBuild({
      repoRoot,
      gradleDir,
      tasks: gradleTasks,
      extraArgs: gradleExtraArgs,
      preBuildCmd: isMonorepo && touchedFiles.some((f) => f.startsWith('src/')) ? preBuildCmd : ''
    });

    currentLog = buildRes.output;
    fs.writeFileSync(logPath, currentLog, 'utf8');

    if (buildRes.ok) {
      console.log(`[auto-fix] BUILD SUCCESSFUL on round ${round}! Signed APK(s) are ready on disk.`);
      reportLines.push('', `✅ **BUILD SUCCESSFUL** al round ${round}/${MAX_ROUNDS}. Gli APK release firmati sono pronti su disco.`);
      writeReport(reportLines);
      process.exit(0);
    }

    console.warn(`[auto-fix] Build still failing after round ${round}. Continuing...`);
  }

  reportLines.push('', `❌ **Auto-Fix non riuscito** dopo ${MAX_ROUNDS} tentativi. Consulta i log di compilazione.`);
  writeReport(reportLines);
  process.exit(totalAppliedEdits > 0 ? 3 : 2);
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  main().catch((err) => {
    console.error('[auto-fix] Fatal error:', err);
    process.exit(1);
  });
}
