import assert from 'node:assert/strict';
import test from 'node:test';
import {
  applyDeterministicKotlinFixes,
  buildSafeErrorDigest,
  parseAiPatchOperations,
  parseCiFailures,
  shouldSkipAutofixForCommit
} from './autofixEngine';

test('parseCiFailures detects Kotlin nullable mismatch, unresolved reference, and Compose UnrememberedMutableState', () => {
  const sampleLog = `
> Task :app:compileDebugKotlin FAILED
e: file:///repo/android-build/app/src/main/java/com/nextshield/adblock/hosts/BrokenSiteDebugger.kt:22:55 Argument type mismatch: actual type is 'kotlin.String?', but 'kotlin.String' was expected.
e: file:///repo/android-build/app/src/main/java/com/nextshield/adblock/ui/LinkCleanerActivity.kt:104:29 Unresolved reference 'remember'.
LinkCleanerActivity.kt:104: Error: Creating a state object during composition without using remember [UnrememberedMutableState]
`;

  const parsed = parseCiFailures(sampleLog);
  assert.equal(parsed.length, 3);
  assert.equal(parsed[0].kind, 'kotlin_nullable_mismatch');
  assert.equal(parsed[0].line, 22);
  assert.equal(parsed[1].kind, 'kotlin_unresolved_reference');
  assert.equal(parsed[1].symbol, 'remember');
  assert.equal(parsed[2].kind, 'compose_unremembered_state');
});

test('applyDeterministicKotlinFixes wraps unremembered mutableStateOf and injects missing remember import', () => {
  const brokenKt = `import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue

class DemoActivity {
    fun render() {
        setContent {
            var feedback by mutableStateOf<String?>(null)
        }
    }
}`;

  const res = applyDeterministicKotlinFixes(brokenKt, [
    {
      kind: 'compose_unremembered_state',
      rawLine: 'UnrememberedMutableState'
    }
  ]);

  assert.equal(res.applied, true);
  assert.ok(res.updatedContent.includes('import androidx.compose.runtime.remember'));
  assert.ok(res.updatedContent.includes('var feedback by remember { mutableStateOf<String?>(null) }'));
});

test('buildSafeErrorDigest redacts tokens and passwords while preserving compiler errors', () => {
  const raw = `
Running gradle -PreleaseStorePassword=supersecret123 -PreleaseKeyPassword=keypass456
Token ghp_abcdefghijklmnopqrstuv123456
e: file:///app/MainActivity.kt:44:10 Unresolved reference 'Foo'
> Task :app:compileReleaseKotlin FAILED
`;

  const digest = buildSafeErrorDigest(raw);
  assert.ok(!digest.includes('supersecret123'));
  assert.ok(!digest.includes('keypass456'));
  assert.ok(!digest.includes('ghp_abcdefgh'));
  assert.ok(digest.includes("Unresolved reference 'Foo'"));
  assert.ok(digest.includes(':app:compileReleaseKotlin FAILED'));
});

test('parseAiPatchOperations accepts only safe src/ and scripts/ TypeScript patches and rejects path traversal', () => {
  const payload = JSON.stringify({
    patches: [
      {
        targetFile: 'src/engine/androidProjectGenerator.ts',
        search: 'BrokenSiteCandidate(entry.domain, entry.appName',
        replace: 'BrokenSiteCandidate(entry.domain, resolvedApp',
        reason: 'Unwrap nullable appName'
      },
      {
        targetFile: '.github/workflows/build-apk.yml',
        search: 'runs-on: ubuntu-latest',
        replace: 'runs-on: evil',
        reason: 'Should be rejected'
      },
      {
        targetFile: '../etc/passwd',
        search: 'root:x:0:0:',
        replace: 'hacked',
        reason: 'Traversal should be rejected'
      }
    ]
  });

  const ops = parseAiPatchOperations(payload);
  assert.equal(ops.length, 1);
  assert.equal(ops[0].targetFile, 'src/engine/androidProjectGenerator.ts');
});

test('shouldSkipAutofixForCommit prevents infinite CI loops on bot and autofix commits', () => {
  assert.equal(shouldSkipAutofixForCommit('fix(ci-autofix): wrap remember [autofix-ci]', 'Dev'), true);
  assert.equal(shouldSkipAutofixForCommit('Update UI', 'github-actions[bot]'), true);
  assert.equal(shouldSkipAutofixForCommit('Add VPN coexistence card', 'Antonio'), false);
});
