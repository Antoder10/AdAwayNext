import assert from 'node:assert/strict';
import test from 'node:test';
import { auditAndroidProject } from './androidProjectAudit';
import { generateAndroidProject } from './androidProjectGenerator';
import { DEFAULT_CONFIG } from './defaults';
import { buildZipArchive, crc32 } from './zipBuilder';

test('generateAndroidProject passes 10/10 Million-Dollar API 36 / ColorOS 16 / GitHub CI audit checks', () => {
  const files = generateAndroidProject({
    ...DEFAULT_CONFIG,
    engineMode: 'proxy',
    upstreamDns: 'quad9',
    dnsBlockResponse: 'nxdomain',
    colorOs: {
      ...DEFAULT_CONFIG.colorOs,
      proxyPort: 9090
    }
  });

  assert.ok(files.length >= 32, `Expected full production project (>=32 files), got ${files.length}`);

  const audit = auditAndroidProject(files);
  assert.equal(audit.length, 11);
  for (const check of audit) {
    assert.equal(check.passed, true, `Audit check failed: ${check.id} (${check.label})`);
  }

  const appGradle = files.find((f) => f.path === 'app/build.gradle.kts');
  assert.ok(appGradle?.content.includes('compileSdk = 36'));
  assert.ok(appGradle?.content.includes('applicationId = "com.nextshield.adblock"'));
  assert.ok(appGradle?.content.includes('namespace = "com.nextshield.adblock"'));
  assert.ok(!appGradle?.content.includes('org.adaway'));
  assert.ok(appGradle?.content.includes('LOCAL_PROXY_PORT", "9090"'));
  assert.ok(appGradle?.content.includes('RETURN_NXDOMAIN", "true"'));
  assert.ok(appGradle?.content.includes('enableV2Signing = true'));
  assert.ok(appGradle?.content.includes('providers.gradleProperty("appVersionCode")'));

  const ciWorkflow = files.find((f) => f.path === '.github/workflows/build-apk.yml');
  assert.ok(ciWorkflow?.content.includes('softprops/action-gh-release@v2'));
  assert.ok(ciWorkflow?.content.includes('apksigner'));

  const manifest = files.find((f) => f.path === 'app/src/main/AndroidManifest.xml');
  assert.ok(manifest?.content.includes('FOREGROUND_SERVICE_SPECIAL_USE'));
  assert.ok(manifest?.content.includes('PROPERTY_SPECIAL_USE_FGS_SUBTYPE'));
});

test('generateAndroidProject produces valid Kotlin syntax even when custom lists are empty', () => {
  const files = generateAndroidProject({
    ...DEFAULT_CONFIG,
    blacklist: [],
    whitelist: [],
    redirections: [],
    apps: []
  });

  const rulesKt = files.find(
    (f) => f.path === 'app/src/main/java/com/nextshield/adblock/hosts/HostsRuleEngine.kt'
  );
  assert.ok(rulesKt, 'HostsRuleEngine.kt must exist');
  assert.ok(rulesKt.content.includes('val redirects: Map<String, String> = emptyMap<String, String>()'));
  assert.ok(rulesKt.content.includes('val allowed: Set<String> = emptyList<String>().toSet()'));

  const audit = auditAndroidProject(files);
  for (const check of audit) {
    assert.equal(check.passed, true, `Empty-lists audit check failed: ${check.id}`);
  }
});

test('crc32 and buildZipArchive produce valid PKZIP signatures and file entries', () => {
  assert.equal(crc32(new TextEncoder().encode('123456789')), 0xcbf43926);

  const zip = buildZipArchive([
    { path: 'AdAwayNext/README.md', content: '# AdAway Next' },
    { path: 'AdAwayNext/settings.gradle.kts', content: 'rootProject.name = "AdAwayNext"' }
  ]);

  assert.equal(zip[0], 0x50);
  assert.equal(zip[1], 0x4b);
  assert.equal(zip[2], 0x03);
  assert.equal(zip[3], 0x04);

  const decoded = new TextDecoder().decode(zip);
  assert.ok(decoded.includes('AdAwayNext/README.md'));
  assert.ok(decoded.includes('AdAwayNext/settings.gradle.kts'));
});
