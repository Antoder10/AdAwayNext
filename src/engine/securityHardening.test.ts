import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { generateAndroidProject } from './androidProjectGenerator';
import { DEFAULT_CONFIG } from './defaults';
import { cleanTrackingUrl } from './nextGenShieldEngine';
import { isPrivatePiHoleHost, isValidPiHoleUrl } from './piholeSync';
import { buildZipArchive, sanitizeZipEntryPath } from './zipBuilder';

test('cleanTrackingUrl rejects non-HTTP(S) schemes and malformed hosts while cleaning valid links', () => {
  for (const dangerous of [
    'javascript:alert(1)',
    'JAVASCRIPT:fetch("https://evil.test")',
    'data:text/html,<script>alert(1)</script>',
    'file:///etc/passwd',
    'intent://scan/#Intent;scheme=zxing;end',
    'vbscript:msgbox(1)',
    'localhost/admin?utm_source=x'
  ]) {
    const res = cleanTrackingUrl(dangerous);
    assert.ok(res.error, `Expected unsafe URL to be rejected: ${dangerous}`);
    assert.equal(res.cleanedUrl, '', `Expected cleanedUrl to be empty for rejected URL: ${dangerous}`);
  }

  const valid = cleanTrackingUrl('https://www.instagram.com/reel/ABC123/?igsh=xyz&utm_source=ig_web_copy_link');
  assert.equal(valid.error, undefined);
  assert.equal(valid.cleanedUrl, 'https://www.instagram.com/reel/ABC123/');
  assert.ok(valid.removedParams.includes('igsh'));
  assert.ok(valid.removedParams.includes('utm_source'));
});

test('sanitizeZipEntryPath and buildZipArchive block Zip Slip traversal and unsafe paths', () => {
  assert.equal(sanitizeZipEntryPath('NextShield/app/build.gradle.kts'), 'NextShield/app/build.gradle.kts');

  for (const unsafePath of [
    '../outside.txt',
    'NextShield/../../etc/passwd',
    '/etc/shadow',
    'NextShield\\evil\\file.txt',
    'C:Windows/win.ini',
    'NextShield/./foo.txt',
    'NextShield/null\0byte.txt',
    '   '
  ]) {
    assert.throws(
      () => sanitizeZipEntryPath(unsafePath),
      /Unsafe ZIP entry path/,
      `Expected path traversal or unsafe path to throw: ${unsafePath}`
    );
    assert.throws(() => buildZipArchive([{ path: unsafePath, content: 'x' }]));
  }
});

test('Pi-hole URL validator allows LAN HTTP and public HTTPS, while blocking cleartext public HTTP', () => {
  assert.equal(isPrivatePiHoleHost('192.168.1.10'), true);
  assert.equal(isPrivatePiHoleHost('10.0.0.2'), true);
  assert.equal(isPrivatePiHoleHost('172.16.5.4'), true);
  assert.equal(isPrivatePiHoleHost('100.64.10.20'), true);
  assert.equal(isPrivatePiHoleHost('pi.hole'), true);
  assert.equal(isPrivatePiHoleHost('pihole.local'), true);

  // Public IPv4 in 100.x outside RFC 6598 CGNAT (100.64.0.0/10) must NOT be treated as LAN
  assert.equal(isPrivatePiHoleHost('100.1.2.3'), false);
  assert.equal(isPrivatePiHoleHost('100.128.0.1'), false);
  assert.equal(isPrivatePiHoleHost('pihole.example.com'), false);

  assert.equal(isValidPiHoleUrl('http://192.168.1.10'), true);
  assert.equal(isValidPiHoleUrl('http://pi.hole'), true);
  assert.equal(isValidPiHoleUrl('http://100.64.0.2'), true);
  assert.equal(isValidPiHoleUrl('https://pihole.example.com'), true);

  assert.equal(isValidPiHoleUrl('http://pihole.example.com'), false);
  assert.equal(isValidPiHoleUrl('http://100.1.2.3'), false);
  assert.equal(isValidPiHoleUrl('javascript:alert(1)'), false);
});

test('repository root CI workflow and Web Studio storage avoid injection, hardcoded passwords, and persisted tokens', () => {
  const rootWorkflow = fs.readFileSync(path.resolve('.github/workflows/build-apk.yml'), 'utf8');
  assert.ok(rootWorkflow.includes('INPUT_VERSION_NAME: ${{ inputs.version_name }}'));
  assert.ok(!rootWorkflow.includes('if [ -n "${{ inputs.version_name }}" ]'));
  assert.ok(!rootWorkflow.includes('nextshield2026'));
  assert.ok(rootWorkflow.includes('openssl rand -hex 24'));

  const appTsx = fs.readFileSync(path.resolve('src/App.tsx'), 'utf8');
  assert.ok(appTsx.includes("apiToken: ''"), 'App.tsx must strip Pi-hole apiToken before localStorage & backup export');
});

test('unified Self-Healing build-apk.yml and manual-only autofix.yml (root and Android export) prevent duplicate runners and publish directly to GitHub Releases', () => {
  const rootBuildApk = fs.readFileSync(path.resolve('.github/workflows/build-apk.yml'), 'utf8');
  const rootAutofix = fs.readFileSync(path.resolve('.github/workflows/autofix.yml'), 'utf8');
  const rootScript = fs.readFileSync(path.resolve('.github/scripts/auto-fix-build.mjs'), 'utf8');
  const generated = generateAndroidProject(DEFAULT_CONFIG);
  const genBuildApk = generated.find((f) => f.path === '.github/workflows/build-apk.yml')?.content ?? '';
  const genAutofix = generated.find((f) => f.path === '.github/workflows/autofix.yml')?.content ?? '';
  const genScript = generated.find((f) => f.path === '.github/scripts/auto-fix-build.mjs')?.content ?? '';

  assert.equal(genScript, rootScript, 'exported .github/scripts/auto-fix-build.mjs must stay in exact sync with root');

  for (const [label, buildYaml] of [
    ['root build-apk.yml', rootBuildApk],
    ['generated build-apk.yml', genBuildApk]
  ]) {
    assert.ok(buildYaml.includes('contents: write'), `${label} must grant contents: write`);
    assert.ok(buildYaml.includes('pull-requests: write'), `${label} must grant pull-requests: write`);
    assert.ok(buildYaml.includes('cancel-in-progress: true'), `${label} must cancel superseded runs`);
    assert.ok(buildYaml.includes('fetch-depth: 0'), `${label} must checkout with fetch-depth: 0`);
    assert.ok(buildYaml.includes("node-version: '22'"), `${label} must set up Node.js 22`);
    assert.ok(buildYaml.includes('workflow_dispatch:'), `${label} must enable workflow_dispatch`);
    assert.ok(!buildYaml.includes('actions/upload-artifact'), `${label} must not use actions/upload-artifact`);
    assert.ok(buildYaml.includes('tee "$FAILED_LOG_PATH"'), `${label} must tee build output to FAILED_LOG_PATH`);
    assert.ok(buildYaml.includes('node .github/scripts/auto-fix-build.mjs'), `${label} must run inline auto-fix-build.mjs`);
    assert.ok(
      buildYaml.includes('fix(ci): auto-fix build #${RUN_NUMBER}'),
      `${label} must commit verified fixes with fix(ci): auto-fix build #RUN_NUMBER`
    );
    assert.ok(
      buildYaml.includes('git push origin "HEAD:refs/heads/${BASE_BRANCH}"'),
      `${label} must attempt direct push to BASE_BRANCH`
    );
    assert.ok(
      buildYaml.includes('FIX_BRANCH="autofix/build-${RUN_NUMBER}"'),
      `${label} must fall back to autofix/build-RUN_NUMBER`
    );
    assert.ok(buildYaml.includes('.github/workflows/ .github/scripts/'), `${label} must protect workflow & script dirs`);
    assert.ok(buildYaml.includes('google-services.json'), `${label} must protect temporary google-services.json`);
    assert.ok(buildYaml.includes('COMMIT_SHA="$(git rev-parse HEAD)"'), `${label} must target current HEAD commit SHA`);
    assert.ok(buildYaml.includes('TAG="${RELEASE_TAG}"'), `${label} must publish using synchronized RELEASE_TAG`);
    assert.ok(!buildYaml.includes('TAG="v1.0.${RUN_NUMBER}"'), `${label} must NOT hardcode legacy v1.0.RUN_NUMBER tag`);
    assert.ok(
      buildYaml.includes("versionCode='${APP_VERSION_CODE}'"),
      `${label} must verify APK versionCode via aapt2 dump badging`
    );
    assert.ok(
      buildYaml.includes("versionName='${APP_VERSION_NAME}'"),
      `${label} must verify APK versionName via aapt2 dump badging`
    );
    assert.ok(buildYaml.includes('RUN_ATTEMPT: ${{ github.run_attempt }}'), `${label} must track github.run_attempt for re-runs`);
    assert.ok(buildYaml.includes('gh release list --repo "$REPO_FULL_NAME"'), `${label} must inspect existing GitHub Releases for monotonic versioning`);
    assert.ok(buildYaml.includes('gh release upload "$TAG"'), `${label} must support --clobber re-run upload`);
    assert.ok(buildYaml.includes('--clobber'), `${label} must pass --clobber on existing releases`);
    assert.ok(buildYaml.includes('gh release create "$TAG"'), `${label} must create GitHub Release via gh release`);
    assert.ok(buildYaml.includes('--prerelease'), `${label} must mark autofix/* releases as --prerelease`);
    assert.ok(buildYaml.includes('--latest'), `${label} must mark main branch releases as --latest`);
    assert.ok(buildYaml.includes('apksigner'), `${label} must preserve apksigner verification`);
    assert.ok(buildYaml.includes('-wear.apk'), `${label} must support Wear OS -wear.apk naming`);
    assert.ok(
      !/^\s*if:.*\bsecrets\./m.test(buildYaml),
      `${label} must NEVER reference secrets.* directly inside an if: expression`
    );
    assert.ok(
      buildYaml.includes('if [ -z "${GEMINI_API_KEY:-}" ]; then'),
      `${label} must guard missing GEMINI_API_KEY inside the step shell block`
    );
  }

  for (const [label, yaml] of [
    ['root autofix.yml', rootAutofix],
    ['generated autofix.yml', genAutofix]
  ]) {
    assert.ok(!yaml.includes('workflow_run:'), `${label} must NOT have workflow_run trigger (no duplicate runners)`);
    assert.ok(yaml.includes('workflow_dispatch:'), `${label} must remain runnable via workflow_dispatch`);
    assert.ok(yaml.includes('actions: write'), `${label} must grant actions: write to dispatch build-apk.yml`);
    assert.ok(
      yaml.includes('gh workflow run build-apk.yml --repo "$REPO_FULL_NAME" --ref "$REF_NAME"'),
      `${label} must dispatch build-apk.yml`
    );
  }
});

test('auto-fix-build.mjs parses K2/Java/XML/Gradle errors, blocks sensitive files, and performs 429 backoff + 404 /v1beta/models fallback', async () => {
  const mod = await import('../../.github/scripts/auto-fix-build.mjs');

  // 1. Sensitive file blocking
  for (const blocked of [
    '.github/workflows/build-apk.yml',
    '.github/scripts/auto-fix-build.mjs',
    'release.keystore',
    'app/signing.jks',
    'app/google-services.json',
    '.env',
    '.env.production',
    'local.properties',
    '.ci-signing/release.keystore',
    '../outside.kt'
  ]) {
    assert.equal(mod.isSensitiveFile(blocked), true, `Expected sensitive file to be blocked: ${blocked}`);
  }
  assert.equal(mod.isSensitiveFile('app/src/main/java/com/nextshield/adblock/MainActivity.kt'), false);
  assert.equal(mod.isSensitiveFile('wear/src/main/java/com/nextshield/wear/WearMain.kt'), false);

  // 2. Error extraction across Kotlin K2, Java, XML, and Gradle across modules
  const sampleLog = [
    "e: file:///home/runner/work/Repo/Repo/app/src/main/java/com/nextshield/adblock/AntiPhishingEngine.kt:524:42 Unresolved reference 'ic_shield_notification'.",
    '/home/runner/work/Repo/Repo/wear/src/main/java/com/nextshield/wear/TileHelper.java:18: error: cannot find symbol',
    '/home/runner/work/Repo/Repo/app/src/main/res/layout/activity_main.xml:12: error: resource drawable/missing_icon not found.',
    '> Task :app:compileReleaseKotlin FAILED'
  ].join('\n');

  const errors = mod.extractBuildErrors(sampleLog, process.cwd(), '.');
  assert.equal(errors.length, 4);
  assert.equal(errors[0].kind, 'kotlin');
  assert.equal(errors[0].file, 'app/src/main/java/com/nextshield/adblock/AntiPhishingEngine.kt');
  assert.equal(errors[0].line, 524);
  assert.equal(errors[1].kind, 'java');
  assert.equal(errors[1].file, 'wear/src/main/java/com/nextshield/wear/TileHelper.java');
  assert.equal(errors[2].kind, 'xml');
  assert.equal(errors[3].kind, 'gradle-task');

  // 3. File context builder includes imports, enclosing class header, and error window
  const ktSample = [
    'package com.nextshield.adblock',
    'import android.content.Context',
    '',
    'object AntiPhishingEngine {',
    '    fun notifyUser(ctx: Context) {',
    '        val icon = R.drawable.ic_shield_notification',
    '    }',
    '}'
  ].join('\n');
  const snippet = mod.buildFileContextSnippet(ktSample, [6], 3);
  assert.ok(snippet.includes('import android.content.Context'));
  assert.ok(snippet.includes('object AntiPhishingEngine {'));
  assert.ok(snippet.includes('>>> 6:'));

  // 4. Gemini REST API 404 dynamic /v1beta/models fallback + 429 retry backoff
  const calls: string[] = [];
  let flashAttempts = 0;
  const mockFetch = async (url: string) => {
    calls.push(url);
    if (url.includes('gemini-4-hydrogen:generateContent')) {
      return { ok: false, status: 404, text: async () => 'not found' };
    }
    if (url.includes('/v1beta/models?key=')) {
      return {
        ok: true,
        status: 200,
        json: async () => ({
          models: [
            { name: 'models/gemini-2.5-flash', supportedGenerationMethods: ['generateContent'] },
            { name: 'models/text-embedding-004', supportedGenerationMethods: ['embedContent'] }
          ]
        })
      };
    }
    if (url.includes('gemini-3.5-flash-lite:generateContent')) {
      return { ok: false, status: 404, text: async () => 'not found' };
    }
    if (url.includes('gemini-2.5-flash:generateContent')) {
      flashAttempts += 1;
      if (flashAttempts === 1) {
        return { ok: false, status: 429, text: async () => 'rate limited' };
      }
      return {
        ok: true,
        status: 200,
        json: async () => ({
          candidates: [
            {
              content: {
                parts: [
                  {
                    text: JSON.stringify({
                      summary: 'Use existing ic_shield_status drawable',
                      edits: [
                        {
                          file: 'app/src/main/java/com/nextshield/adblock/AntiPhishingEngine.kt',
                          oldString: 'R.drawable.ic_shield_notification',
                          newString: 'R.drawable.ic_shield_status'
                        }
                      ]
                    })
                  }
                ]
              }
            }
          ]
        })
      };
    }
    return { ok: false, status: 500, text: async () => 'unexpected' };
  };

  const result = await mod.requestGeminiFix({
    apiKey: 'test-key',
    prompt: 'fix build',
    preferredModels: [],
    fetchImpl: mockFetch as unknown as typeof fetch,
    sleepImpl: async () => {}
  });
  assert.equal(result.model, 'gemini-2.5-flash');
  assert.equal(result.edits.length, 1);
  assert.ok(calls.some((u) => u.includes('/v1beta/models?key=')), 'Must query /v1beta/models on 404');
  assert.equal(flashAttempts, 2, 'Must retry after HTTP 429');
});


