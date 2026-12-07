import assert from 'node:assert/strict';
import test from 'node:test';
import { DEFAULT_CONFIG } from './defaults';
import {
  applyImportBundle,
  parseImportPayload,
  previewImportDiff,
  SAMPLE_ADAWAY_JSON,
  SAMPLE_PIHOLE_TEXT
} from './listImporter';

test('parseImportPayload parses official AdAway v5/v6 JSON backups completely', () => {
  const parsed = parseImportPayload(SAMPLE_ADAWAY_JSON);
  assert.equal(parsed.format, 'adaway-json');
  assert.equal(parsed.sources.length, 2);
  assert.ok(parsed.blocked.includes('ads.tiktok.com'));
  assert.ok(parsed.allowed.includes('ota.oneplus.com'));
  assert.deepEqual(parsed.redirections, [{ host: 'router.casa.lan', ip: '192.168.1.1' }]);
  assert.equal(parsed.warnings.length, 0);
});

test('parseImportPayload parses Pi-hole adlists, AdBlock rules, hosts, and custom.list redirects', () => {
  const parsed = parseImportPayload(SAMPLE_PIHOLE_TEXT);
  assert.equal(parsed.format, 'pihole-adlists');
  assert.equal(parsed.sources.length, 2);
  assert.ok(parsed.blocked.includes('telemetry.sdk.qiyi.com'));
  assert.ok(parsed.blocked.includes('ads.snapchat.com'));
  assert.ok(parsed.blocked.includes('metrics.data.hicloud.com'));
  assert.deepEqual(parsed.redirections, [{ host: 'pihole.home.arpa', ip: '192.168.1.10' }]);
});

test('parseImportPayload parses Pi-hole Teleporter JSON domainlist types', () => {
  const teleporterJson = JSON.stringify({
    adlists: [{ address: 'https://v.firebog.net/hosts/Easyprivacy.txt', enabled: true }],
    domainlist: [
      { type: 0, domain: 'safe.bank.it', enabled: 1 },
      { type: 1, domain: 'tracker.bad.com', enabled: 1 },
      { type: 1, domain: 'disabled.bad.com', enabled: 0 }
    ]
  });

  const parsed = parseImportPayload(teleporterJson);
  assert.equal(parsed.format, 'pihole-teleporter');
  assert.equal(parsed.sources.length, 1);
  assert.deepEqual(parsed.allowed, ['safe.bank.it']);
  assert.deepEqual(parsed.blocked, ['tracker.bad.com']);
});

test('previewImportDiff and applyImportBundle deduplicate in merge mode and overwrite in replace mode', () => {
  const bundle = parseImportPayload(SAMPLE_ADAWAY_JSON);
  const mergeDiff = previewImportDiff(DEFAULT_CONFIG, bundle, 'merge');
  assert.equal(mergeDiff.newSources, 1, 'HaGeZi Multi PRO is already in DEFAULT_CONFIG, Firebog is new');
  assert.ok(mergeDiff.duplicatesSkipped >= 2, 'Existing source and ota.oneplus.com are deduplicated');

  const merged = applyImportBundle(DEFAULT_CONFIG, bundle, 'merge', '2026-12-07');
  assert.equal(merged.sources.length, DEFAULT_CONFIG.sources.length + 1);
  assert.ok(merged.redirections.some((r) => r.host === 'router.casa.lan' && r.ip === '192.168.1.1'));

  const replaced = applyImportBundle(DEFAULT_CONFIG, bundle, 'replace', '2026-12-07');
  assert.equal(replaced.sources.length, 2);
  assert.equal(replaced.redirections.length, 1);
});
