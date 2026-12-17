import assert from 'node:assert/strict';
import test from 'node:test';
import {
  createSimulatedPhishingThreat,
  damerauLevenshtein,
  defangDomain,
  extractDomainFromRawInput,
  foldConfusables,
  getAntiPhishingProtectedFeedDomainsCount,
  inspectPhishingInput
} from './antiPhishingEngine';
import { DEFAULT_CONFIG } from './defaults';
import { evaluateDomain } from './filterEngine';

test('extractDomainFromRawInput extracts domains from full SMS texts, URLs, and raw domains', () => {
  assert.equal(
    extractDomainFromRawInput(
      'PosteInfo: il tuo pacco è in giacenza. Sblocca subito su https://poste-consegna-pacco.xyz/ritiro?id=99'
    ),
    'poste-consegna-pacco.xyz'
  );
  assert.equal(extractDomainFromRawInput('  WWW.POSTE.IT/home  '), 'poste.it');
  assert.equal(extractDomainFromRawInput('https://my.intesasanpaolo.com:443/login'), 'my.intesasanpaolo.com');
  assert.equal(extractDomainFromRawInput('nessun dominio qui'), '');
  assert.equal(defangDomain('poste-consegna-pacco.xyz'), 'poste-consegna-pacco[.]xyz');
});

test('foldConfusables and damerauLevenshtein detect digit/Cyrillic lookalikes and adjacent transpositions', () => {
  assert.equal(foldConfusables('p0ste'), 'poste');
  assert.equal(foldConfusables('rnicrosoft'), 'microsoft');
  assert.equal(foldConfusables('p\u043Este'), 'poste');
  assert.equal(damerauLevenshtein('psote', 'poste'), 1);
  assert.equal(damerauLevenshtein('intesa', 'intesa'), 0);
  assert.equal(damerauLevenshtein('revolut', 'revlout'), 1);
});

test('inspectPhishingInput marks official Italian bank, courier, and PA domains as safe with 0 risk', () => {
  const officialDomains = [
    'https://www.poste.it/cerca/index.html',
    'my.intesasanpaolo.com',
    'www.unicredit.it',
    'www.brt.it',
    'www.inps.it',
    'www.pagopa.it',
    'www.amazon.it'
  ];

  for (const input of officialDomains) {
    const res = inspectPhishingInput(input, DEFAULT_CONFIG.antiPhishing);
    assert.equal(res.verdict, 'safe', `${input} should be safe`);
    assert.equal(res.riskScore, 0, `${input} should have riskScore 0`);
  }
});

test('inspectPhishingInput blocks SMS NRD phishing, typosquatting, and Punycode/Cyrillic homographs', () => {
  const smsPoste = inspectPhishingInput(
    'PosteInfo: pacco fermo in giacenza su https://poste-consegna-pacco.xyz/track',
    DEFAULT_CONFIG.antiPhishing
  );
  assert.equal(smsPoste.verdict, 'blocked');
  assert.equal(smsPoste.category, 'nrd');
  assert.ok(smsPoste.impersonatedBrand?.toLowerCase().includes('poste'));
  assert.ok(smsPoste.riskScore >= 80);

  const typoRevolut = inspectPhishingInput('revo1ut-sicurezza.com', DEFAULT_CONFIG.antiPhishing);
  assert.equal(typoRevolut.verdict, 'blocked');
  assert.ok(typoRevolut.impersonatedBrand?.toLowerCase().includes('revolut'));

  const typoPoste = inspectPhishingInput('psote-verifica.top', DEFAULT_CONFIG.antiPhishing);
  assert.equal(typoPoste.verdict, 'blocked');
  assert.ok(typoPoste.impersonatedBrand?.toLowerCase().includes('poste'));

  const punycode = inspectPhishingInput('xn--pste-4qa.it', DEFAULT_CONFIG.antiPhishing);
  assert.equal(punycode.verdict, 'blocked');
  assert.equal(punycode.category, 'homograph');

  const cyrillic = inspectPhishingInput('p\u043Este-verifica.com', DEFAULT_CONFIG.antiPhishing);
  assert.equal(cyrillic.verdict, 'blocked');
  assert.equal(cyrillic.category, 'homograph');
});

test('inspectPhishingInput respects shortener warnings, custom brands, trusted exceptions, and master switch', () => {
  const shortener = inspectPhishingInput('https://bit.ly/3xFakeLink', DEFAULT_CONFIG.antiPhishing);
  assert.equal(shortener.verdict, 'warning');
  assert.equal(shortener.category, 'shortener');

  // Custom protected brand
  const customCfg = {
    ...DEFAULT_CONFIG.antiPhishing,
    customProtectedBrands: ['bancasella.it']
  };
  assert.equal(inspectPhishingInput('www.bancasella.it', customCfg).verdict, 'safe');
  const fakeCustom = inspectPhishingInput('bancasella-verifica.xyz', customCfg);
  assert.equal(fakeCustom.verdict, 'blocked');
  assert.ok(fakeCustom.impersonatedBrand?.toLowerCase().includes('bancasella'));

  // User trusted exception bypasses block cleanly
  const trustedCfg = {
    ...DEFAULT_CONFIG.antiPhishing,
    trustedDomains: ['poste-consegna-pacco.xyz']
  };
  const bypassed = inspectPhishingInput('poste-consegna-pacco.xyz', trustedCfg);
  assert.equal(bypassed.verdict, 'safe');
  assert.equal(bypassed.riskScore, 0);

  // Disabled master switch returns safe
  const disabledRes = inspectPhishingInput('poste-consegna-pacco.xyz', {
    ...DEFAULT_CONFIG.antiPhishing,
    enabled: false
  });
  assert.equal(disabledRes.verdict, 'safe');
});

test('filterEngine.evaluateDomain integrates Anti-Phishing shield while preserving Whitelist precedence', () => {
  const blocked = evaluateDomain('poste-consegna-pacco.xyz', DEFAULT_CONFIG);
  assert.equal(blocked.verdict, 'blocked');
  assert.ok(blocked.matchedSource?.toLowerCase().includes('anti-phishing'));

  const whitelistedConfig = {
    ...DEFAULT_CONFIG,
    whitelist: [
      ...DEFAULT_CONFIG.whitelist,
      {
        id: 'wl-phish-override',
        host: 'poste-consegna-pacco.xyz',
        type: 'whitelist' as const,
        addedAt: 'Oggi'
      }
    ]
  };
  const allowed = evaluateDomain('poste-consegna-pacco.xyz', whitelistedConfig);
  assert.equal(allowed.verdict, 'allowed');

  const disabledShield = evaluateDomain('poste-consegna-pacco.xyz', {
    ...DEFAULT_CONFIG,
    antiPhishing: {
      ...DEFAULT_CONFIG.antiPhishing,
      enabled: false
    }
  });
  assert.equal(disabledShield.verdict, 'allowed');
});

test('createSimulatedPhishingThreat and feed count helpers return valid non-empty data', () => {
  const count = getAntiPhishingProtectedFeedDomainsCount(DEFAULT_CONFIG.antiPhishing);
  assert.ok(count > 100_000, `Expected >100k threat feed domains, got ${count}`);

  const event = createSimulatedPhishingThreat(0);
  assert.ok(event.domain.includes('.'));
  assert.ok(defangDomain(event.domain).includes('[.]'));
  assert.ok(event.riskScore >= 75);
});

test('inspectPhishingInput produces zero false positives on official CDNs, benign subdomains, and legitimate .shop/.live/.online logins', () => {
  const benignDomains = [
    'groups.google.com',
    'verify-assets.s3.amazonaws.com',
    'd12345.cloudfront.net',
    'www.amazon.com',
    'cdn.paypalobjects.com',
    'cdn-apple.com',
    'login.mybrand.shop',
    'account.stream.live',
    'support.company.online',
    'posts.reddit.com',
    'next.cloudflare.com',
    'apply.jobs.online',
    'peer.webrtc.live'
  ];

  for (const host of benignDomains) {
    const res = inspectPhishingInput(host, DEFAULT_CONFIG.antiPhishing);
    assert.equal(res.verdict, 'safe', `Expected ${host} to stay safe, got ${res.verdict} (${res.reason})`);
  }
});

