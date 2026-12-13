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

test('autofix.yml (root and Android export) enforces actions:write, anti-loop guard, sensitive-file protection, direct push + PR fallback, and build-apk.yml dispatch', () => {
  const rootBuildApk = fs.readFileSync(path.resolve('.github/workflows/build-apk.yml'), 'utf8');
  const rootAutofix = fs.readFileSync(path.resolve('.github/workflows/autofix.yml'), 'utf8');
  const generated = generateAndroidProject(DEFAULT_CONFIG);
  const genBuildApk = generated.find((f) => f.path === '.github/workflows/build-apk.yml')?.content ?? '';
  const genAutofix = generated.find((f) => f.path === '.github/workflows/autofix.yml')?.content ?? '';

  for (const [label, buildYaml] of [
    ['root build-apk.yml', rootBuildApk],
    ['generated build-apk.yml', genBuildApk]
  ]) {
    assert.ok(buildYaml.includes('contents: write'), `${label} must grant contents: write`);
    assert.ok(buildYaml.includes('workflow_dispatch:'), `${label} must enable workflow_dispatch`);
    assert.ok(!buildYaml.includes('actions/upload-artifact'), `${label} must not use actions/upload-artifact`);
    assert.ok(buildYaml.includes('TAG="v1.0.${RUN_NUMBER}"'), `${label} must use v1.0.\${RUN_NUMBER} tag`);
    assert.ok(buildYaml.includes('gh release upload "$TAG"'), `${label} must support --clobber re-run upload`);
    assert.ok(buildYaml.includes('--clobber'), `${label} must pass --clobber on existing releases`);
    assert.ok(buildYaml.includes('gh release create "$TAG"'), `${label} must create GitHub Release via gh release`);
    assert.ok(buildYaml.includes('--prerelease'), `${label} must mark autofix/* releases as --prerelease`);
    assert.ok(buildYaml.includes('--latest'), `${label} must mark main branch releases as --latest`);
    assert.ok(buildYaml.includes('apksigner'), `${label} must preserve apksigner verification`);
    assert.ok(buildYaml.includes('-wear.apk'), `${label} must support Wear OS -wear.apk naming`);
  }

  for (const [label, yaml] of [
    ['root autofix.yml', rootAutofix],
    ['generated autofix.yml', genAutofix]
  ]) {
    assert.ok(yaml.includes('actions: write'), `${label} must grant actions: write`);
    assert.ok(yaml.includes('contents: write'), `${label} must grant contents: write`);
    assert.ok(yaml.includes('pull-requests: write'), `${label} must grant pull-requests: write`);
    assert.ok(
      yaml.includes("!startsWith(github.event.workflow_run.head_commit.message, 'fix(ci): auto-fix')"),
      `${label} must include anti-loop head_commit guard`
    );
    assert.ok(yaml.includes(':app:assembleRelease'), `${label} must verify :app:assembleRelease locally`);
    assert.ok(
      yaml.includes('fix(ci): auto-fix failed build #${FAILED_RUN_ID}'),
      `${label} must use fix(ci): auto-fix failed build #... commit message`
    );
    assert.ok(
      yaml.includes('git push origin "HEAD:refs/heads/${BASE_BRANCH}"'),
      `${label} must attempt direct push to BASE_BRANCH when BUILD_PASSED == true`
    );
    assert.ok(
      yaml.includes('FIX_BRANCH="autofix/run-${FAILED_RUN_ID}"'),
      `${label} must fall back to autofix/run-<id> branch`
    );
    assert.ok(
      yaml.includes('gh workflow run build-apk.yml --repo "$REPO_FULL_NAME" --ref "$DISPATCH_REF"'),
      `${label} must dispatch official build-apk.yml after verified fix`
    );
    assert.ok(
      yaml.includes("git checkout -- '*.keystore' '*.jks' '.env' '.env.*'"),
      `${label} must protect sensitive files`
    );
    assert.ok(!yaml.includes('git add src/ scripts/ .github/'), `${label} must never stage .github/`);
    assert.ok(!yaml.includes('\\.github/workflows/)') || yaml.includes('git reset HEAD --'), `${label} must unstage workflow edits`);
  }
});

