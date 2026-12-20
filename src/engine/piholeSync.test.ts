import assert from 'node:assert/strict';
import test from 'node:test';
import { DEFAULT_CONFIG } from './defaults';
import { evaluateDomain } from './filterEngine';
import { applyImportBundle } from './listImporter';
import {
  buildPiHoleEndpoints,
  isValidPiHoleUrl,
  normalizePiHoleBaseUrl,
  parsePiHoleV5Response,
  parsePiHoleV6Responses
} from './piholeSync';

test('normalizePiHoleBaseUrl and buildPiHoleEndpoints handle LAN IPs and Pi-hole v6/v5 endpoints', () => {
  assert.equal(normalizePiHoleBaseUrl('192.168.1.10/'), 'http://192.168.1.10');
  assert.equal(normalizePiHoleBaseUrl('https://pihole.casa.lan///'), 'https://pihole.casa.lan');
  assert.equal(isValidPiHoleUrl('pi.hole'), true);
  assert.equal(isValidPiHoleUrl(''), false);

  const v6 = buildPiHoleEndpoints('192.168.1.10', 'v6');
  assert.equal(v6.authEndpoint, 'http://192.168.1.10/api/auth');
  assert.equal(v6.listsEndpoint, 'http://192.168.1.10/api/lists');
  assert.equal(v6.domainsEndpoint, 'http://192.168.1.10/api/domains');

  const v5 = buildPiHoleEndpoints('http://pi.hole/', 'v5');
  assert.equal(v5.listsEndpoint, 'http://pi.hole/admin/api.php?list=all');
});

test('parsePiHoleV6Responses extracts enabled blocklists, external allowlists, and exact/regex domains cleanly', () => {
  const listsJson = JSON.stringify({
    lists: [
      {
        address: 'https://v.firebog.net/hosts/Easyprivacy.txt',
        enabled: true,
        type: 'block',
        comment: 'Firebog EasyPrivacy',
        number: 48200
      },
      {
        address: 'https://v.firebog.net/hosts/Disabled.txt',
        enabled: false,
        type: 'block'
      },
      {
        address: 'https://example.org/allowlist.txt',
        enabled: true,
        type: 'allow',
        comment: 'Pi-hole External Allowlist',
        number: 1800
      }
    ]
  });

  const domainsJson = JSON.stringify({
    domains: [
      { domain: 'tracker.oem.test', type: 'deny', kind: 'exact', enabled: true },
      { domain: 'safe.bank.it', type: 'allow', kind: 'exact', enabled: true },
      { domain: 'ignored.disabled.test', type: 'deny', kind: 'exact', enabled: false }
    ]
  });

  const bundle = parsePiHoleV6Responses(listsJson, domainsJson);
  assert.equal(bundle.warnings.length, 0);
  assert.equal(bundle.sources.length, 2);
  assert.equal(bundle.sources[0].label, 'Firebog EasyPrivacy');
  assert.equal(bundle.sources[0].listType, 'block');
  assert.equal(bundle.sources[0].estimatedEntries, 48200);
  assert.equal(bundle.sources[1].label, 'Pi-hole External Allowlist');
  assert.equal(bundle.sources[1].listType, 'allow');
  assert.equal(bundle.sources[1].estimatedEntries, 1800);
  assert.deepEqual(bundle.blocked, ['tracker.oem.test']);
  assert.deepEqual(bundle.allowed, ['safe.bank.it']);

  const merged = applyImportBundle(DEFAULT_CONFIG, bundle, 'merge', '2026-12-07');
  assert.equal(merged.sources.length, DEFAULT_CONFIG.sources.length + 2);
  assert.ok(merged.blacklist.some((r) => r.host === 'tracker.oem.test'));
  assert.ok(merged.whitelist.some((r) => r.host === 'safe.bank.it'));

  // External allowlist source overrides custom blacklist / block sources
  const withSampleAllow = {
    ...merged,
    sources: merged.sources.map((s) =>
      s.url === 'https://example.org/allowlist.txt'
        ? { ...s, sampleDomains: ['tracker.oem.test'] }
        : s
    )
  };
  const evalRes = evaluateDomain('tracker.oem.test', withSampleAllow);
  assert.equal(evalRes.verdict, 'allowed');
});

test('parsePiHoleV5Response handles legacy API adlists and domainlist types', () => {
  const v5Json = JSON.stringify({
    adlists: [{ address: 'https://v.firebog.net/hosts/AdguardDNS.txt', enabled: 1 }],
    data: [
      { type: 0, domain: 'ok.home.lan', enabled: 1 },
      { type: 1, domain: 'ads.legacy.test', enabled: 1 },
      { type: 1, domain: 'disabled.legacy.test', enabled: 0 }
    ]
  });

  const bundle = parsePiHoleV5Response(v5Json);
  assert.equal(bundle.warnings.length, 0);
  assert.equal(bundle.sources.length, 1);
  assert.deepEqual(bundle.allowed, ['ok.home.lan']);
  assert.deepEqual(bundle.blocked, ['ads.legacy.test']);
});

test('parsePiHoleV6Responses and parsePiHoleV5Response extract wildcard/regex whitelists and respect integer enabled flags', () => {
  const v6Domains = JSON.stringify({
    domains: [
      { domain: '(\\.|^)livejasmin\\.com$', type: 'allow', kind: 'regex', enabled: true },
      { domain: '^(.+\\.)?cdn-media\\.example$', type: 'allow', kind: 'regex', enabled: 1 },
      { domain: '.*video-stream\\.example$', type: 'allow', kind: 'regex', enabled: '1' },
      { domain: 'disabled.example', type: 'allow', kind: 'exact', enabled: 0 }
    ]
  });
  const v6Bundle = parsePiHoleV6Responses('{}', v6Domains);
  assert.deepEqual(v6Bundle.allowed, ['livejasmin.com', 'cdn-media.example', 'video-stream.example']);

  const v5Regex = JSON.stringify({
    data: [
      { type: 2, domain: '(\\.|^)livejasmin\\.com$', enabled: 1 },
      { type: 2, domain: 'disabled-v5.example', enabled: 0 }
    ]
  });
  const v5Bundle = parsePiHoleV5Response(v5Regex);
  assert.deepEqual(v5Bundle.allowed, ['livejasmin.com']);
});

