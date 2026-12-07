import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_CONFIG } from './defaults';
import {
  evaluateDomain,
  generatePacScript,
  getActiveRuleCount,
  isValidDomainPattern,
  isValidIpv4,
  matchesHostPattern,
  normalizeDomain,
  parseHostsText
} from './filterEngine';

test('normalizeDomain strips protocol, paths, port, and trailing dots', () => {
  assert.equal(normalizeDomain('HTTPS://Ads.DoubleClick.Net:443/page?a=1'), 'ads.doubleclick.net');
  assert.equal(normalizeDomain('  oneplus.com. '), 'oneplus.com');
});

test('matchesHostPattern handles exact, wildcard, and subdomain inheritance', () => {
  assert.equal(matchesHostPattern('ads.doubleclick.net', '*.doubleclick.net'), true);
  assert.equal(matchesHostPattern('doubleclick.net', '*.doubleclick.net'), true);
  assert.equal(matchesHostPattern('sub.app-measurement.com', 'app-measurement.com'), true);
  assert.equal(matchesHostPattern('notdoubleclick.net', '*.doubleclick.net'), false);
});

test('evaluateDomain enforces AdAway precedence: bypass > whitelist > redirect > blacklist > hosts', () => {
  // Blocked by default ColorOS telemetry source
  const colorOsBlocked = evaluateDomain('adx.ads.oppomobile.com', DEFAULT_CONFIG);
  assert.equal(colorOsBlocked.verdict, 'blocked');
  assert.equal(colorOsBlocked.resolvedIp, '0.0.0.0');

  // Whitelist overrides hosts/blacklist
  const configWithWhitelist = {
    ...DEFAULT_CONFIG,
    whitelist: [
      ...DEFAULT_CONFIG.whitelist,
      { id: 'wl-test', host: 'ads.doubleclick.net', addedAt: '2026-12-06' }
    ]
  };
  const overridden = evaluateDomain('ads.doubleclick.net', configWithWhitelist);
  assert.equal(overridden.verdict, 'allowed');
  assert.equal(overridden.matchedSource, 'Lista Consentiti');

  // Redirection returns configured local IP
  const redirected = evaluateDomain('local.nas.home', DEFAULT_CONFIG);
  assert.equal(redirected.verdict, 'redirected');
  assert.equal(redirected.resolvedIp, '192.168.1.50');

  // Bypassed package skips blocking
  const bypassed = evaluateDomain(
    'adx.ads.oppomobile.com',
    DEFAULT_CONFIG,
    'com.intesa.mobile'
  );
  assert.equal(bypassed.verdict, 'bypassed');

  // Paused protection allows everything
  const paused = evaluateDomain('adx.ads.oppomobile.com', {
    ...DEFAULT_CONFIG,
    protectionEnabled: false
  });
  assert.equal(paused.verdict, 'allowed');
});

test('parseHostsText extracts valid unique hosts and ignores comments and localhost', () => {
  const sample = `
    # AdAway sample hosts
    127.0.0.1 localhost
    0.0.0.0 ads.example.com # inline comment
    0.0.0.0 tracker.oppomobile.com
    0.0.0.0 ads.example.com
    invalid_host_no_tld
  `;
  assert.deepEqual(parseHostsText(sample), ['ads.example.com', 'tracker.oppomobile.com']);
});

test('validation helpers and active rule count behave deterministically', () => {
  assert.equal(isValidDomainPattern('*.ads.example.com'), true);
  assert.equal(isValidDomainPattern('not a domain'), false);
  assert.equal(isValidIpv4('192.168.1.50'), true);
  assert.equal(isValidIpv4('999.1.1.1'), false);
  assert.ok(getActiveRuleCount(DEFAULT_CONFIG) > 300000);
});

test('generatePacScript injects configured proxy port and whitelist entries', () => {
  const pac = generatePacScript({
    ...DEFAULT_CONFIG,
    colorOs: { ...DEFAULT_CONFIG.colorOs, proxyPort: 9090 }
  });
  assert.match(pac, /PROXY 127\.0\.0\.1:9090; DIRECT/);
  assert.match(pac, /ota\.oneplus\.com/);
});
