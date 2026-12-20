import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { generateAndroidProject } from './androidProjectGenerator';
import { DEFAULT_CONFIG } from './defaults';
import { compareSemver, parseSemverTag, resolveReleaseVersion, semverToVersionCode } from './versioning';

test('resolveReleaseVersion advances cleanly above both legacy v7.2.x and v1.0.x releases', () => {
  const res = resolveReleaseVersion({
    runNumber: 35,
    existingTags: ['v7.1.0', 'v7.2.0', 'v7.2.12', 'v1.0.33', 'v1.0.34']
  });

  assert.equal(res.versionName, '7.3.35');
  assert.equal(res.releaseTag, 'v7.3.35');
  assert.equal(res.apkTitle, 'NextShield-v7.3.35.apk');
  assert.equal(res.versionCode, 730035);
  assert.ok(res.versionCode > 72034, 'Must strictly exceed previous 72000 + run_number versionCode');
});

test('resolveReleaseVersion bumps patch and versionCode on workflow re-runs (same runNumber)', () => {
  const first = resolveReleaseVersion({
    runNumber: 36,
    runAttempt: 1,
    existingTags: ['v7.3.35']
  });
  assert.equal(first.versionName, '7.3.36');
  assert.equal(first.versionCode, 730036);

  const rerun = resolveReleaseVersion({
    runNumber: 36,
    runAttempt: 2,
    existingTags: ['v7.3.35', 'v7.3.36']
  });
  assert.equal(rerun.versionName, '7.3.37');
  assert.equal(rerun.releaseTag, 'v7.3.37');
  assert.equal(rerun.apkTitle, 'NextShield-v7.3.37.apk');
  assert.equal(rerun.versionCode, 730037);
  assert.ok(rerun.versionCode > first.versionCode);
});

test('resolveReleaseVersion honors manual input version_name and git tag refs with synchronized tag and filename', () => {
  const manual = resolveReleaseVersion({
    inputVersionName: 'V7.4.0',
    runNumber: 40,
    existingTags: ['v7.3.39']
  });
  assert.equal(manual.versionName, '7.4.0');
  assert.equal(manual.releaseTag, 'v7.4.0');
  assert.equal(manual.apkTitle, 'NextShield-v7.4.0.apk');
  assert.equal(manual.versionCode, 740000);

  const nextAuto = resolveReleaseVersion({
    runNumber: 41,
    existingTags: ['v7.3.39', 'v7.4.0']
  });
  assert.equal(nextAuto.versionName, '7.4.41');
  assert.equal(nextAuto.releaseTag, 'v7.4.41');
  assert.equal(nextAuto.versionCode, 740041);

  const tagPush = resolveReleaseVersion({
    runNumber: 42,
    githubRef: 'refs/tags/v7.5.0',
    existingTags: ['v7.4.41', 'v7.5.0']
  });
  assert.equal(tagPush.versionName, '7.5.0');
  assert.equal(tagPush.releaseTag, 'v7.5.0');
  assert.equal(tagPush.apkTitle, 'NextShield-v7.5.0.apk');
  assert.equal(tagPush.versionCode, 750000);
});

test('resolveReleaseVersion rejects unsafe version_name input and ignores date-based tags', () => {
  assert.throws(() =>
    resolveReleaseVersion({
      inputVersionName: '7.4.0; rm -rf /',
      runNumber: 42
    })
  );

  assert.equal(parseSemverTag('v2026.12.20'), null);
  const parsed = parseSemverTag('v7.3.42');
  assert.deepEqual(parsed, { major: 7, minor: 3, patch: 42 });
  assert.equal(semverToVersionCode(parsed!), 730042);
  assert.ok(compareSemver({ major: 7, minor: 3, patch: 35 }, { major: 7, minor: 2, patch: 99 }) > 0);
});

test('inline Node version resolver in both root and exported build-apk.yml executes cleanly and writes aligned GITHUB_ENV values', () => {
  const rootYaml = fs.readFileSync(path.resolve('.github/workflows/build-apk.yml'), 'utf8');
  const genYaml =
    generateAndroidProject(DEFAULT_CONFIG).find((f) => f.path === '.github/workflows/build-apk.yml')?.content ?? '';

  for (const [label, yaml] of [
    ['root build-apk.yml', rootYaml],
    ['exported build-apk.yml', genYaml]
  ]) {
    const match = yaml.match(/node -e '\n([\s\S]*?)\n\s*'/);
    assert.ok(match, `${label} must contain inline node -e version script`);
    const script = match[1];

    const envFile = path.join(os.tmpdir(), `nextshield-gh-env-${Date.now()}-${Math.random().toString(16).slice(2)}`);
    try {
      fs.writeFileSync(envFile, '', 'utf8');
      execFileSync(process.execPath, ['-e', script], {
        env: {
          ...process.env,
          INPUT_VERSION_NAME: '',
          RUN_NUMBER: '38',
          RUN_ATTEMPT: '2',
          REF_NAME: 'main',
          GITHUB_REF_FULL: 'refs/heads/main',
          RUNNER_TEMP: '/tmp',
          GITHUB_ENV: envFile,
          ALL_TAGS: 'v7.2.0\nv1.0.34\nv7.3.38\n'
        },
        encoding: 'utf8'
      });

      const written = fs.readFileSync(envFile, 'utf8');
      assert.ok(written.includes('APP_VERSION_NAME=7.3.39\n'), `${label} must bump above existing v7.3.38 -> 7.3.39`);
      assert.ok(written.includes('APP_VERSION_CODE=730039\n'), `${label} must emit monotonic versionCode 730039`);
      assert.ok(written.includes('RELEASE_TAG=v7.3.39\n'), `${label} must emit synchronized RELEASE_TAG=v7.3.39`);
      assert.ok(written.includes('APK_TITLE=NextShield-v7.3.39.apk\n'), `${label} must emit aligned APK_TITLE`);
    } finally {
      fs.rmSync(envFile, { force: true });
    }
  }
});
