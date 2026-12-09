export interface ParsedCiFailure {
  kind:
    | 'kotlin_nullable_mismatch'
    | 'kotlin_unresolved_reference'
    | 'compose_unremembered_state'
    | 'xml_unescaped_amp'
    | 'unknown';
  filePath?: string;
  line?: number;
  symbol?: string;
  rawLine: string;
}

export interface DeterministicPatchResult {
  applied: boolean;
  description: string;
  updatedContent: string;
}

export interface AiPatchOperation {
  targetFile: string;
  search: string;
  replace: string;
  reason: string;
}

const KNOWN_KOTLIN_IMPORTS: Record<string, string> = {
  remember: 'import androidx.compose.runtime.remember',
  rememberCoroutineScope: 'import androidx.compose.runtime.rememberCoroutineScope',
  LaunchedEffect: 'import androidx.compose.runtime.LaunchedEffect',
  mutableStateOf: 'import androidx.compose.runtime.mutableStateOf',
  mutableIntStateOf: 'import androidx.compose.runtime.mutableIntStateOf',
  mutableLongStateOf: 'import androidx.compose.runtime.mutableLongStateOf',
  CoroutineScope: 'import kotlinx.coroutines.CoroutineScope',
  Dispatchers: 'import kotlinx.coroutines.Dispatchers',
  withContext: 'import kotlinx.coroutines.withContext',
  launch: 'import kotlinx.coroutines.launch',
  delay: 'import kotlinx.coroutines.delay',
  LiveProtectionSnapshot: 'import com.nextshield.adblock.state.LiveProtectionSnapshot',
  RulesUiSummary: 'import com.nextshield.adblock.hosts.RulesUiSummary',
  HostsSyncState: 'import com.nextshield.adblock.hosts.HostsSyncState',
  ProtectionStateStore: 'import com.nextshield.adblock.state.ProtectionStateStore',
  HostsRepository: 'import com.nextshield.adblock.hosts.HostsRepository'
};

/**
 * Extracts concise, actionable compiler/lint failure lines from raw Gradle/Kotlin/TSC logs.
 */
export function parseCiFailures(logOutput: string): ParsedCiFailure[] {
  const failures: ParsedCiFailure[] = [];
  const seen = new Set<string>();
  const lines = logOutput.split(/\r?\n/);

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) continue;

    // Kotlin nullable argument mismatch:
    // e: file:///.../Foo.kt:22:55 Argument type mismatch: actual type is 'kotlin.String?', but 'kotlin.String' was expected.
    const nullMatch = line.match(
      /^e:\s+(?:file:\/\/)?(.+?\.kt):(\d+)(?::\d+)?\s+.*actual type is ['"]kotlin\.String\?['"].*['"]kotlin\.String['"]/i
    );
    if (nullMatch) {
      const key = `null:${nullMatch[1]}:${nullMatch[2]}`;
      if (!seen.has(key)) {
        seen.add(key);
        failures.push({
          kind: 'kotlin_nullable_mismatch',
          filePath: nullMatch[1],
          line: Number(nullMatch[2]),
          rawLine: line
        });
      }
      continue;
    }

    // Kotlin unresolved reference:
    // e: file:///.../Foo.kt:104:29 Unresolved reference 'remember'.
    const unresMatch = line.match(
      /^e:\s+(?:file:\/\/)?(.+?\.kt):(\d+)(?::\d+)?\s+Unresolved reference(?::|\s+)['"`]?([A-Za-z_]\w*)['"`]?/i
    );
    if (unresMatch) {
      const key = `unres:${unresMatch[1]}:${unresMatch[3]}`;
      if (!seen.has(key)) {
        seen.add(key);
        failures.push({
          kind: 'kotlin_unresolved_reference',
          filePath: unresMatch[1],
          line: Number(unresMatch[2]),
          symbol: unresMatch[3],
          rawLine: line
        });
      }
      continue;
    }

    // AndroidX Compose Lint: UnrememberedMutableState
    if (line.includes('UnrememberedMutableState')) {
      const fileMatch = line.match(/([^\s:]+\.kt):(\d+)/);
      const key = `unrem:${fileMatch?.[1] ?? 'any'}:${fileMatch?.[2] ?? '0'}`;
      if (!seen.has(key)) {
        seen.add(key);
        failures.push({
          kind: 'compose_unremembered_state',
          filePath: fileMatch?.[1],
          line: fileMatch ? Number(fileMatch[2]) : undefined,
          rawLine: line
        });
      }
      continue;
    }

    // XML unescaped ampersand
    if (line.includes('The entity name must immediately follow the') && line.includes('.xml')) {
      const xmlMatch = line.match(/([^\s:]+\.xml):(\d+)/);
      const key = `xml:${xmlMatch?.[1] ?? 'any'}`;
      if (!seen.has(key)) {
        seen.add(key);
        failures.push({
          kind: 'xml_unescaped_amp',
          filePath: xmlMatch?.[1],
          line: xmlMatch ? Number(xmlMatch[2]) : undefined,
          rawLine: line
        });
      }
      continue;
    }

    // Generic Kotlin/TypeScript/Gradle error lines
    if (/^(?:e:\s+|error\s+TS\d+:|FAILURE:|\* What went wrong:)/i.test(line)) {
      if (!seen.has(line) && failures.length < 25) {
        seen.add(line);
        failures.push({
          kind: 'unknown',
          rawLine: line
        });
      }
    }
  }

  return failures;
}

/**
 * Extracts a compact, sanitized diagnostic summary safe for GitHub Step Summary (strips secrets/tokens).
 */
export function buildSafeErrorDigest(logOutput: string, maxLines = 40): string {
  const sanitized = logOutput
    .replace(/(ghp_|ghs_|github_pat_|AIza)[A-Za-z0-9_\-]+/g, '[REDACTED_TOKEN]')
    .replace(/(-Prelease(?:Store|Key)Password=)[^\s]+/g, '$1[REDACTED]')
    .replace(/(KEYSTORE_BASE64|KEYSTORE_PASSWORD|KEY_PASSWORD|GEMINI_API_KEY)=[^\s]+/g, '$1=[REDACTED]');

  const important = sanitized
    .split(/\r?\n/)
    .map((l) => l.trimEnd())
    .filter((l) =>
      /^(e:|error\b|FAILURE:|Caused by:|\* What went wrong:|> Task .* FAILED|.*UnrememberedMutableState|.*Argument type mismatch|.*Unresolved reference|.*Method too large|.*TS\d+:)/i.test(
        l.trim()
      )
    );

  const unique: string[] = [];
  for (const line of important) {
    if (!unique.includes(line)) unique.push(line);
    if (unique.length >= maxLines) break;
  }

  if (unique.length === 0) {
    const tail = sanitized.split(/\r?\n/).slice(-maxLines).join('\n');
    return tail.trim();
  }

  return unique.join('\n');
}

/**
 * Applies deterministic, zero-hallucination fixes to a Kotlin source string (or generator source)
 * for known high-frequency Android/Compose CI failures.
 */
export function applyDeterministicKotlinFixes(
  source: string,
  failures: ParsedCiFailure[]
): DeterministicPatchResult {
  let content = source;
  const appliedDescriptions: string[] = [];

  // 1. Fix Compose UnrememberedMutableState inside setContent { ... }
  const hasUnrememberedFailure = failures.some((f) => f.kind === 'compose_unremembered_state');
  const unrememberedRegex =
    /(setContent\s*\{\s*\n\s*(?:val|var)\s+[a-zA-Z_]\w*\s+by\s+)(mutable(?:Int|Long|Float|Double)?StateOf(?:<[^>]+>)?\([^)]*\))/g;
  if (hasUnrememberedFailure || unrememberedRegex.test(content)) {
    const next = content.replace(unrememberedRegex, '$1remember { $2 }');
    if (next !== content) {
      content = next;
      if (!content.includes('import androidx.compose.runtime.remember')) {
        content = content.replace(
          'import androidx.compose.runtime.mutableStateOf',
          'import androidx.compose.runtime.mutableStateOf\nimport androidx.compose.runtime.remember'
        );
      }
      appliedDescriptions.push('Wrapped unremembered mutableStateOf in remember { ... }');
    }
  }

  // 2. Fix known missing Kotlin/Compose imports reported by kotlinc
  for (const failure of failures) {
    if (failure.kind === 'kotlin_unresolved_reference' && failure.symbol) {
      const importLine = KNOWN_KOTLIN_IMPORTS[failure.symbol];
      if (importLine && !content.includes(importLine)) {
        const pkgAnchor = content.match(/^import\s+[^\n]+/m);
        if (pkgAnchor) {
          content = content.replace(pkgAnchor[0], `${pkgAnchor[0]}\n${importLine}`);
          appliedDescriptions.push(`Added missing Kotlin import for ${failure.symbol}`);
        }
      }
    }
  }

  // 3. Fix unescaped ampersands in XML blocks if XML failure detected
  if (failures.some((f) => f.kind === 'xml_unescaped_amp')) {
    const next = content.replace(/&(?!amp;|lt;|gt;|quot;|apos;|#[0-9]+;|#x[0-9a-fA-F]+;)/g, '&amp;');
    if (next !== content) {
      content = next;
      appliedDescriptions.push('Escaped raw & entities in XML');
    }
  }

  return {
    applied: appliedDescriptions.length > 0,
    description: appliedDescriptions.join('; '),
    updatedContent: content
  };
}

/**
 * Validates and parses a JSON patch array returned by Gemini autofix fallback.
 * Restricts target files to safe repository source paths only.
 */
export function parseAiPatchOperations(rawResponse: string): AiPatchOperation[] {
  const cleaned = rawResponse
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();

  let parsed: unknown;
  try {
    parsed = JSON.parse(cleaned);
  } catch {
    return [];
  }

  const list = Array.isArray(parsed)
    ? parsed
    : parsed && typeof parsed === 'object' && Array.isArray((parsed as { patches?: unknown }).patches)
      ? (parsed as { patches: unknown[] }).patches
      : [];

  const valid: AiPatchOperation[] = [];
  for (const item of list) {
    if (!item || typeof item !== 'object') continue;
    const rec = item as Record<string, unknown>;
    const targetFile = typeof rec.targetFile === 'string' ? rec.targetFile.trim() : '';
    const search = typeof rec.search === 'string' ? rec.search : '';
    const replace = typeof rec.replace === 'string' ? rec.replace : '';
    const reason = typeof rec.reason === 'string' ? rec.reason.trim() : 'AI CI autofix';

    const isAllowedPath =
      (targetFile.startsWith('src/') || targetFile.startsWith('scripts/')) &&
      !targetFile.includes('..') &&
      !targetFile.startsWith('/') &&
      (targetFile.endsWith('.ts') || targetFile.endsWith('.tsx'));

    if (isAllowedPath && search.length >= 8 && search !== replace) {
      valid.push({ targetFile, search, replace, reason });
    }
  }

  return valid;
}

/**
 * Prevents infinite GitHub Actions autofix loops by detecting bot/autofix commit signatures.
 */
export function shouldSkipAutofixForCommit(commitMessage: string, authorName: string): boolean {
  const msg = commitMessage.toLowerCase();
  const author = authorName.toLowerCase();
  return (
    msg.includes('[autofix-ci]') ||
    msg.includes('[skip ci]') ||
    msg.startsWith('fix(ci-autofix):') ||
    author.includes('github-actions[bot]') ||
    author.includes('autofix')
  );
}
