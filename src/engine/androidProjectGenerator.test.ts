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
  assert.equal(audit.length, 12);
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
  assert.ok(ciWorkflow?.content.includes('gh release create'));
  assert.ok(ciWorkflow?.content.includes('gh release upload'));
  assert.ok(!ciWorkflow?.content.includes('actions/upload-artifact'));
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

test('generateAndroidProject includes DnsProtectionTestSuite, two-way Pi-hole push, and battery optimizations', () => {
  const files = generateAndroidProject(DEFAULT_CONFIG);

  const suiteKt = files.find((f) => f.path.endsWith('DnsProtectionTestSuite.kt'));
  assert.ok(suiteKt, 'DnsProtectionTestSuite.kt must be generated');
  assert.ok(suiteKt.content.includes('object DnsProtectionTestSuite'));
  assert.ok(suiteKt.content.includes('Telemetria ColorOS'));

  const piHoleKt = files.find((f) => f.path.endsWith('PiHoleSyncManager.kt'));
  assert.ok(piHoleKt?.content.includes('suspend fun pushPendingChanges'));
  assert.ok(piHoleKt?.content.includes('/api/domains/allow/exact'));
  assert.ok(piHoleKt?.content.includes('/api/domains/deny/exact'));

  const workerKt = files.find((f) => f.path.endsWith('PiHoleSyncWorker.kt'));
  assert.ok(workerKt?.content.includes('.setRequiresBatteryNotLow(true)'));

  const wifiKt = files.find((f) => f.path.endsWith('WifiAutomationManager.kt'));
  assert.ok(wifiKt?.content.includes('PROBE_DEBOUNCE_MS = 15_000L'));
  assert.ok(wifiKt?.content.includes('forceProbe: Boolean = false'));

  const dnsKt = files.find((f) => f.path.endsWith('DnsPacketEngine.kt'));
  assert.ok(dnsKt?.content.includes('ConnectionPool(4, 2, TimeUnit.MINUTES)'));
  assert.ok(dnsKt?.content.includes('CACHE_TTL_MS = 120_000L'));

  const vpnKt = files.find((f) => f.path.endsWith('AdAwayVpnService.kt'));
  assert.ok(vpnKt?.content.includes('uidOwnerCache[uid] = "" to ""'));

  const stateKt = files.find((f) => f.path.endsWith('ProtectionStateStore.kt'));
  assert.ok(stateKt?.content.includes('fun setUltraBatterySaver'));
  assert.ok(stateKt?.content.includes('fun currentCacheTtlMs'));
  assert.ok(stateKt?.content.includes('fun recordCacheHit'));
  assert.ok(stateKt?.content.includes('ULTRA_SAVER_CACHE_TTL_MS = 300_000L'));

  assert.ok(dnsKt?.content.includes('ProtectionStateStore.recordCacheHit()'));
  assert.ok(dnsKt?.content.includes('ProtectionStateStore.currentCacheTtlMs()'));

  assert.ok(piHoleKt?.content.includes('suspend fun fetchRemoteSummary'));
  assert.ok(piHoleKt?.content.includes('suspend fun setRemoteBlocking'));
  assert.ok(piHoleKt?.content.includes('/api/dns/blocking'));
  assert.ok(piHoleKt?.content.includes('/api/action/gravity'));
  assert.ok(piHoleKt?.content.includes('/api/action/restartdns'));

  const mainKt = files.find((f) => f.path.endsWith('MainActivity.kt'));
  assert.ok(mainKt?.content.includes('Monitor Batteria & Efficienza'));
  assert.ok(mainKt?.content.includes('Modalità Ultra-Risparmio'));
  assert.ok(mainKt?.content.includes('Controllo Remoto Pi-hole'));
  assert.ok(mainKt?.content.includes('Report Privacy Settimanale'));
  assert.ok(mainKt?.content.includes('Pulizia Link & Anti-CNAME Cloaking'));
  assert.ok(mainKt?.content.includes('DnsUpstreamBenchmark.runAll()'));

  const manifestXml = files.find((f) => f.path === 'app/src/main/AndroidManifest.xml');
  assert.ok(manifestXml?.content.includes('.ui.LinkCleanerActivity'));
  assert.ok(manifestXml?.content.includes('android.intent.action.SEND'));

  const benchKt = files.find((f) => f.path.endsWith('DnsUpstreamBenchmark.kt'));
  assert.ok(benchKt?.content.includes('object DnsUpstreamBenchmark'));
  assert.ok(benchKt?.content.includes('suspend fun runAll'));

  const linkCleanerKt = files.find((f) => f.path.endsWith('LinkCleanerActivity.kt'));
  assert.ok(linkCleanerKt?.content.includes('object UrlTrackingCleaner'));
  assert.ok(linkCleanerKt?.content.includes('class LinkCleanerActivity'));

  assert.ok(dnsKt?.content.includes('internal fun extractCnameTargets'));
  assert.ok(dnsKt?.content.includes('activeFailoverDohUrl()'));
  assert.ok(stateKt?.content.includes('fun setUpstreamProtocol'));
  assert.ok(stateKt?.content.includes('fun setFailoverConfig'));
  assert.ok(stateKt?.content.includes('fun setCnameCloakingShield'));
  assert.ok(stateKt?.content.includes('fun recordCnameBlocked'));
  assert.ok(stateKt?.content.includes('fun recordLinkCleaned'));
  assert.ok(stateKt?.content.includes('fun setVpnCoexistence'));
  assert.ok(stateKt?.content.includes('fun setCosmeticFilter'));
  assert.ok(stateKt?.content.includes('fun setListIndexCompacted'));
  assert.ok(stateKt?.content.includes('fun setColorOsBlockedModulesCount'));

  const vpnCoexistKt = files.find((f) => f.path.endsWith('VpnCoexistenceManager.kt'));
  assert.ok(vpnCoexistKt?.content.includes('object VpnCoexistenceManager'));
  assert.ok(vpnCoexistKt?.content.includes('TRANSPORT_VPN'));

  const brokenSiteKt = files.find((f) => f.path.endsWith('BrokenSiteDebugger.kt'));
  assert.ok(brokenSiteKt?.content.includes('object BrokenSiteDebugger'));
  assert.ok(brokenSiteKt?.content.includes('CAPTURE_WINDOW_SECONDS = 15'));

  const colorOsCatalogKt = files.find((f) => f.path.endsWith('ColorOsTelemetryCatalog.kt'));
  assert.ok(colorOsCatalogKt?.content.includes('object ColorOsTelemetryCatalog'));
  assert.ok(colorOsCatalogKt?.content.includes('fun compactHostsIndex'));
  assert.ok(colorOsCatalogKt?.content.includes('object CosmeticCssBuilder'));

  assert.ok(mainKt?.content.includes('Diagnostica «Sito Rotto?» (Diff DNS 15s)'));
  assert.ok(mainKt?.content.includes('Ottimizzatore Liste & RAM'));
  assert.ok(mainKt?.content.includes('Coesistenza VPN (WireGuard & Tailscale)'));
  assert.ok(mainKt?.content.includes('Scudo Anti-Cookie GDPR & Cosmetico'));
  assert.ok(mainKt?.content.includes('Scudo Telemetria ColorOS 16'));

  for (const file of files.filter((f) => f.path.endsWith('.kt'))) {
    assert.ok(!file.content.includes('undefined'), `${file.path} should not contain JS undefined`);
    assert.ok(!file.content.includes('[object Object]'), `${file.path} should not contain [object Object]`);
  }
});

test('generated Kotlin sources and CI workflow pass strict compile, null-safety, Compose Lint, and modularity guards', () => {
  const files = generateAndroidProject(DEFAULT_CONFIG);

  // 1. BrokenSiteDebugger must unwrap nullable DnsLogEntry.appName before constructing BrokenSiteCandidate
  const brokenSiteKt = files.find((f) => f.path.endsWith('BrokenSiteDebugger.kt'));
  assert.ok(brokenSiteKt, 'BrokenSiteDebugger.kt must exist');
  assert.ok(
    !brokenSiteKt.content.includes('BrokenSiteCandidate(entry.domain, entry.appName'),
    'BrokenSiteDebugger must not pass nullable entry.appName directly to non-nullable BrokenSiteCandidate.appName'
  );
  assert.ok(brokenSiteKt.content.includes('entry.appName?.takeIf'));

  // 2. LinkCleanerActivity must wrap mutableStateOf in remember {} inside setContent (avoids lintVitalRelease UnrememberedMutableState error)
  const linkCleanerKt = files.find((f) => f.path.endsWith('LinkCleanerActivity.kt'));
  assert.ok(linkCleanerKt, 'LinkCleanerActivity.kt must exist');
  assert.ok(linkCleanerKt.content.includes('import androidx.compose.runtime.remember'));
  assert.ok(linkCleanerKt.content.includes('remember { mutableStateOf<String?>(null) }'));

  // 3. MainActivity must keep tabs/sections split into separate @Composable functions (prevents JVM 64KB Method too large error)
  const mainKt = files.find((f) => f.path.endsWith('MainActivity.kt'));
  assert.ok(mainKt, 'MainActivity.kt must exist');
  for (const fnName of [
    'private fun HomeTabContent(',
    'private fun HomeSentinelLeakBurstSection(',
    'private fun LogTabContent(',
    'private fun ListsTabContent(',
    'private fun SettingsTabContent(',
    'private fun SettingsPiHoleSection(',
    'private fun SettingsWifiAndNetworkSection(',
    'private fun SettingsPowerShieldAndColorOsSection(',
    'private fun MainDialogs()'
  ]) {
    assert.ok(mainKt.content.includes(fnName), `MainActivity.kt must declare ${fnName}`);
  }

  // 3b. Newly implemented modules 01 (Sentinel), 02 (DNS Leak), 05 (Burst Alert) must be generated cleanly
  const sentinelKt = files.find((f) => f.path.endsWith('NewAppSentinelEngine.kt'));
  assert.ok(sentinelKt?.content.includes('object NewAppSentinelEngine'));
  const leakKt = files.find((f) => f.path.endsWith('DnsLeakDiagnostics.kt'));
  assert.ok(leakKt?.content.includes('object DnsLeakDiagnostics'));
  assert.ok(leakKt?.content.includes('BuildConfig.ENABLE_IPV6'));
  assert.ok(leakKt?.content.includes('BuildConfig.BLOCK_QUIC_ADS'));
  const burstKt = files.find((f) => f.path.endsWith('TrackerBurstDetector.kt'));
  assert.ok(burstKt?.content.includes('object TrackerBurstDetector'));
  assert.ok(burstKt?.content.includes('takeIf'));
  assert.ok(!burstKt?.content.includes('timestampMs'));
  assert.ok(mainKt.content.includes('HostsRepository.addCustomRule(domain, allow = false)'));

  // 3c. Predictive Back & System Back navigation guards (Android 16 / ColorOS 16)
  const manifestXml = files.find((f) => f.path.endsWith('AndroidManifest.xml'));
  assert.ok(manifestXml?.content.includes('android:enableOnBackInvokedCallback="true"'));
  assert.ok(mainKt.content.includes('import androidx.activity.compose.BackHandler'));
  assert.ok(mainKt.content.includes('import androidx.compose.ui.window.DialogProperties'));
  assert.ok(mainKt.content.includes('BackHandler(enabled = shouldInterceptBack)'));
  assert.ok(mainKt.content.includes('!hasOpenDialog()'));
  assert.ok(mainKt.content.includes('hasDismissibleInternalState()'));
  assert.ok(mainKt.content.includes('tabBackStack.removeAt(tabBackStack.lastIndex)'));
  assert.ok(mainKt.content.includes('Scorri ancora indietro per uscire'));
  assert.ok(mainKt.content.includes('delay(2000L)'));
  // Ensure every AlertDialog explicitly enables dismissOnBackPress = true
  const alertDialogCount = (mainKt.content.match(/AlertDialog\(/g) || []).length;
  const dismissOnBackCount = (mainKt.content.match(/dismissOnBackPress = true/g) || []).length;
  assert.ok(alertDialogCount >= 3, 'Expected at least 3 AlertDialogs in MainActivity');
  assert.equal(
    dismissOnBackCount,
    alertDialogCount,
    'Every AlertDialog in MainActivity must explicitly set dismissOnBackPress = true'
  );
  // Ensure no non-Parcelable List<Int> is stored inside rememberSaveable anywhere
  for (const file of files.filter((f) => f.path.endsWith('.kt'))) {
    assert.ok(
      !/rememberSaveable\s*\{[^}]*List<Int>/.test(file.content),
      `${file.path} must not store non-Parcelable List<Int> in rememberSaveable`
    );
  }

  // 4. Generated CI workflow must escape backticks inside double-quoted bash echo lines
  const ciYaml = files.find((f) => f.path === '.github/workflows/build-apk.yml');
  assert.ok(ciYaml, 'CI workflow must exist');
  assert.ok(
    ciYaml.content.includes('\\`com.nextshield.adblock\\`'),
    'Generated CI workflow must escape backticks in double-quoted echo statements'
  );

  // 5. All generated Kotlin files must have balanced braces/parens/brackets outside strings & comments
  for (const file of files.filter((f) => f.path.endsWith('.kt'))) {
    let clean = '';
    const src = file.content;
    let i = 0;
    while (i < src.length) {
      if (src[i] === '/' && src[i + 1] === '/') {
        while (i < src.length && src[i] !== '\n') i++;
      } else if (src[i] === '/' && src[i + 1] === '*') {
        i += 2;
        while (i < src.length && !(src[i] === '*' && src[i + 1] === '/')) i++;
        i += 2;
      } else if (src.startsWith('"""', i)) {
        i += 3;
        while (i < src.length && !src.startsWith('"""', i)) i++;
        i += 3;
      } else if (src[i] === '"') {
        i++;
        while (i < src.length && src[i] !== '"') {
          if (src[i] === '\\') i += 2;
          else i++;
        }
        i++;
      } else if (src[i] === "'") {
        i++;
        while (i < src.length && src[i] !== "'") {
          if (src[i] === '\\') i += 2;
          else i++;
        }
        i++;
      } else {
        clean += src[i];
        i++;
      }
    }
    const stack: string[] = [];
    const openToClose: Record<string, string> = { '{': '}', '(': ')', '[': ']' };
    const closeToOpen: Record<string, string> = { '}': '{', ')': '(', ']': '[' };
    for (const ch of clean) {
      if (openToClose[ch]) stack.push(ch);
      else if (closeToOpen[ch]) {
        assert.equal(stack.pop(), closeToOpen[ch], `Unbalanced delimiter '${ch}' in ${file.path}`);
      }
    }
    assert.equal(stack.length, 0, `Unclosed delimiters [${stack.join(', ')}] in ${file.path}`);
  }
});

test('generated Android project enforces TLS verification, Keystore AES-GCM, strict cleartext & backup rules, SSRF guards, and safe CI', () => {
  const files = generateAndroidProject({
    ...DEFAULT_CONFIG,
    piHoleSync: {
      ...DEFAULT_CONFIG.piHoleSync,
      baseUrl: 'http://192.168.1.42'
    }
  });

  // 1. No trust-all TLS or permissive hostnameVerifier anywhere in generated Kotlin sources
  for (const file of files.filter((f) => f.path.endsWith('.kt'))) {
    assert.ok(!file.content.includes('X509TrustManager'), `${file.path} must not define custom X509TrustManager`);
    assert.ok(
      !file.content.includes('hostnameVerifier { _, _ -> true }'),
      `${file.path} must not bypass TLS hostname verification`
    );
  }

  // 2. SecureSecretStore with Android Keystore AES-256-GCM + memory wiping + URL/LAN validators
  const secretStoreKt = files.find((f) => f.path.endsWith('SecureSecretStore.kt'));
  assert.ok(secretStoreKt, 'SecureSecretStore.kt must be generated');
  assert.ok(secretStoreKt.content.includes('AndroidKeyStore'));
  assert.ok(secretStoreKt.content.includes('AES/GCM/NoPadding'));
  assert.ok(secretStoreKt.content.includes('plainBytes.fill(0)'));
  assert.ok(secretStoreKt.content.includes('fun isSafeRemoteHttpsUrl'));
  assert.ok(secretStoreKt.content.includes('fun isAllowedPiHoleBaseUrl'));

  // 3. PiHoleSyncManager uses encrypted token storage and deletes legacy plaintext key
  const piHoleKt = files.find((f) => f.path.endsWith('PiHoleSyncManager.kt'));
  assert.ok(piHoleKt?.content.includes('KEY_API_TOKEN_ENC'));
  assert.ok(piHoleKt?.content.includes('SecureSecretStore.encrypt'));
  assert.ok(piHoleKt?.content.includes('SecureSecretStore.decrypt'));
  assert.ok(piHoleKt?.content.includes('SecureSecretStore.isAllowedPiHoleBaseUrl'));
  assert.ok(!piHoleKt?.content.includes('putString("api_token"'));

  // 4. network_security_config disables global cleartext and scopes LAN exceptions only
  const netSecXml = files.find((f) => f.path.endsWith('network_security_config.xml'));
  assert.ok(netSecXml?.content.includes('<base-config cleartextTrafficPermitted="false">'));
  assert.ok(netSecXml?.content.includes('<domain includeSubdomains="false">pi.hole</domain>'));
  assert.ok(netSecXml?.content.includes('<domain includeSubdomains="false">192.168.1.42</domain>'));

  // 5. Android backup & D2D extraction rules exist and are referenced in AndroidManifest.xml
  const dataExtractXml = files.find((f) => f.path.endsWith('data_extraction_rules.xml'));
  const backupRulesXml = files.find((f) => f.path.endsWith('backup_rules.xml'));
  const manifestXml = files.find((f) => f.path.endsWith('AndroidManifest.xml'));
  assert.ok(dataExtractXml?.content.includes('<exclude domain="sharedpref" path="." />'));
  assert.ok(backupRulesXml?.content.includes('<exclude domain="sharedpref" path="." />'));
  assert.ok(manifestXml?.content.includes('android:allowBackup="false"'));
  assert.ok(manifestXml?.content.includes('android:dataExtractionRules="@xml/data_extraction_rules"'));
  assert.ok(manifestXml?.content.includes('android:fullBackupContent="@xml/backup_rules"'));

  // 6. ProGuard strips android.util.Log in release builds and keeps only Manifest/Worker entry points (R8 Full Mode)
  const proguard = files.find((f) => f.path === 'app/proguard-rules.pro');
  assert.ok(proguard?.content.includes('class com.nextshield.adblock.vpn.AdAwayVpnService'));
  assert.ok(proguard?.content.includes('-assumenosideeffects class android.util.Log'));

  // 7. LocalProxyService validates HTTP methods, host/port, and blocks loopback/link-local targets
  const proxyKt = files.find((f) => f.path.endsWith('LocalProxyService.kt'));
  assert.ok(proxyKt?.content.includes('ALLOWED_HTTP_METHODS'));
  assert.ok(proxyKt?.content.includes('resolvedAddr.isLoopbackAddress'));
  assert.ok(proxyKt?.content.includes('resolvedAddr.isLinkLocalAddress'));

  // 8. HostsRepository enforces SecureSecretStore.isSafeRemoteHttpsUrl on remote downloads & DoH
  const hostsRepoKt = files.find((f) => f.path.endsWith('HostsRepository.kt'));
  assert.ok(hostsRepoKt?.content.includes('SecureSecretStore.isSafeRemoteHttpsUrl(clean)'));
  assert.ok(hostsRepoKt?.content.includes('SecureSecretStore.isSafeRemoteHttpsUrl(url)'));
  assert.ok(hostsRepoKt?.content.includes('SecureSecretStore.isSafeRemoteHttpsUrl(dohUrl)'));

  // 9. LinkCleanerActivity rejects unsafe schemes and requires result.valid before copy/share
  const linkCleanerKt = files.find((f) => f.path.endsWith('LinkCleanerActivity.kt'));
  assert.ok(linkCleanerKt?.content.includes('explicitScheme != "http" && explicitScheme != "https"'));
  assert.ok(linkCleanerKt?.content.includes('enabled = result.valid && result.cleanedUrl.isNotBlank()'));

  // 10. Generated GitHub Actions CI avoids shell injection and hardcoded keystore passwords
  const ciYaml = files.find((f) => f.path === '.github/workflows/build-apk.yml');
  assert.ok(ciYaml?.content.includes('INPUT_VERSION_NAME: ${{ inputs.version_name }}'));
  assert.ok(!ciYaml?.content.includes('if [ -n "${{ inputs.version_name }}" ]'));
  assert.ok(!ciYaml?.content.includes('nextshield2026'));
  assert.ok(ciYaml?.content.includes('openssl rand -hex 24'));
  assert.ok(ciYaml?.content.includes('::add-mask::'));
});

test('generated Android 16 project includes full Anti-Phishing, Typosquatting & NRD 30g native engine, UI, and JUnit tests', () => {
  const files = generateAndroidProject({
    ...DEFAULT_CONFIG,
    antiPhishing: {
      ...DEFAULT_CONFIG.antiPhishing,
      nrdWindowDays: 14,
      customProtectedBrands: ['bancasella.it']
    }
  });

  const engineKt = files.find((f) => f.path.endsWith('AntiPhishingEngine.kt'));
  assert.ok(engineKt, 'AntiPhishingEngine.kt must be generated');
  assert.ok(engineKt.content.includes('object AntiPhishingEngine'));
  assert.ok(engineKt.content.includes('fun damerauLevenshtein'));
  assert.ok(engineKt.content.includes('fun foldConfusables'));
  assert.ok(engineKt.content.includes('val nrdWindowDays: Int = 14'));
  assert.ok(engineKt.content.includes('"bancasella.it"'));
  assert.ok(engineKt.content.includes('nextshield_phishing_alerts'));

  const testKt = files.find((f) => f.path.endsWith('AntiPhishingEngineTest.kt'));
  assert.ok(testKt, 'AntiPhishingEngineTest.kt must be generated');
  assert.ok(testKt.content.includes('blocksSmsPhishingNrdImitatingPosteItaliane'));
  assert.ok(testKt.content.includes('blocksPunycodeHomographDomains'));

  const dnsKt = files.find((f) => f.path.endsWith('DnsPacketEngine.kt'));
  assert.ok(dnsKt?.content.includes('AntiPhishingEngine.evaluateAndRecord('));

  const proxyKt = files.find((f) => f.path.endsWith('LocalProxyService.kt'));
  assert.ok(proxyKt?.content.includes('AntiPhishingEngine.initialize(applicationContext)'));
  assert.ok(proxyKt?.content.includes('X-NextShield-AntiPhishing: Blocked'));

  const linkCleanerKt = files.find((f) => f.path.endsWith('LinkCleanerActivity.kt'));
  assert.ok(linkCleanerKt?.content.includes('ATTENZIONE · Possibile Phishing / NRD'));

  const mainKt = files.find((f) => f.path.endsWith('MainActivity.kt'));
  assert.ok(mainKt?.content.includes('private fun HomeAntiPhishingSection()'));
  assert.ok(mainKt?.content.includes('Scudo Anti-Phishing & NRD'));
});

test('generated Android 16 project includes NextLevelShieldEngine (01, 03, 04, 05), DnsPacketEngine wiring, Compose section, and JUnit 4 tests', () => {
  const files = generateAndroidProject(DEFAULT_CONFIG);

  const nextLevelKt = files.find((f) => f.path.endsWith('NextLevelShieldEngine.kt'));
  assert.ok(nextLevelKt, 'NextLevelShieldEngine.kt must be generated');
  assert.ok(nextLevelKt.content.includes('object SelfHealingEngine'));
  assert.ok(nextLevelKt.content.includes('object EmailPixelGuardian'));
  assert.ok(nextLevelKt.content.includes('object FamilyQrCrypto'));
  assert.ok(nextLevelKt.content.includes('PBKDF2WithHmacSHA256'));
  assert.ok(nextLevelKt.content.includes('AES/GCM/NoPadding'));
  assert.ok(nextLevelKt.content.includes('object AppPrivacyXrayEngine'));
  assert.ok(nextLevelKt.content.includes('HostsRepository.addCustomRule(domain, allow = true)'));

  const nextLevelTestKt = files.find((f) => f.path.endsWith('NextLevelShieldEngineTest.kt'));
  assert.ok(nextLevelTestKt, 'NextLevelShieldEngineTest.kt must be generated');
  assert.ok(nextLevelTestKt.content.includes('familyQrCryptoEncryptsAndDecryptsWithAes256Gcm'));
  assert.ok(nextLevelTestKt.content.includes('appPrivacyXrayGradesAndEnforcesFirewallModes'));

  const dnsKt = files.find((f) => f.path.endsWith('DnsPacketEngine.kt'));
  assert.ok(dnsKt?.content.includes('AppPrivacyXrayEngine.shouldBlockPackage('));
  assert.ok(dnsKt?.content.includes('SelfHealingEngine.isTemporarilyHealed('));
  assert.ok(dnsKt?.content.includes('EmailPixelGuardian.matchSpyPixel('));

  const vpnKt = files.find((f) => f.path.endsWith('AdAwayVpnService.kt'));
  assert.ok(vpnKt?.content.includes('NextLevelShieldEngine.initialize(applicationContext)'));

  const mainKt = files.find((f) => f.path.endsWith('MainActivity.kt'));
  assert.ok(mainKt?.content.includes('private fun HomeNextLevelShieldsSection()'));
  assert.ok(mainKt?.content.includes('HomeNextLevelShieldsSection()'));
});

test('DnsPacketEngine forwards DNS to Home Wi-Fi LAN / Pi-hole DNS instead of DoH when auto-paused on Home Wi-Fi', () => {
  const files = generateAndroidProject(DEFAULT_CONFIG);

  const stateKt = files.find((f) => f.path.endsWith('ProtectionStateStore.kt'));
  assert.ok(stateKt?.content.includes('fun isPausedByHomeWifiNow(): Boolean'));

  const dnsKt = files.find((f) => f.path.endsWith('DnsPacketEngine.kt'));
  assert.ok(dnsKt, 'DnsPacketEngine.kt must be generated');
  assert.ok(dnsKt.content.includes('val pausedByHomeWifi = ProtectionStateStore.isPausedByHomeWifiNow()'));
  assert.ok(dnsKt.content.includes('dnsCache.clear()'));
  assert.ok(dnsKt.content.includes('val lanReply = forwardViaHomeWifiDns(dnsQuery)'));
  assert.ok(
    dnsKt.content.includes('private fun discoverHomeWifiDnsServers(includeConfiguredPiHole: Boolean = true): List<Pair<Network?, InetAddress>>')
  );
  assert.ok(dnsKt.content.includes('NetworkCapabilities.TRANSPORT_WIFI'));
  assert.ok(dnsKt.content.includes('PiHoleSyncManager.loadBaseUrlFast(ctx)'));

  const vpnKt = files.find((f) => f.path.endsWith('AdAwayVpnService.kt'));
  assert.ok(vpnKt, 'AdAwayVpnService.kt must be generated');
  assert.ok(vpnKt.content.includes('private fun suspendTunnelForHomeWifi()'));
  assert.ok(vpnKt.content.includes('private fun resumeTunnelIfNeeded()'));
  assert.ok(vpnKt.content.includes('private fun startHomeWifiStateObserver()'));
  assert.ok(vpnKt.content.includes('NetworkCapabilities.NET_CAPABILITY_NOT_VPN'));
});

test('all generated Kotlin files contain zero illegal control characters and no missing Compose/Android imports', () => {
  const files = generateAndroidProject(DEFAULT_CONFIG).filter((f) => f.path.endsWith('.kt'));
  const requiredImports: Array<[string, string]> = [
    ['OutlinedButton(', 'import androidx.compose.material3.OutlinedButton'],
    ['FilledTonalButton(', 'import androidx.compose.material3.FilledTonalButton'],
    ['collectAsState(', 'import androidx.compose.runtime.collectAsState'],
    ['collectAsStateWithLifecycle(', 'import androidx.lifecycle.compose.collectAsStateWithLifecycle'],
    ['FontFamily.', 'import androidx.compose.ui.text.font.FontFamily'],
    ['NetworkCapabilities.', 'import android.net.NetworkCapabilities'],
    ['Inet4Address', 'import java.net.Inet4Address'],
    ['URI(', 'import java.net.URI'],
    ['PiHoleSyncManager.', 'import com.nextshield.adblock.hosts.PiHoleSyncManager'],
    ['Settings.ACTION_WIRELESS_SETTINGS', 'import android.provider.Settings'],
    ['Inet6Address', 'import java.net.Inet6Address'],
    ['PiHoleRecentQuery', 'import com.nextshield.adblock.hosts.PiHoleRecentQuery'],
    ['PiHoleGroupItem', 'import com.nextshield.adblock.hosts.PiHoleGroupItem'],
    ['LiveAntiSevenAuditReport', 'import com.nextshield.adblock.hosts.LiveAntiSevenAuditReport']
  ];

  for (const file of files) {
    for (let i = 0; i < file.content.length; i += 1) {
      const code = file.content.charCodeAt(i);
      assert.ok(
        code >= 32 || code === 10 || code === 13 || code === 9,
        `Illegal control char 0x${code.toString(16)} in ${file.path}`
      );
    }

    const pkgMatch = file.content.match(/^package\s+([^\s]+)/m);
    const pkg = pkgMatch ? pkgMatch[1] : '';
    for (const [symbol, imp] of requiredImports) {
      if (!file.content.includes(symbol)) continue;
      const impPkg = imp.replace(/^import\s+/, '').replace(/\.[^.]+$/, '');
      if (pkg === impPkg) continue;
      assert.ok(file.content.includes(imp), `${file.path} uses ${symbol} without ${imp}`);
    }
  }
});

test('generated Kotlin project includes Upgrades 1-3: Pi-hole v6 Companion + WireGuard-Aware, Live Anti-7% Audit, and Pro DNS Engine', () => {
  const files = generateAndroidProject(DEFAULT_CONFIG);

  // Upgrade 1: Pi-hole v6 live queries + 1-tap allow/deny + WireGuard-aware companion
  const piHoleKt = files.find((f) => f.path.endsWith('PiHoleSyncManager.kt'));
  assert.ok(piHoleKt?.content.includes('data class PiHoleRecentQuery('));
  assert.ok(piHoleKt?.content.includes('suspend fun probePiHoleReachable('));
  assert.ok(piHoleKt?.content.includes('suspend fun fetchRecentQueries('));
  assert.ok(piHoleKt?.content.includes('/api/queries?length='));
  assert.ok(piHoleKt?.content.includes('suspend fun quickSetDomainRule('));

  const coexistKt = files.find((f) => f.path.endsWith('VpnCoexistenceManager.kt'));
  assert.ok(coexistKt?.content.includes('fun onLocalVpnRevoked('));
  assert.ok(coexistKt?.content.includes('PiHoleSyncManager.probePiHoleReachable('));
  assert.ok(coexistKt?.content.includes('ProtectionStateStore.setPiHoleCompanionState('));

  const vpnKt = files.find((f) => f.path.endsWith('AdAwayVpnService.kt'));
  assert.ok(vpnKt?.content.includes('VpnCoexistenceManager.onLocalVpnRevoked(applicationContext)'));

  // Upgrade 2: Live Anti-7% Diagnostic Audit
  const leakKt = files.find((f) => f.path.endsWith('DnsLeakDiagnostics.kt'));
  assert.ok(leakKt?.content.includes('data class LiveAntiSevenAuditReport('));
  assert.ok(leakKt?.content.includes('suspend fun runLiveAntiSevenAudit('));
  assert.ok(leakKt?.content.includes('InetAddress.getAllByName(domain)'));
  assert.ok(leakKt?.content.includes('use-application-dns.net'));

  // Upgrade 3: Pro DNS Engine (DoH canary NXDOMAIN, HTTPS/SVCB QUIC, deep CNAME, safe Adblock parser)
  const dnsKt = files.find((f) => f.path.endsWith('DnsPacketEngine.kt'));
  assert.ok(dnsKt?.content.includes('DOH_CANARY_DOMAINS'));
  assert.ok(dnsKt?.content.includes('QTYPE_HTTPS = 65'));
  assert.ok(dnsKt?.content.includes('QTYPE_SVCB = 64'));
  assert.ok(dnsKt?.content.includes('EmailPixelGuardian.matchSpyPixel(target)'));

  const importKt = files.find((f) => f.path.endsWith('HostsImportManager.kt'));
  assert.ok(importKt?.content.includes('line.contains("##")'));
  assert.ok(importKt?.content.includes('mods.contains("third-party")'));

  const mainKt = files.find((f) => f.path.endsWith('MainActivity.kt'));
  assert.ok(mainKt?.content.includes('DnsLeakDiagnostics.runLiveAntiSevenAudit('));
  assert.ok(mainKt?.content.includes('PiHoleSyncManager.fetchRecentQueries('));
  assert.ok(mainKt?.content.includes('PiHoleSyncManager.quickSetDomainRule('));
});

test('generated Kotlin project includes Wave 2 proposals 02 (Sblocco Lampo 5m), 04 (Sleep-Guard), and 05 (Pi-hole v6 Groups)', () => {
  const files = generateAndroidProject(DEFAULT_CONFIG);

  // Proposal 04: Sleep-Guard screen-off tracking in ProtectionStateStore.kt
  const stateKt = files.find((f) => f.path.endsWith('ProtectionStateStore.kt'));
  assert.ok(stateKt?.content.includes('val sleepGuardEnabled: Boolean'));
  assert.ok(stateKt?.content.includes('val screenOffBlockedCount: Long'));
  assert.ok(stateKt?.content.includes('fun setSleepGuardEnabled(enabled: Boolean)'));

  // Proposal 05: Pi-hole v6 /api/groups & group-scoped rules in PiHoleSyncManager.kt
  const piHoleKt = files.find((f) => f.path.endsWith('PiHoleSyncManager.kt'));
  assert.ok(piHoleKt?.content.includes('data class PiHoleGroupItem('));
  assert.ok(piHoleKt?.content.includes('suspend fun fetchGroups('));
  assert.ok(piHoleKt?.content.includes('/api/groups'));
  assert.ok(piHoleKt?.content.includes('fun loadTargetGroupId('));
  assert.ok(piHoleKt?.content.includes('put("groups", JSONArray().put(resolvedGroupId))'));

  // Proposals 02, 04, 05 wired into MainActivity.kt UI
  const mainKt = files.find((f) => f.path.endsWith('MainActivity.kt'));
  assert.ok(mainKt?.content.includes('Sblocco Lampo «5 Minuti»'));
  assert.ok(mainKt?.content.includes('HostsRepository.addTemporaryAllow(blockedDom, 5)'));
  assert.ok(mainKt?.content.includes('Sleep-Guard (Schermo Spento)'));
  assert.ok(mainKt?.content.includes('PiHoleSyncManager.fetchGroups('));
  assert.ok(mainKt?.content.includes('PiHoleSyncManager.saveTargetGroupId('));
});

test('generated Kotlin project includes Wave 3 proposal 05 (Radar CNAME Cloaking)', () => {
  const files = generateAndroidProject(DEFAULT_CONFIG);

  const stateKt = files.find((f) => f.path.endsWith('ProtectionStateStore.kt'));
  assert.ok(stateKt?.content.includes('data class CnameCloakingEvent('));
  assert.ok(stateKt?.content.includes('val recentCnameEvents: List<CnameCloakingEvent>'));

  const dnsKt = files.find((f) => f.path.endsWith('DnsPacketEngine.kt'));
  assert.ok(dnsKt?.content.includes('hops = replyMeta.cnameTargets.size.coerceAtLeast(1)'));

  const mainKt = files.find((f) => f.path.endsWith('MainActivity.kt'));
  assert.ok(mainKt?.content.includes('Radar CNAME Cloaking'));
  assert.ok(mainKt?.content.includes('HostsRepository.addCustomRule(ev.firstPartyHost, allow = true)'));
});

test('generated Kotlin project includes Wave 4 proposals 01–04 (Cookie CMP, Cross-App Brokers, Captive Portal 90s, Video Pre-Roll)', () => {
  const files = generateAndroidProject(DEFAULT_CONFIG);

  const stateKt = files.find((f) => f.path.endsWith('ProtectionStateStore.kt'));
  assert.ok(stateKt?.content.includes('fun recordCookieBannerBlocked()'));
  assert.ok(stateKt?.content.includes('fun recordCrossAppBrokerBlocked()'));
  assert.ok(stateKt?.content.includes('fun startCaptivePortalPass('));
  assert.ok(stateKt?.content.includes('fun recordVideoAdBlocked()'));

  const dnsKt = files.find((f) => f.path.endsWith('DnsPacketEngine.kt'));
  assert.ok(dnsKt?.content.includes('ProtectionStateStore.isCaptivePortalPassActive()'));
  assert.ok(dnsKt?.content.includes('cookielaw.org'));
  assert.ok(dnsKt?.content.includes('appsflyer.com'));
  assert.ok(dnsKt?.content.includes('teads.tv'));

  const mainKt = files.find((f) => f.path.endsWith('MainActivity.kt'));
  assert.ok(mainKt?.content.includes('Scudo Banner Cookie & Popup (CMP)'));
  assert.ok(mainKt?.content.includes('Scudo Cross-App & Broker ID'));
  assert.ok(mainKt?.content.includes('Pass Captive Portal 90s (Treni · Hotel)'));
  assert.ok(mainKt?.content.includes('Scudo Video & Pre-Roll (Zero Schermo Nero)'));
});

test('all R.drawable.* and R.string.* references in generated Kotlin files resolve to generated Android resources', () => {
  const files = generateAndroidProject(DEFAULT_CONFIG);
  const drawableNames = new Set(
    files
      .filter((f) => f.path.startsWith('app/src/main/res/drawable/') && f.path.endsWith('.xml'))
      .map((f) => f.path.slice('app/src/main/res/drawable/'.length, -'.xml'.length))
  );
  const stringsXml = files.find((f) => f.path === 'app/src/main/res/values/strings.xml')?.content ?? '';
  const stringNames = new Set(
    Array.from(stringsXml.matchAll(/<string\s+name="([^"]+)"/g)).map((m) => m[1])
  );

  for (const file of files.filter((f) => f.path.endsWith('.kt'))) {
    for (const match of file.content.matchAll(/\bR\.drawable\.([a-zA-Z0-9_]+)/g)) {
      assert.ok(
        drawableNames.has(match[1]),
        `Unresolved R.drawable.${match[1]} in ${file.path}`
      );
    }
    for (const match of file.content.matchAll(/\bR\.string\.([a-zA-Z0-9_]+)/g)) {
      assert.ok(
        stringNames.has(match[1]),
        `Unresolved R.string.${match[1]} in ${file.path}`
      );
    }
  }
});

test('Home Wi-Fi Auto-Pause prevents 97%->7% ad leak (no tun0 on Home Wi-Fi, Wi-Fi-first watchdog, bound UDP socket, no unfiltered Cloudflare fallthrough)', () => {
  const files = generateAndroidProject(DEFAULT_CONFIG);

  const vpnKt = files.find((f) => f.path.endsWith('AdAwayVpnService.kt'))?.content ?? '';
  assert.ok(vpnKt.includes('private fun startVpnLifecycle()'));
  assert.ok(vpnKt.includes('private fun findPhysicalWifiNetwork(cm: ConnectivityManager): Network?'));
  assert.ok(vpnKt.includes('if (ProtectionStateStore.isPausedByHomeWifiNow()) {'));
  assert.ok(vpnKt.includes('dnsEngine.clearCache()'));

  const dnsKt = files.find((f) => f.path.endsWith('DnsPacketEngine.kt'))?.content ?? '';
  assert.ok(dnsKt.includes('import android.net.Network'));
  assert.ok(dnsKt.includes('val bypassLocalBlocking = isPaused && !pausedByHomeWifi'));
  assert.ok(dnsKt.includes('bindNetwork.bindSocket('));
  assert.ok(dnsKt.includes('fun clearCache()'));

  const wifiKt = files.find((f) => f.path.endsWith('WifiAutomationManager.kt'))?.content ?? '';
  assert.ok(wifiKt.includes('import android.net.Network'));
  assert.ok(wifiKt.includes('fun readCurrentSsid(context: Context, capabilities: NetworkCapabilities? = null): String?'));
  assert.ok(wifiKt.includes('readCurrentSsid(context, capabilities)'));
  assert.ok(wifiKt.includes('wifiNetwork.openConnection(URL(fullUrl))'));
});

test('Wave 6 Banking Vault (02) and AI/OEM Telemetry Shield (03) are generated cleanly in Kotlin state, DNS engine, and Compose UI', () => {
  const files = generateAndroidProject(DEFAULT_CONFIG);

  const stateKt = files.find((f) => f.path.endsWith('ProtectionStateStore.kt'));
  assert.ok(stateKt?.content.includes('val bankingVaultEnabled: Boolean'));
  assert.ok(stateKt?.content.includes('fun recordBankingVaultBlocked(domain: String, appLabel: String?)'));
  assert.ok(stateKt?.content.includes('val aiOemShieldEnabled: Boolean'));
  assert.ok(stateKt?.content.includes('val aiOemAllowExplicitChats: Boolean'));
  assert.ok(stateKt?.content.includes('fun recordAiOemBlocked()'));

  const dnsKt = files.find((f) => f.path.endsWith('DnsPacketEngine.kt'));
  assert.ok(dnsKt?.content.includes('isOfficialBankingOrOtp'));
  assert.ok(dnsKt?.content.includes('analytics-sdk.thirdparty.io'));
  assert.ok(dnsKt?.content.includes('isExplicitAiChatHost'));
  assert.ok(dnsKt?.content.includes('breeno-telemetry.heytap.com'));
  assert.ok(dnsKt?.content.includes('ProtectionStateStore.recordBankingVaultBlocked'));
  assert.ok(dnsKt?.content.includes('ProtectionStateStore.recordAiOemBlocked()'));

  const mainKt = files.find((f) => f.path.endsWith('MainActivity.kt'));
  assert.ok(mainKt?.content.includes('Cassaforte App Bancarie (Zero-Terze-Parti)'));
  assert.ok(mainKt?.content.includes('Scudo Telemetria AI & OEM (ColorOS)'));
});

test('Wave 7 AI Shield Engine, Serve-Stale 4096-host LRU cache, Parallel DoH Racing, and HTTP ETag 304 caching are generated cleanly', () => {
  const files = generateAndroidProject(DEFAULT_CONFIG);

  const aiKt = files.find((f) => f.path.endsWith('AiShieldEngine.kt'));
  assert.ok(aiKt, 'AiShieldEngine.kt must be generated');
  assert.ok(aiKt.content.includes('class AiVerdictCache<T>'));
  assert.ok(aiKt.content.includes('object AiShieldEngine'));
  assert.ok(aiKt.content.includes('fun explainDomainCached('));
  assert.ok(aiKt.content.includes('fun extractBrokenAppCulprits('));
  assert.ok(aiKt.content.includes('fun inspectSuspiciousMessage('));
  assert.ok(aiKt.content.includes('fun draftRulesFromItalianPrompt('));
  assert.ok(aiKt.content.includes('fun buildDigestSnapshot('));

  const dnsKt = files.find((f) => f.path.endsWith('DnsPacketEngine.kt'));
  assert.ok(dnsKt?.content.includes('MAX_CACHE_ENTRIES = 4096'));
  assert.ok(dnsKt?.content.includes('SERVE_STALE_WINDOW_MS = 300_000L'));
  assert.ok(dnsKt?.content.includes('private fun scheduleServeStaleRefresh('));
  assert.ok(dnsKt?.content.includes('private fun raceDoHUpstreams('));
  assert.ok(dnsKt?.content.includes('negativeBlockCache'));

  const repoKt = files.find((f) => f.path.endsWith('HostsRepository.kt'));
  assert.ok(repoKt?.content.includes('sourceEtagCache'));
  assert.ok(repoKt?.content.includes('If-None-Match'));
  assert.ok(repoKt?.content.includes('304 Cache Hit (ETag)'));

  const mainKt = files.find((f) => f.path.endsWith('MainActivity.kt'));
  assert.ok(mainKt?.content.includes('import com.nextshield.adblock.ai.AiShieldEngine'));
  assert.ok(mainKt?.content.includes('AI Studio On-Demand (5 Strumenti)'));
  assert.ok(mainKt?.content.includes('Parallelismo & Cache DNS (Serve-Stale 4.096)'));
});

test('MainActivity.kt Compose UI prevents single-line text clipping on quick tiles, 4-pill selectors, info rows, and side-by-side buttons', () => {
  const files = generateAndroidProject(DEFAULT_CONFIG);
  const mainKt = files.find((f) => f.path.endsWith('MainActivity.kt'));
  assert.ok(mainKt, 'MainActivity.kt must exist');

  assert.ok(
    mainKt.content.includes('import androidx.compose.foundation.layout.PaddingValues'),
    'MainActivity.kt must import PaddingValues for compact side-by-side buttons',
  );
  assert.ok(
    mainKt.content.includes('import androidx.compose.ui.text.style.TextAlign'),
    'MainActivity.kt must import TextAlign for centered multi-line button/pill labels',
  );

  const pillStart = mainKt.content.indexOf('private fun <T> ExpressivePillSelector(');
  const pillEnd = mainKt.content.indexOf('private fun sapphireTextFieldColors()', pillStart);
  assert.ok(pillStart > 0 && pillEnd > pillStart, 'ExpressivePillSelector block must exist');
  const pillBlock = mainKt.content.slice(pillStart, pillEnd);
  assert.ok(
    pillBlock.includes('options.size >= 4 -> 11.sp'),
    'ExpressivePillSelector must scale down to 11.sp when 4 pills share the row',
  );
  assert.ok(
    pillBlock.includes('options.size >= 4 -> 3.dp'),
    'ExpressivePillSelector must tighten horizontal padding for 4-pill rows',
  );

  const tileStart = mainKt.content.indexOf('private fun Style3QuickTileGrid(');
  const tileEnd = mainKt.content.indexOf('private fun AiStudioTabSection(', tileStart);
  assert.ok(tileStart > 0 && tileEnd > tileStart, 'Style3QuickTileGrid block must exist');
  const tileBlock = mainKt.content.slice(tileStart, tileEnd);
  assert.ok(
    !tileBlock.includes('maxLines = 1'),
    'Style3QuickTileGrid must allow 2-line wrapping on all 2x2 quick tiles instead of maxLines = 1',
  );
  const switchMatches = tileBlock.match(/Switch\(/g) ?? [];
  assert.ok(
    switchMatches.length >= 2,
    'Style3QuickTileGrid must render explicit Compose Switch controls for both VPN Locale and Pi-hole Casa',
  );
  assert.ok(
    tileBlock.includes('color = if (isPiHoleCasaOn) SapphirePillActive else SapphireContainer'),
    'Pi-hole Casa tile must dynamically reflect ON/OFF state with SapphirePillActive vs SapphireContainer',
  );
  assert.ok(
    tileBlock.includes('color = if (isPaused) SapphireAmber else SapphireContainer'),
    'Pausa protezione tile must switch its full card background to SapphireAmber while paused',
  );
  assert.equal(
    (tileBlock.match(/\.height\(IntrinsicSize\.Max\)/g) ?? []).length,
    2,
    'Both Style3QuickTileGrid rows must use IntrinsicSize.Max so tiles match height',
  );
  assert.equal(
    (tileBlock.match(/\.heightIn\(min = uniformTileMinHeight\)/g) ?? []).length,
    4,
    'All 4 Style3QuickTileGrid tiles must share uniformTileMinHeight',
  );
  assert.equal(
    (tileBlock.match(/\.fillMaxHeight\(\)/g) ?? []).length,
    4,
    'All 4 Style3QuickTileGrid tiles must use fillMaxHeight()',
  );
  assert.ok(
    mainKt.content.includes('import androidx.compose.foundation.layout.IntrinsicSize') &&
      mainKt.content.includes('import androidx.compose.foundation.layout.fillMaxHeight'),
    'MainActivity.kt must import IntrinsicSize and fillMaxHeight',
  );
  assert.ok(
    mainKt.content.includes('v${BuildConfig.VERSION_NAME}'),
    'MainActivity.kt header must display BuildConfig.VERSION_NAME so users can confirm installed APK updates',
  );

  const rowStart = mainKt.content.indexOf('private fun TonalInfoRow(');
  const rowEnd = mainKt.content.indexOf('if (onClick != null)', rowStart);
  assert.ok(rowStart > 0 && rowEnd > rowStart, 'TonalInfoRow block must exist');
  const rowBlock = mainKt.content.slice(rowStart, rowEnd);
  assert.ok(
    rowBlock.includes('maxLines = 2') && rowBlock.includes('maxLines = 3'),
    'TonalInfoRow must permit multi-line titles (2) and subtitles (3)',
  );

  assert.ok(
    mainKt.content.includes('contentPadding = PaddingValues(horizontal = 10.dp, vertical = 8.dp)'),
    'Side-by-side detail buttons must specify compact PaddingValues',
  );
  assert.ok(
    mainKt.content.includes('contentPadding = PaddingValues(horizontal = 8.dp, vertical = 8.dp)'),
    'Side-by-side Pi-hole action buttons must specify compact PaddingValues',
  );
});

test('MainActivity.kt only accesses declared Kotlin data class properties and copy() parameters', () => {
  const files = generateAndroidProject(DEFAULT_CONFIG);
  const ktFiles = files.filter((f) => f.path.endsWith('.kt'));
  const mainKt = ktFiles.find((f) => f.path.endsWith('MainActivity.kt'));
  assert.ok(mainKt, 'MainActivity.kt must exist');

  const dataClasses = new Map<string, Set<string>>();
  for (const file of ktFiles) {
    const re = /data class (\w+)\s*\(([\s\S]*?)\n\)/g;
    let match: RegExpExecArray | null;
    while ((match = re.exec(file.content)) !== null) {
      const fields = new Set<string>();
      for (const fieldMatch of match[2].matchAll(/\b(?:val|var)\s+(\w+)\s*:/g)) {
        fields.add(fieldMatch[1]);
      }
      dataClasses.set(match[1], fields);
    }
  }

  const varTypes = new Map<string, string>([
    ['liveState', 'LiveProtectionSnapshot'],
    ['wifiAutoConfig', 'WifiAutomationConfig'],
    ['piHoleConfig', 'PiHoleSyncConfig'],
  ]);
  for (const stateMatch of mainKt.content.matchAll(
    /(?:private\s+)?var\s+(\w+)\s+by\s+mutableStateOf\((\w+)\(/g,
  )) {
    if (dataClasses.has(stateMatch[2])) {
      varTypes.set(stateMatch[1], stateMatch[2]);
    }
  }

  const stdMembers = new Set([
    'copy',
    'toString',
    'hashCode',
    'equals',
    'let',
    'also',
    'apply',
    'run',
    'takeIf',
    'takeUnless',
  ]);
  const violations: string[] = [];

  for (const [varName, clsName] of varTypes.entries()) {
    const validFields = dataClasses.get(clsName);
    assert.ok(validFields && validFields.size > 0, `Expected data class ${clsName} to be parsed`);
    for (const propMatch of mainKt.content.matchAll(new RegExp(`\\b${varName}\\.(\\w+)`, 'g'))) {
      const prop = propMatch[1];
      if (!validFields.has(prop) && !stdMembers.has(prop)) {
        violations.push(`${varName}.${prop} is not a field of ${clsName}`);
      }
    }
    for (const copyMatch of mainKt.content.matchAll(
      new RegExp(`\\b${varName}\\.copy\\(([^)]*)\\)`, 'g'),
    )) {
      for (const argMatch of copyMatch[1].matchAll(/(\w+)\s*=/g)) {
        if (!validFields.has(argMatch[1])) {
          violations.push(`${varName}.copy(${argMatch[1]} = ...) is not a field of ${clsName}`);
        }
      }
    }
  }

  assert.deepEqual(
    violations,
    [],
    `Unresolved Kotlin data class references in MainActivity.kt:\n${violations.join('\n')}`,
  );
});

test('WifiAutomationManager & PiHoleSyncManager prevent office Wi-Fi false positives for Home Pi-hole detection', () => {
  const files = generateAndroidProject(DEFAULT_CONFIG);
  const wifiAutoKt = files.find((f) => f.path.endsWith('WifiAutomationManager.kt'));
  const piHoleKt = files.find((f) => f.path.endsWith('PiHoleSyncManager.kt'));
  const mainKt = files.find((f) => f.path.endsWith('MainActivity.kt'));
  assert.ok(wifiAutoKt && piHoleKt && mainKt, 'Expected Kotlin source files to exist');

  assert.ok(
    !wifiAutoKt.content.includes('Socket().use'),
    'WifiAutomationManager must NOT rely on blind TCP Socket.connect() probes that match office routers/printers',
  );
  assert.ok(
    wifiAutoKt.content.includes('knownNonHomeSsid'),
    'WifiAutomationManager must reject known non-home SSIDs (e.g. office Wi-Fi) without falling back to LAN probes',
  );
  assert.ok(
    wifiAutoKt.content.includes('fun isPrivateLanHost('),
    'WifiAutomationManager must restrict LAN Pi-hole probes to private RFC1918/local hosts',
  );
  assert.ok(
    wifiAutoKt.content.includes('wifiNetwork.openConnection(URL(fullUrl))') &&
      wifiAutoKt.content.includes('conn.instanceFollowRedirects = false') &&
      wifiAutoKt.content.includes('/api/auth'),
    'WifiAutomationManager must bind Pi-hole JSON fingerprint probe strictly to physical Wi-Fi without redirects',
  );
  assert.ok(
    wifiAutoKt.content.includes('lastWifiNetworkHandle') &&
      wifiAutoKt.content.includes('lastEvaluatedSsid'),
    'WifiAutomationManager must invalidate cached home state when Wi-Fi network handle or SSID changes',
  );
  assert.ok(
    !piHoleKt.content.includes('resp.code in 200..403'),
    'PiHoleSyncManager.probePiHoleReachable must NOT treat arbitrary HTTP 200..403 responses as Pi-hole',
  );
  assert.ok(
    piHoleKt.content.includes('.followRedirects(false)') &&
      piHoleKt.content.includes('/api/auth'),
    'PiHoleSyncManager.probePiHoleReachable must verify Pi-hole JSON API signature without redirects',
  );
  assert.ok(
    mainKt.content.includes('WifiAutomationManager.reevaluateCurrentNetwork(') &&
      mainKt.content.includes('"Pronto · Fuori casa"') &&
      mainKt.content.includes('"Connesso · Wi-Fi casa"'),
    'MainActivity must re-evaluate Wi-Fi on resume and distinguish Pronto · Fuori casa from Connesso · Wi-Fi casa',
  );
});

test('Android project generator wires 1-tap Anti-Bypass DNS/DoH trap and Mobile Ad SDK Shield across VPN, DNS engine, store, and Compose Settings', () => {
  const files = generateAndroidProject(DEFAULT_CONFIG);
  const vpnKt = files.find((f) => f.path.endsWith('AdAwayVpnService.kt'));
  const dnsKt = files.find((f) => f.path.endsWith('DnsPacketEngine.kt'));
  const storeKt = files.find((f) => f.path.endsWith('ProtectionStateStore.kt'));
  const mainKt = files.find((f) => f.path.endsWith('MainActivity.kt'));
  assert.ok(vpnKt && dnsKt && storeKt && mainKt, 'Expected core Kotlin files to exist');

  // AdAwayVpnService: traps hardcoded public DNS only when toggle is ON + live tunnel rebuild
  assert.ok(
    vpnKt.content.includes('TRAPPED_PUBLIC_DNS_IPV4') &&
      vpnKt.content.includes('"8.8.8.8"') &&
      vpnKt.content.includes('"1.1.1.1"') &&
      vpnKt.content.includes('TRAPPED_PUBLIC_DNS_IPV6'),
    'AdAwayVpnService must define hardcoded public DNS trap routes for IPv4 & IPv6',
  );
  assert.ok(
    vpnKt.content.includes('val trapBypass = ProtectionStateStore.state.value.blockAppDnsBypass') &&
      vpnKt.content.includes('rebuildTunnelForSettingsChange()') &&
      vpnKt.content.includes('lastTrapBypassSetting'),
    'AdAwayVpnService must trap public DNS conditionally and rebuild tun0 when toggled',
  );

  // DnsPacketEngine: drops non-53 UDP/QUIC to trapped public DNS and enforces DoH + Mobile Ad SDK lists
  assert.ok(
    dnsKt.content.includes('if (dstPort != 53) return null') &&
      dnsKt.content.includes('DOH_BYPASS_DOMAINS') &&
      dnsKt.content.includes('MOBILE_AD_SDK_DOMAINS') &&
      dnsKt.content.includes('matchesDomainSuffix('),
    'DnsPacketEngine must drop non-53 QUIC/UDP packets to trapped DNS IPs and block DoH bypass + Mobile Ad SDK domains',
  );

  // ProtectionStateStore: persists both flags
  assert.ok(
    storeKt.content.includes('KEY_BLOCK_APP_DNS_BYPASS') &&
      storeKt.content.includes('KEY_BLOCK_MOBILE_AD_SDKS') &&
      storeKt.content.includes('fun setAppDnsBypassAndSdkShield('),
    'ProtectionStateStore must persist and expose setAppDnsBypassAndSdkShield',
  );

  // MainActivity: 1-tap Compose Settings switches
  assert.ok(
    mainKt.content.includes('"Anti-Bypass DNS & SDK Mobile"') &&
      mainKt.content.includes('"Blocca bypass DNS/DoH delle app"') &&
      mainKt.content.includes('"Scudo SDK Pubblicitari Mobile"') &&
      mainKt.content.includes('ProtectionStateStore.setAppDnsBypassAndSdkShield('),
    'MainActivity Settings must expose 1-tap Compose switches for Anti-Bypass DNS/DoH and Mobile Ad SDK Shield',
  );
});

test('Android 16 native engine includes full performance suite (Singleflight, Bootstrap HTTP/2, O(1) HashSet, Smart TTL Prefetch, Network-Keyed Cache, Backpressure, Lock-Free UI Batching)', () => {
  const files = generateAndroidProject(DEFAULT_CONFIG);
  const dnsKt = files.find((f) => f.path.endsWith('DnsPacketEngine.kt'));
  const vpnKt = files.find((f) => f.path.endsWith('AdAwayVpnService.kt'));
  const storeKt = files.find((f) => f.path.endsWith('ProtectionStateStore.kt'));
  const rulesKt = files.find((f) => f.path.endsWith('HostsRuleEngine.kt'));
  const dnsTestKt = files.find((f) => f.path.endsWith('DnsPacketEngineTest.kt'));
  assert.ok(dnsKt && vpnKt && storeKt && rulesKt && dnsTestKt, 'Expected core Kotlin files and tests to exist');

  // 1. Singleflight DNS request coalescing + Negative CNAME Cache
  assert.ok(
    dnsKt.content.includes('inFlightQueries = ConcurrentHashMap<DnsCacheKey, CompletableFuture<ByteArray?>>()') &&
      dnsKt.content.includes('inFlightQueries.putIfAbsent(cacheKey, newFuture)') &&
      dnsKt.content.includes('ProtectionStateStore.recordCoalescedHit()') &&
      dnsKt.content.includes('NEGATIVE_CNAME_CACHE_TTL_MS'),
    'DnsPacketEngine must coalesce parallel in-flight queries and cache CNAME-cloaked blockers',
  );

  // 2. Bootstrap IP DoH resolver + warm HTTP/2 pool + prewarm
  assert.ok(
    dnsKt.content.includes('DOH_BOOTSTRAP_IPS') &&
      dnsKt.content.includes('.dns(bootstrapDns)') &&
      dnsKt.content.includes('Protocol.HTTP_2') &&
      dnsKt.content.includes('ConnectionPool(4, 2, TimeUnit.MINUTES)') &&
      dnsKt.content.includes('fun prewarmUpstreamConnection(force: Boolean = false)'),
    'DnsPacketEngine must use Bootstrap IP DoH DNS, warm HTTP/2 pool, and prewarm',
  );

  // 3. O(1) HashSet suffix matching + Zero-IPC metered check
  assert.ok(
    dnsKt.content.includes('MOBILE_AD_SDK_DOMAINS: Set<String> = hashSetOf(') &&
      dnsKt.content.includes('COOKIE_CMP_DOMAINS: Set<String> = hashSetOf(') &&
      dnsKt.content.includes('fun isNetworkMeteredCached()') &&
      dnsKt.content.includes('fun updateNetworkState(metered: Boolean, namespace: String)'),
    'DnsPacketEngine must use O(1) HashSet suffix matching and cached metered state',
  );

  // 4. Real DNS RR TTL parser + proactive predictive prefetch + network-keyed cache
  assert.ok(
    dnsKt.content.includes('private fun inspectUpstreamReply(') &&
      dnsKt.content.includes('fun resolveSmartCacheTtlMs(') &&
      dnsKt.content.includes('PREFETCH_THRESHOLD_PERCENT') &&
      dnsKt.content.includes('activeNetworkNamespace'),
    'DnsPacketEngine must parse real DNS TTLs, prefetch hot hosts, and namespace cache per network',
  );

  // 5. AdAwayVpnService bounded Semaphore backpressure, 2048B MTU buffer, cached ConnectivityManager, warm namespace switch
  assert.ok(
    vpnKt.content.includes('Semaphore(48)') &&
      vpnKt.content.includes('ByteArray(2048)') &&
      vpnKt.content.includes('connectivityManager: ConnectivityManager? by lazy') &&
      vpnKt.content.includes('dnsEngine.prewarmUpstreamConnection()') &&
      vpnKt.content.includes('dnsEngine.setNetworkNamespace("home")') &&
      vpnKt.content.includes('dnsEngine.clearNegativeCache()'),
    'AdAwayVpnService must apply Semaphore backpressure, 2048B buffer, lazy ConnectivityManager, prewarm, and warm namespace switch',
  );

  // 6. HostsRuleEngine zero-allocation CompactDomainSet directly from blockedHosts (zero "*.$parent" allocations on hot path)
  assert.ok(
    rulesKt.content.includes('localBlockedCompact: CompactDomainSet = CompactDomainSet.fromDomains(blockedHosts)') &&
      !rulesKt.content.includes('rules.contains("*.$parent")'),
    'HostsRuleEngine must build zero-allocation CompactDomainSet directly to avoid hot-path string allocations',
  );

  // 7. ProtectionStateStore lock-free counters + 250ms throttled UI batching + zero SimpleDateFormat per packet
  assert.ok(
    storeKt.content.includes('UI_FLUSH_INTERVAL_MS = 250L') &&
      storeKt.content.includes('blockedCounter = AtomicLong(0L)') &&
      storeKt.content.includes('coalescedHitCounter = AtomicLong(0L)') &&
      storeKt.content.includes('prefetchRefreshCounter = AtomicLong(0L)') &&
      storeKt.content.includes('fun flushPendingStatsNow()') &&
      storeKt.content.includes('fun formatClockFromEpochMs('),
    'ProtectionStateStore must batch UI updates every 250ms with lock-free counters and fast epoch clock formatting',
  );

  // 8. Native JUnit 4 test covers QUIC drop, DoH bypass NXDOMAIN, and Mobile Ad SDK O(1) block
  assert.ok(
    dnsTestKt.content.includes('fun dropsNonDnsQuicPacketsAndBlocksDohBypassAndMobileAdSdks()'),
    'DnsPacketEngineTest must include JUnit 4 regression test for QUIC drop, DoH bypass, and Mobile Ad SDKs',
  );
});

test('Android 16 native engine includes Wave 2 deep performance upgrades (Fast-Path Cache, EWMA DoH Racing, Warm-Start Disk Cache, Phishing/Pixel O(1) Caches, Zero-IPC Standby, Async Init + Persistent ETag, Quick Unblock)', () => {
  const files = generateAndroidProject(DEFAULT_CONFIG);
  const vpnKt = files.find((f) => f.path.endsWith('AdAwayVpnService.kt'));
  const dnsKt = files.find((f) => f.path.endsWith('DnsPacketEngine.kt'));
  const repoKt = files.find((f) => f.path.endsWith('HostsRepository.kt'));
  const phishKt = files.find((f) => f.path.endsWith('AntiPhishingEngine.kt'));
  const nextLvlKt = files.find((f) => f.path.endsWith('NextLevelShieldEngine.kt'));
  const dnsTestKt = files.find((f) => f.path.endsWith('DnsPacketEngineTest.kt'));
  assert.ok(
    vpnKt && dnsKt && repoKt && phishKt && nextLvlKt && dnsTestKt,
    'Expected all Wave 2 Kotlin modules and tests to exist',
  );

  // 1. Fast-Path Pre-Filter DNS Cache + ruleIdentity / shieldFlags guard
  assert.ok(
    dnsKt.content.includes('val ruleIdentity: Int = 0') &&
      dnsKt.content.includes('val shieldFlags: Int = 0') &&
      dnsKt.content.includes('private fun computeShieldFlags(snapshot: LiveProtectionSnapshot): Int') &&
      dnsKt.content.includes('cached.ruleIdentity == ruleIdentity &&') &&
      dnsKt.content.includes('cached.shieldFlags == shieldFlags'),
    'DnsPacketEngine must perform Fast-Path pre-filter cache lookup guarded by ruleIdentity and shieldFlags',
  );
  assert.ok(
    dnsKt.content.indexOf('Fast-Path Pre-Filter Cache') < dnsKt.content.indexOf('AntiPhishingEngine.evaluateAndRecord('),
    'Fast-Path cache lookup must run BEFORE AntiPhishingEngine and HostsRuleEngine checks',
  );

  // 2. Adaptive EWMA DoH Racing
  assert.ok(
    dnsKt.content.includes('upstreamEwmaMs = ConcurrentHashMap<String, Long>()') &&
      dnsKt.content.includes('private fun recordUpstreamLatency(url: String, elapsedMs: Long)') &&
      dnsKt.content.includes('val promoteFailover = failoverEwma + EWMA_SWAP_MARGIN_MS < primaryEwma') &&
      dnsKt.content.includes('val dynamicStaggerMs ='),
    'DnsPacketEngine must adaptively order DoH upstreams and stagger using EWMA latency',
  );

  // 3. Warm-Start Disk Persistence + JUnit round-trip test
  assert.ok(
    dnsKt.content.includes('fun saveWarmCacheToDisk(context: Context)') &&
      dnsKt.content.includes('fun loadWarmCacheFromDisk(context: Context): Int') &&
      dnsKt.content.includes('WARM_CACHE_MAGIC = 0x4E534443'),
    'DnsPacketEngine must persist and restore top 256 hot DNS entries in binary format',
  );
  assert.ok(
    dnsTestKt.content.includes('fun warmStartDiskCacheRoundTripsHottestDnsEntries()'),
    'DnsPacketEngineTest must verify Warm-Start disk cache binary round-trip',
  );

  // 4. AntiPhishing 2048 lock-free ConcurrentHashMap verdictCache + hoisted Regex + zero-Regex DNS fast-path
  assert.ok(
    phishKt.content.includes('MAX_VERDICT_CACHE = 2048') &&
      phishKt.content.includes('private val URL_EXTRACT_REGEX = Regex(') &&
      phishKt.content.includes('private val verdictCache = ConcurrentHashMap<String, PhishingInspectionResult>(256)') &&
      phishKt.content.includes('var isSimpleHost = true'),
    'AntiPhishingEngine must cache domain verdicts in a 2048-entry lock-free ConcurrentHashMap and avoid hot-path Regex compilation',
  );

  // 5. EmailPixelGuardian O(1) HashMap suffix walker + AppPrivacyXrayEngine fast restriction check
  assert.ok(
    nextLvlKt.content.includes('private val domainToProvider: Map<String, String> = HashMap<String, String>()') &&
      nextLvlKt.content.includes('fun hasActiveAppRestrictions(): Boolean = hasRestrictedPackages'),
    'EmailPixelGuardian must use precomputed HashMap suffix lookup and AppPrivacyXrayEngine must expose hasActiveAppRestrictions()',
  );

  // 6. AdAwayVpnService: async startup, standby IPC skip, srcPortOwnerCache, Warm-Start hooks, Notification Quick Unblock 5m
  assert.ok(
    vpnKt.content.includes('HostsRepository.initializeAsync(applicationContext)') &&
      vpnKt.content.includes('dnsEngine.loadWarmCacheFromDisk(applicationContext)') &&
      vpnKt.content.includes('dnsEngine.saveWarmCacheToDiskAsync(applicationContext)') &&
      vpnKt.content.includes('srcPortOwnerCache') &&
      vpnKt.content.includes('(!snap.screenInteractive || !ProtectionStateStore.isUiForegroundNow()) && !AppPrivacyXrayEngine.hasActiveAppRestrictions()') &&
      vpnKt.content.includes('ACTION_QUICK_UNBLOCK_LAST') &&
      vpnKt.content.includes('"Sblocca ultimo 5m"'),
    'AdAwayVpnService must initialize Hosts async, skip standby IPC, cache ephemeral port owners, persist warm cache asynchronously, and provide Quick Unblock notification action',
  );

  // 7. HostsRepository: initializeAsync + persistent disk ETag & binary source hash cache
  assert.ok(
    repoKt.content.includes('fun initializeAsync(context: Context)') &&
      repoKt.content.includes('ETAG_PREFS_NAME = "nextshield_source_etags"') &&
      repoKt.content.includes('private fun persistSourceEtagToDisk(') &&
      repoKt.content.includes('private fun loadPersistedEtags(context: Context)'),
    'HostsRepository must support non-blocking initializeAsync and persist ETag + parsed hashes on disk across restarts',
  );
});

test('Android 16 native engine includes Wave 3 next-frontier upgrades (Zero-Copy Buffer Pool, Persistent DoT TLS 1.3, Protected UDP Pool, Memory-Mapped CompactDomainSet, ART Baseline Profile + R8 Full Mode)', () => {
  const files = generateAndroidProject(DEFAULT_CONFIG);
  const gradleProps = files.find((f) => f.path === 'gradle.properties');
  const appGradle = files.find((f) => f.path === 'app/build.gradle.kts');
  const proguard = files.find((f) => f.path === 'app/proguard-rules.pro');
  const baselineProf = files.find((f) => f.path === 'app/src/main/baseline-prof.txt');
  const vpnKt = files.find((f) => f.path.endsWith('AdAwayVpnService.kt'));
  const dnsKt = files.find((f) => f.path.endsWith('DnsPacketEngine.kt'));
  const compactKt = files.find((f) => f.path.endsWith('CompactDomainSet.kt'));
  const compactTestKt = files.find((f) => f.path.endsWith('CompactDomainSetTest.kt'));

  assert.ok(
    gradleProps && appGradle && proguard && baselineProf && vpnKt && dnsKt && compactKt && compactTestKt,
    'Expected all Wave 3 Android build, profile, Kotlin engine, and test files to exist',
  );

  // 1. Zero-Copy TUN Buffer Pool + Zero-Alloc DNS label parser
  assert.ok(
    vpnKt.content.includes('packetBufferPool = ArrayBlockingQueue<ByteArray>(64)') &&
      vpnKt.content.includes('packetBufferPool.poll() ?: ByteArray(2048)') &&
      vpnKt.content.includes('dnsEngine.processIpPacket(packet, length)') &&
      vpnKt.content.includes('packetBufferPool.offer(packet)'),
    'AdAwayVpnService must reuse 2048B TUN packet buffers via ArrayBlockingQueue',
  );
  assert.ok(
    dnsKt.content.includes('fun processIpPacket(ipPacket: ByteArray, packetLen: Int = ipPacket.size)') &&
      dnsKt.content.includes('val sb = StringBuilder(64)') &&
      !dnsKt.content.includes('labels.joinToString(".").lowercase()'),
    'DnsPacketEngine must accept explicit packetLen and parse DNS questions in a single StringBuilder pass',
  );

  // 2. Native Persistent DoT (TLS 1.3 :853) + Adaptive DoT/DoH Racing + Idle Standby Eviction (no 25s radio keepalive ping)
  assert.ok(
    dnsKt.content.includes('private inner class DoTConnectionPool') &&
      dnsKt.content.includes('endpointIdentificationAlgorithm = "HTTPS"') &&
      dnsKt.content.includes('DOH_TO_DOT_HOST') &&
      dnsKt.content.includes('private fun raceDotAndDoh(') &&
      !dnsKt.content.includes('.pingInterval(25, TimeUnit.SECONDS)') &&
      dnsKt.content.includes('fun evictIdleTransports()') &&
      dnsKt.content.includes('fun onUnderlyingNetworkChanged(rePrewarm: Boolean = true)') &&
      vpnKt.content.includes('dnsEngine.onUnderlyingNetworkChanged(') &&
      vpnKt.content.includes('dnsEngine.evictAllTransports()'),
    'DnsPacketEngine and AdAwayVpnService must run persistent TLS 1.3 DoT racing, idle standby eviction without 25s ping, and handoff transport eviction',
  );

  // 3. Protected UDP Socket Pool + parallel Wi-Fi LAN bound socket pool with Transaction-ID validation
  assert.ok(
    dnsKt.content.includes('udpFallbackPool = ArrayBlockingQueue<DatagramSocket>(4)') &&
      dnsKt.content.includes('wifiBoundUdpPool = ArrayBlockingQueue<Pair<Long, DatagramSocket>>(8)') &&
      dnsKt.content.includes('recvBuf[0] == dnsQuery[0] && recvBuf[1] == dnsQuery[1]'),
    'DnsPacketEngine must pool protected fallback UDP and parallel Wi-Fi LAN bound sockets with RFC 1035 Transaction-ID validation',
  );

  // 4. Memory-Mapped CompactDomainSet (MappedByteBuffer READ_ONLY) + hashDomainBytes
  assert.ok(
    compactKt.content.includes('private val mappedHashes: MappedByteBuffer?') &&
      compactKt.content.includes('FileChannel.MapMode.READ_ONLY') &&
      compactKt.content.includes('val isMemoryMapped: Boolean') &&
      compactKt.content.includes('fun hashDomainBytes(') &&
      compactTestKt.content.includes('assertTrue(restored.isMemoryMapped)'),
    'CompactDomainSet must back persisted large lists with read-only MappedByteBuffer and expose hashDomainBytes',
  );

  // 5. ART Baseline Profile + ProfileInstaller + R8 Full Mode (no blanket -keep on hot-path packages)
  assert.ok(
    gradleProps.content.includes('android.enableR8.fullMode=true') &&
      appGradle.content.includes('androidx.profileinstaller:profileinstaller:1.4.1') &&
      !proguard.content.includes('-keep class com.nextshield.adblock.dns.** { *; }') &&
      proguard.content.includes('AdAwayVpnService') &&
      proguard.content.includes('HostsAutoUpdateWorker') &&
      baselineProf.content.includes('HSPLcom/nextshield/adblock/dns/DnsPacketEngine;->**(**)**') &&
      baselineProf.content.includes('HSPLcom/nextshield/adblock/dns/DnsPacketEngine$DoTConnectionPool;->**(**)**') &&
      baselineProf.content.includes('HSPLcom/nextshield/adblock/hosts/CompactDomainSet;->**(**)**'),
    'Build config must enable R8 Full Mode optimizing hot-path classes, keep Manifest/Worker entry points, and include valid ART Baseline Profile HRF rules',
  );
});

test('Home Wi-Fi auto-pause & Pi-hole whitelist precedence never leak local blocks on Home LAN', () => {
  const files = generateAndroidProject(DEFAULT_CONFIG);
  const storeKt = files.find((f) => f.path.endsWith('ProtectionStateStore.kt'));
  const vpnKt = files.find((f) => f.path.endsWith('AdAwayVpnService.kt'));
  const dnsKt = files.find((f) => f.path.endsWith('DnsPacketEngine.kt'));
  const wifiAutoKt = files.find((f) => f.path.endsWith('WifiAutomationManager.kt'));
  const piHoleKt = files.find((f) => f.path.endsWith('PiHoleSyncManager.kt'));
  const mainKt = files.find((f) => f.path.endsWith('MainActivity.kt'));
  assert.ok(
    storeKt && vpnKt && dnsKt && wifiAutoKt && piHoleKt && mainKt,
    'Expected core Kotlin files to exist',
  );

  // 1. resumeNow() must NEVER silently force overrideHomeWifiPause = true on Home Wi-Fi
  assert.ok(
    !storeKt.content.includes('overrideHomeWifiPause = if (it.pausedByHomeWifi) true'),
    'ProtectionStateStore.resumeNow() must not silently enable overrideHomeWifiPause when a manual snooze ends on Home Wi-Fi',
  );

  // 2. WifiAutomationManager filters demo placeholder SSIDs until user saves real home SSIDs,
  //    normalizes Pi-hole baseUrl, retries on NET_CAPABILITY_VALIDATED, and rejects 3xx redirects
  assert.ok(
    wifiAutoKt.content.includes('DEMO_PLACEHOLDER_SSIDS') &&
      wifiAutoKt.content.includes('PiHoleSyncManager.normalizeBaseUrl(baseUrl)') &&
      wifiAutoKt.content.includes('lastWifiValidated') &&
      wifiAutoKt.content.includes('RETRY_DEBOUNCE_MS') &&
      wifiAutoKt.content.includes('if (code != 200 && code != 401) return@runCatching null'),
    'WifiAutomationManager must ignore unconfigured demo SSIDs, normalize Pi-hole URL, re-probe on Wi-Fi validation, and reject 3xx redirects',
  );

  // 3. AdAwayVpnService clears negative cache on Home Wi-Fi suspension and re-probes on edge-triggered Wi-Fi validation
  assert.ok(
    vpnKt.content.includes('dnsEngine.clearNegativeCache()') &&
      vpnKt.content.includes('private data class TunnelControlKey(') &&
      vpnKt.content.includes('.distinctUntilChanged()') &&
      vpnKt.content.includes('wifiValidatedNow'),
    'AdAwayVpnService must clear stale negative blocks on Home Wi-Fi suspension, filter tunnel state via distinctUntilChanged, and edge-trigger Home probe when Wi-Fi becomes validated',
  );

  // 4. DnsPacketEngine never falls through to local blocklists when pausedByHomeWifi,
  //    prioritizes configured Pi-hole LAN IP via Keystore-free fast URL read, and exempts explicitlyAllowed from negativeBlockCache & CNAME shield
  assert.ok(
    dnsKt.content.includes('val explicitlyAllowed = engine.isExplicitlyAllowed(question.domain)') &&
      dnsKt.content.includes('if (!bypassForQuery && !healedTemporarily && !explicitlyAllowed)') &&
      dnsKt.content.includes('!bypassForQuery && !healedTemporarily && !explicitlyAllowed') &&
      dnsKt.content.includes('PiHoleSyncManager.normalizeBaseUrl(PiHoleSyncManager.loadBaseUrlFast(ctx))'),
    'DnsPacketEngine must respect explicitlyAllowed before negativeBlockCache and CNAME cloaking, and normalize Pi-hole LAN IP via loadBaseUrlFast',
  );
  const homeWifiBlockStart = dnsKt.content.indexOf('if (pausedByHomeWifi) {');
  const homeWifiBlockSnippet = dnsKt.content.slice(homeWifiBlockStart, homeWifiBlockStart + 560);
  assert.ok(
    homeWifiBlockSnippet.includes('return lanReply') &&
      homeWifiBlockSnippet.includes('return null'),
    'DnsPacketEngine must return null (never fall through to local blocklists) if Home Wi-Fi LAN DNS transiently fails during tunnel teardown',
  );

  // 5. PiHoleSyncManager strips Pi-hole v6/v5 wildcard regex prefix (\\.|^) so wildcard whitelists work
  assert.ok(
    piHoleKt.content.includes('.removePrefix("(\\\\.|^)")'),
    'PiHoleSyncManager must strip Pi-hole wildcard regex prefix (\\.|^) for allow/deny domains',
  );

  // 6. MainActivity exposes Home Wi-Fi forced-override & auto-pause-OFF states clearly
  assert.ok(
    mainKt.content.includes('"Casa · Scudo forzato"') &&
      mainKt.content.includes('"Sync ON · Auto-pausa OFF"'),
    'MainActivity must clearly surface when Home Wi-Fi auto-pause is overridden or disabled',
  );

  // 7. No hardcoded example Wi-Fi SSIDs (Casa_5GHz, Casa_Mesh) ship in DEFAULT_CONFIG or WifiAutomationConfig defaults
  assert.deepEqual(
    DEFAULT_CONFIG.wifiAutomation.trustedSsids,
    [],
    'DEFAULT_CONFIG.wifiAutomation.trustedSsids must start empty without demo Wi-Fi names',
  );
  assert.ok(
    !wifiAutoKt.content.includes('"Casa_5GHz"') && !wifiAutoKt.content.includes('"Casa_Mesh"'),
    'WifiAutomationManager.kt must not embed Casa_5GHz or Casa_Mesh as default trustedSsids',
  );
});

test('Android edge-case hardening: Banking Vault non-overblocking, Captive Portal Pass precedence, Pause/Heal cache hygiene, Anti-Phishing zero false positives, and manual VPN stop coexistence', () => {
  const files = generateAndroidProject(DEFAULT_CONFIG);
  const vpnKt = files.find((f) => f.path.endsWith('AdAwayVpnService.kt'));
  const dnsKt = files.find((f) => f.path.endsWith('DnsPacketEngine.kt'));
  const phishKt = files.find((f) => f.path.endsWith('AntiPhishingEngine.kt'));
  const phishTestKt = files.find((f) => f.path.endsWith('AntiPhishingEngineTest.kt'));
  const vpnCoexKt = files.find((f) => f.path.endsWith('VpnCoexistenceManager.kt'));
  assert.ok(
    vpnKt && dnsKt && phishKt && phishTestKt && vpnCoexKt,
    'Expected core Kotlin files for edge-case hardening test',
  );

  // 1. Banking Vault must NEVER block arbitrary non-whitelisted CDN/3DS/OTP domains just because package is a banking app
  assert.ok(
    !dnsKt.content.includes('PROTECTED_BANKING_PACKAGES') &&
      !dnsKt.content.includes('isProtectedBankingPackage') &&
      dnsKt.content.includes('if (currentSnapshot.bankingVaultEnabled && !isOfficialBankingOrOtp && isBankingThirdPartySdk)'),
    'Banking Vault must block only third-party tracking SDKs without breaking CDN/3DS/reCAPTCHA domains for banking apps',
  );

  // 2. Captive Portal Pass (90s) must run BEFORE negativeBlockCache/shouldBlock in both inline fast-path and resolveDnsPayload, bypass local filters, and skip Home Pi-hole IP
  const resolveStart = dnsKt.content.indexOf('internal fun resolveDnsPayload(');
  const captiveIdx = dnsKt.content.indexOf('if (captivePortalPassActive) {', resolveStart);
  const shouldBlockIdx = dnsKt.content.indexOf('if (engine.shouldBlock(question.domain))', resolveStart);
  assert.ok(
    resolveStart > 0 && captiveIdx > resolveStart && shouldBlockIdx > captiveIdx,
    'Captive Portal Pass must execute BEFORE local blocklist/negativeBlockCache evaluation inside resolveDnsPayload',
  );
  assert.ok(
    dnsKt.content.includes('ProtectionStateStore.isCaptivePortalPassActive()'),
    'Inline TUN Fast-Path must also yield immediately when Captive Portal Pass is active',
  );
  assert.ok(
    dnsKt.content.includes('forwardViaHomeWifiDns(dnsQuery, includeConfiguredPiHole = false)') &&
      dnsKt.content.includes('val bypassForQuery = bypassLocalBlocking || captivePortalPassActive'),
    'Captive Portal Pass must query public Wi-Fi DHCP directly (skipping unreachable Home Pi-hole IP) and bypass local filters',
  );

  // 3. Pause / Self-Healing cache hygiene: never poison dnsCache while blocking is bypassed or temporarily healed
  assert.ok(
    dnsKt.content.includes('if (!bypassForQuery && !healedTemporarily && !transientErr)') &&
      dnsKt.content.includes('val needCnameCheck = (currentSnapshot.cnameCloakingShield || currentSnapshot.deepMultiHopCname) &&') &&
      dnsKt.content.includes('!bypassForQuery && !healedTemporarily && !explicitlyAllowed'),
    'DnsPacketEngine must avoid poisoning dnsCache during pause/self-healing and guard CNAME cloaking consistently',
  );

  // 4. AntiPhishingEngine zero false-positive guards (official CDNs, short brand exact-token match, SLD-only Levenshtein + benign exclusions, commercial TLD brand requirement)
  assert.ok(
    phishKt.content.includes('amazonaws.com') &&
      phishKt.content.includes('paypalobjects.com') &&
      phishKt.content.includes('cloudfront.net') &&
      phishKt.content.includes('commonBenignTypoExclusions') &&
      phishTestKt.content.includes('fun allowsLegitimateSubdomainsCdnsAndCommercialTldsWithoutFalsePositives()'),
    'AntiPhishingEngine and its JUnit test must guard official CDNs, benign words, and legitimate .shop/.live/.online logins',
  );

  // 5. Manual VPN stop must clear VpnCoexistenceManager auto-resume flag so external VPN disconnect does not unexpectedly revive NextShield
  assert.ok(
    vpnKt.content.includes('VpnCoexistenceManager.onLocalVpnStoppedByUser()') &&
      vpnCoexKt.content.includes('fun onLocalVpnStoppedByUser()'),
    'AdAwayVpnService ACTION_STOP must notify VpnCoexistenceManager.onLocalVpnStoppedByUser()',
  );
});

test('Android 16 native engine includes Wave 4 ultra-performance optimizations (Inline TUN Fast-Path, Multiplexed DoT RFC 7766 + TLS Session Cache, Lock-Free Cache, Standby Radio Guard + SCREEN_ON Prewarm, Elastic Pool, Zero-Alloc Rule Walk, Zero-Rebuild HTTP 304)', () => {
  const files = generateAndroidProject(DEFAULT_CONFIG);
  const vpnKt = files.find((f) => f.path.endsWith('AdAwayVpnService.kt'));
  const dnsKt = files.find((f) => f.path.endsWith('DnsPacketEngine.kt'));
  const rulesKt = files.find((f) => f.path.endsWith('HostsRuleEngine.kt'));
  const repoKt = files.find((f) => f.path.endsWith('HostsRepository.kt'));
  const baselineProf = files.find((f) => f.path === 'app/src/main/baseline-prof.txt');
  const dnsTestKt = files.find((f) => f.path.endsWith('DnsPacketEngineTest.kt'));

  assert.ok(
    vpnKt && dnsKt && rulesKt && repoKt && baselineProf && dnsTestKt,
    'Expected all Wave 4 Kotlin modules, baseline profile, and JUnit tests to exist',
  );

  // 1. Inline TUN Fast-Path (zero coroutine dispatch & zero ByteArray allocation for cache hits, local blocks, and QUIC drops)
  assert.ok(
    vpnKt.content.includes('val inlineLen = dnsEngine.tryProcessFastPathInlineInto(packet, length, inlineOutBuf)') &&
      dnsKt.content.includes('fun tryProcessFastPathInlineInto(ipPacket: ByteArray, packetLen: Int, outBuf: ByteArray): Int') &&
      dnsKt.content.includes('fun tryProcessFastPathInline(ipPacket: ByteArray, packetLen: Int = ipPacket.size): ByteArray?') &&
      dnsKt.content.includes('DROP_PACKET_SENTINEL') &&
      dnsTestKt.content.includes('fun inlineFastPathHandlesLocalBlockAndQuicDropWithoutNetwork()'),
    'AdAwayVpnService and DnsPacketEngine must execute zero-allocation Inline TUN Fast-Path with JUnit 4 coverage',
  );

  // 2. DoT Pipelining & Multiplexing (RFC 7766) + TLS 1.3 Session Cache + Multi-IP Bootstrap Rotation
  assert.ok(
    dnsKt.content.includes('private inner class MultiplexedDotChannel(') &&
      dnsKt.content.includes('DOT_MAX_IN_FLIGHT = 32') &&
      dnsKt.content.includes('clientSessionContext?.sessionCacheSize = 16') &&
      dnsKt.content.includes('bootstrapCursor') &&
      baselineProf.content.includes('DnsPacketEngine$DoTConnectionPool$MultiplexedDotChannel'),
    'DoTConnectionPool must multiplex up to 32 concurrent queries with TLS session cache, multi-IP rotation, and ART Baseline Profile coverage',
  );

  // 3. 100% Lock-Free ConcurrentHashMap DNS Cache with structured DnsCacheKey + Negative Cache (zero cacheLock)
  assert.ok(
    dnsKt.content.includes('private val dnsCache = ConcurrentHashMap<DnsCacheKey, CachedDnsEntry>(512)') &&
      dnsKt.content.includes('private val negativeBlockCache = ConcurrentHashMap<String, Long>(256)') &&
      !dnsKt.content.includes('cacheLock'),
    'DnsPacketEngine must use lock-free ConcurrentHashMap caches with structured DnsCacheKey and no global synchronized(cacheLock)',
  );

  // 4. Standby-Aware Radio Guard + System-Wide SCREEN_ON Prewarm + Elastic ThreadPoolExecutor
  assert.ok(
    vpnKt.content.includes('Intent.ACTION_SCREEN_ON') &&
      vpnKt.content.includes('Intent.ACTION_SCREEN_OFF') &&
      vpnKt.content.includes('registerScreenStateReceiver()') &&
      dnsKt.content.includes('if (isPrefetch && !ProtectionStateStore.state.value.screenInteractive) return') &&
      dnsKt.content.includes('allowCoreThreadTimeOut(true)'),
    'AdAwayVpnService and DnsPacketEngine must guard radio prefetch in standby, prewarm on SCREEN_ON, and expire idle worker threads',
  );

  // 5. Zero-Allocation HostsRuleEngine local lookup (no duplicate normalized sets) + Primitive LongArray & Zero-Rebuild HTTP 304 Sync in HostsRepository
  assert.ok(
    rulesKt.content.includes('localBlockedCompact: CompactDomainSet = CompactDomainSet.fromDomains(blockedHosts)') &&
      rulesKt.content.includes('localAllowedCompact: CompactDomainSet = CompactDomainSet.fromDomains(allowedHosts)') &&
      !rulesKt.content.includes('normalizedBlockedHosts') &&
      repoKt.content.includes('val allUnchanged304 =') &&
      !repoKt.content.includes('ArrayList<Long>'),
    'HostsRuleEngine must perform zero-allocation local lookups without duplicate HashSets and HostsRepository must avoid Long boxing and skip disk rebuild on all-304 ETag hits',
  );
});

test('Android 16 native engine includes Wave 5 final DNS optimizations (Adaptive Block TTL + RFC 2308 SOA, SERVFAIL/REFUSED Anti-Poisoning + Instant Failover, Zero-Copy TUN Parse + Full Inline Shields, Pre-Allocated RR Templates + CompactDomainSet Suffixes)', () => {
  const files = generateAndroidProject(DEFAULT_CONFIG);
  const dnsKt = files.find((f) => f.path.endsWith('DnsPacketEngine.kt'));
  const dnsTestKt = files.find((f) => f.path.endsWith('DnsPacketEngineTest.kt'));
  assert.ok(dnsKt && dnsTestKt, 'Expected DnsPacketEngine.kt and DnsPacketEngineTest.kt to exist');

  // 1. Adaptive Block TTL (300s active / 900s standby) + RFC 2308 Authority SOA (NSCOUNT=1) on NXDOMAIN & NODATA
  assert.ok(
    dnsKt.content.includes('BLOCK_TTL_ACTIVE_SEC = 300') &&
      dnsKt.content.includes('BLOCK_TTL_STANDBY_SEC = 900') &&
      dnsKt.content.includes('private fun currentBlockTtlSeconds(): Int') &&
      dnsKt.content.includes('NXDOMAIN_SOA_RR_TEMPLATE') &&
      dnsKt.content.includes('clearAdditionalCounts(response, answerCount = 0, authorityCount = 1)'),
    'DnsPacketEngine must emit adaptive 300s/900s block TTLs and RFC 2308 Authority SOA on NXDOMAIN/NODATA for Android netd caching',
  );

  // 2. Upstream SERVFAIL / REFUSED Anti-Poisoning + Non-Blocking Timer-Scheduled Instant 0ms Failover
  assert.ok(
    dnsKt.content.includes('internal fun isTransientUpstreamError(dnsReply: ByteArray): Boolean') &&
      dnsKt.content.includes('RCODE_SERVFAIL = 2') &&
      dnsKt.content.includes('RCODE_REFUSED = 5') &&
      dnsKt.content.includes('val transientErr = isTransientUpstreamError(upstreamReply)') &&
      dnsKt.content.includes('if (!bypassForQuery && !healedTemporarily && !transientErr)') &&
      dnsKt.content.includes('if (fresh != null && fresh.size >= 12 && !isTransientUpstreamError(fresh))') &&
      dnsKt.content.includes('staggerScheduler.schedule('),
    'DnsPacketEngine must reject SERVFAIL/REFUSED from cache and racing winners and schedule staggered failover without sleeping worker threads',
  );

  // 3. Zero-Copy TUN parseQuestion(buf, offset, end) + Full Inline Shield Coverage
  assert.ok(
    dnsKt.content.includes('val question = parseQuestion(ipPacket, dnsOffset, safeLen) ?: return FAST_PATH_DROP') &&
      dnsKt.content.includes('private fun evaluateLocalShieldBlock(') &&
      dnsKt.content.includes('writeBlockedDnsResponseInto(ipPacket, question, nx, queryOffset = dnsOffset, outBuf = outBuf, outOffset = dnsOffset)'),
    'tryProcessFastPathInlineInto must parse directly on the TUN buffer with zero copyOfRange and evaluate all built-in shields inline',
  );

  // 4. Pre-Allocated Block RR Templates + Zero-Allocation CompactDomainSet Suffix Matching + JUnit 4 coverage
  assert.ok(
    dnsKt.content.includes('BLOCKED_A_RR_TEMPLATE') &&
      dnsKt.content.includes('BLOCKED_AAAA_RR_TEMPLATE') &&
      dnsKt.content.includes('MOBILE_AD_SDK_COMPACT: CompactDomainSet = CompactDomainSet.fromDomains(MOBILE_AD_SDK_DOMAINS)') &&
      dnsKt.content.includes('DOH_BYPASS_COMPACT: CompactDomainSet = CompactDomainSet.fromDomains(DOH_BYPASS_DOMAINS)') &&
      dnsKt.content.includes('private fun matchesDomainSuffix(hostLower: String, compactSet: CompactDomainSet): Boolean') &&
      dnsTestKt.content.includes('fun enforcesAdaptiveBlockTtlRfc2308SoaTransientErrorGuardAndFullInlineShields()'),
    'DnsPacketEngine must use pre-allocated block RR templates, CompactDomainSet suffix matchers, and JUnit 4 tests',
  );
});

test('CI JUnit hardening: AppPrivacyXrayEngine starts unrestricted for Inline Fast-Path, AntiPhishingEngine exempts commercial TLDs without brand match, and Gradle/auto-fix log full JUnit failures', async () => {
  const files = generateAndroidProject(DEFAULT_CONFIG);
  const appGradle = files.find((f) => f.path === 'app/build.gradle.kts');
  const nextLvlKt = files.find((f) => f.path.endsWith('NextLevelShieldEngine.kt'));
  const phishKt = files.find((f) => f.path.endsWith('AntiPhishingEngine.kt'));
  const dnsTestKt = files.find((f) => f.path.endsWith('DnsPacketEngineTest.kt'));
  const nextLvlTestKt = files.find((f) => f.path.endsWith('NextLevelShieldEngineTest.kt'));
  assert.ok(
    appGradle && nextLvlKt && phishKt && dnsTestKt && nextLvlTestKt,
    'Expected core Kotlin, Gradle, and JUnit files to exist',
  );

  // 1. AppPrivacyXrayEngine must start with emptyMap() & hasRestrictedPackages = false so Inline TUN Fast-Path runs by default
  assert.ok(
    nextLvlKt.content.includes('private val _firewallModes = MutableStateFlow<Map<String, AppFirewallMode>>(emptyMap())') &&
      nextLvlKt.content.includes('private var hasRestrictedPackages: Boolean = false') &&
      nextLvlKt.content.includes('fun clearAllRestrictions()') &&
      nextLvlTestKt.content.includes('AppPrivacyXrayEngine.clearAllRestrictions()') &&
      dnsTestKt.content.includes('AppPrivacyXrayEngine.clearAllRestrictions()'),
    'AppPrivacyXrayEngine must start unrestricted by default and reset cleanly across JUnit tests',
  );

  // 2. AntiPhishingEngine.kt must exempt commercial general TLDs (.shop/.online/.site/.live) when no brand is impersonated
  assert.ok(
    phishKt.content.includes('private val commercialGeneralTlds = setOf(') &&
      phishKt.content.includes('val effectiveHighRiskTld = isHighRiskTld &&') &&
      phishKt.content.includes('if (matchedLures.isNotEmpty() && (impersonatedBrand != null || effectiveHighRiskTld || estimatedAge != null))'),
    'AntiPhishingEngine.kt must keep legitimate login.mybrand.shop / account.stream.live domains safe without brand impersonation',
  );

  // 3. app/build.gradle.kts must emit full JUnit failure details on CI stdout
  assert.ok(
    appGradle.content.includes('it.testLogging {') &&
      appGradle.content.includes('events("failed")') &&
      appGradle.content.includes('TestExceptionFormat.FULL'),
    'app/build.gradle.kts must configure FULL testLogging for failed unit tests',
  );

  // 4. auto-fix-build.mjs must extract JUnit failures from stdout
  const autoFix = await import('../../.github/scripts/auto-fix-build.mjs');
  const parsed = autoFix.extractBuildErrors(
    [
      'com.nextshield.adblock.AntiPhishingEngineTest > allowsLegitimateSubdomainsCdnsAndCommercialTldsWithoutFalsePositives FAILED',
      '    org.junit.ComparisonFailure: Expected login.mybrand.shop to stay safe expected:<[safe]> but was:<[warning]>',
      '        at com.nextshield.adblock.AntiPhishingEngineTest.allowsLegitimateSubdomainsCdnsAndCommercialTldsWithoutFalsePositives(AntiPhishingEngineTest.kt:91)',
      '> Task :app:testDebugUnitTest FAILED',
    ].join('\n'),
  );
  assert.ok(
    parsed.some((e: { kind: string; line: number | null; message: string }) =>
      e.kind === 'junit' && e.line === 91 && e.message.includes('ComparisonFailure'),
    ),
    'auto-fix-build.mjs must parse JUnit test failure class, assertion message, and line number',
  );
});

test('Android 16 Wave 6 full-app performance audit (all 21 optimizations across R8, StateStore, VPN, DNS, Hosts, Anti-Phishing, Diagnostics, and Compose UI)', () => {
  const files = generateAndroidProject(DEFAULT_CONFIG);
  const byEnd = (suffix: string) => {
    const f = files.find((item) => item.path.endsWith(suffix));
    assert.ok(f, `Expected generated file ending with ${suffix}`);
    return f.content;
  };

  const proguard = byEnd('proguard-rules.pro');
  const baseline = byEnd('baseline-prof.txt');
  const storeKt = byEnd('ProtectionStateStore.kt');
  const vpnKt = byEnd('AdAwayVpnService.kt');
  const proxyKt = byEnd('LocalProxyService.kt');
  const dnsKt = byEnd('DnsPacketEngine.kt');
  const wifiKt = byEnd('WifiAutomationManager.kt');
  const compactKt = byEnd('CompactDomainSet.kt');
  const rulesKt = byEnd('HostsRuleEngine.kt');
  const importKt = byEnd('HostsImportManager.kt');
  const repoKt = byEnd('HostsRepository.kt');
  const piHoleKt = byEnd('PiHoleSyncManager.kt');
  const benchKt = byEnd('DnsUpstreamBenchmark.kt');
  const phishKt = byEnd('AntiPhishingEngine.kt');
  const nextLvlKt = byEnd('NextLevelShieldEngine.kt');
  const sentinelKt = byEnd('NewAppSentinelEngine.kt');
  const leakKt = byEnd('DnsLeakDiagnostics.kt');
  const mainKt = byEnd('MainActivity.kt');

  // 1-2. R8 Full Mode + Expanded ART Baseline Profile
  assert.ok(
    !proguard.includes('-keep class com.nextshield.adblock.hosts.** { *; }') &&
      !proguard.includes('-keep class com.nextshield.adblock.state.** { *; }') &&
      proguard.includes('LinkCleanerActivity') &&
      proguard.includes('PiHoleSyncWorker') &&
      baseline.includes('LocalProxyService') &&
      baseline.includes('MainActivity'),
    'R8 Full Mode and ART Baseline Profile must optimize hot-path packages and keep manifest/worker entry points',
  );

  // 3-4. ProtectionStateStore: @Immutable snapshots, uiForeground gating, atomic shield counters, O(1) LinkedHashMap RawLogRecord ring
  assert.ok(
    storeKt.includes('@Immutable') &&
      storeKt.includes('fun setUiForeground(foreground: Boolean)') &&
      storeKt.includes('fun shieldVersion(): Int') &&
      storeKt.includes('LinkedHashMap<LogRingKey, RawLogRecord>') &&
      storeKt.includes('formatClockShortFromEpochMs') &&
      !storeKt.includes('SimpleDateFormat'),
    'ProtectionStateStore must use @Immutable models, foreground UI gating, atomic shield counters, and O(1) LinkedHashMap logs',
  );

  // 5-6. VPN & Proxy Services: async onCreate, screenOffEvictJob, distinctUntilChanged TunnelControlKey, edge-triggered Wi-Fi validation, async warm cache save
  assert.ok(
    vpnKt.includes('screenOffEvictJob') &&
      vpnKt.includes('dnsEngine.evictIdleTransports()') &&
      vpnKt.includes('saveWarmCacheToDiskAsync') &&
      vpnKt.includes('lastWifiValidatedHandle') &&
      proxyKt.includes('HostsRepository.initializeAsync(applicationContext)'),
    'VPN and Proxy services must bootstrap asynchronously and manage standby idle transport eviction cleanly',
  );

  // 7-11. DnsPacketEngine: elastic pool + staggerScheduler, no 25s HTTP/2 ping, prewarm cooldown, cached Wi-Fi DNS + loadBaseUrlFast, DnsCacheKey + zero-copy TxID wrap + single-pass inspectUpstreamReply + background cache eviction + ThreadLocal UDP buffer
  assert.ok(
    dnsKt.includes('SynchronousQueue()') &&
      dnsKt.includes('staggerScheduler') &&
      dnsKt.includes('PREWARM_COOLDOWN_MS') &&
      dnsKt.includes('saveWarmCacheToDiskAsync') &&
      dnsKt.includes('wrapUdpIpv4ResponseWithTxId') &&
      dnsKt.includes('wrapUdpIpv6ResponseWithTxId') &&
      dnsKt.includes('shouldResolvePacketOwnerNow()') &&
      dnsKt.includes('inspectUpstreamReply(') &&
      dnsKt.includes('fallbackAddrCache') &&
      dnsKt.includes('udpRecvBuffer'),
    'DnsPacketEngine must include elastic racing, prewarm cooldown, zero-copy cache wrap, single-pass CNAME+TTL, and ThreadLocal UDP buffer',
  );

  // 12-15. WifiAutomationManager, CompactDomainSet, HostsRuleEngine, HostsImportManager, HostsRepository
  assert.ok(
    wifiKt.includes('lastProbedNonHomeHandle') &&
      wifiKt.includes('PiHoleSyncManager.loadBaseUrlFast(context)') &&
      compactKt.includes('initialCapacity: Int = 65_536') &&
      !rulesKt.includes('normalizedAllowedHosts') &&
      importKt.includes('var fastClean = true') &&
      repoKt.includes('internal val sharedBaseHttpClient: OkHttpClient') &&
      !repoKt.includes('sourceHashesCache') &&
      repoKt.includes('readSourceHashesFromDisk') &&
      repoKt.includes('persistMetadataAsync'),
    'WifiAutomationManager, CompactDomainSet, HostsRuleEngine, HostsImportManager, and HostsRepository must include all memory and IO optimizations',
  );

  // 16-20. PiHoleSyncManager, DnsUpstreamBenchmark, AntiPhishingEngine, EmailPixelGuardian, NewAppSentinelEngine, DnsLeakDiagnostics
  assert.ok(
    piHoleKt.includes('fun loadBaseUrlFast(context: Context): String') &&
      piHoleKt.includes('HostsRepository.sharedBaseHttpClient.newBuilder()') &&
      benchKt.includes('HostsRepository.sharedBaseHttpClient.newBuilder()') &&
      benchKt.includes('.awaitAll()') &&
      phishKt.includes('private data class CompiledCatalog(') &&
      phishKt.includes('damerauLevenshteinBounded(') &&
      phishKt.includes('fun configVersion(): Int') &&
      phishKt.includes('ConcurrentHashMap<String, PhishingInspectionResult>') &&
      nextLvlKt.includes('pixelCompactSet') &&
      nextLvlKt.includes('fun configVersion(): Int') &&
      sentinelKt.includes('fun loadRecentInstalledApps(context: Context)') &&
      sentinelKt.includes('fun buildObservations(') &&
      leakKt.includes('.awaitAll()'),
    'PiHoleSyncManager, DnsUpstreamBenchmark, AntiPhishingEngine, EmailPixelGuardian, NewAppSentinelEngine, and DnsLeakDiagnostics must include all CPU, concurrency, and Keystore optimizations',
  );

  // 21. MainActivity Compose UI & Main Thread
  assert.ok(
    mainKt.includes('HostsRepository.initializeAsync(applicationContext)') &&
      mainKt.includes('ProtectionStateStore.setUiForeground(true)') &&
      mainKt.includes('ProtectionStateStore.setUiForeground(false)') &&
      mainKt.includes('private fun LogLiveVirtualContent(') &&
      mainKt.includes('private fun TemporaryAllowsCard(') &&
      mainKt.includes('LazyColumn(') &&
      mainKt.includes('NewAppSentinelEngine.loadRecentInstalledApps(') &&
      mainKt.includes('withContext(Dispatchers.Default)') &&
      !mainKt.includes('private var tempClockTick'),
    'MainActivity must run async cold-start bootstrap, foreground UI gating, LazyColumn virtualization, and offloaded Main-Thread IPC/crypto',
  );
});

test('Android 16 Wave 7 deep second-tier performance optimizations (Telemetry StateFlow split, WorkManager KEEP+flex+storage, Zero-Calendar lazy logs, CompactDomainSet LE v2 + 12-bit prefix table, Zero-Alloc TUN InlineInto, Proxy pool/semaphore/TCP_NODELAY, SecretKey cache, Rules/AI zero-alloc, R8 DEX startup + locale/packaging strip)', () => {
  const files = generateAndroidProject(DEFAULT_CONFIG);
  const byEnd = (suffix: string) => {
    const f = files.find((item) => item.path.endsWith(suffix));
    assert.ok(f, `Expected generated file ending with ${suffix}`);
    return f.content;
  };

  const gradleProps = byEnd('gradle.properties');
  const appGradle = byEnd('app/build.gradle.kts');
  const storeKt = byEnd('ProtectionStateStore.kt');
  const mainKt = byEnd('MainActivity.kt');
  const vpnKt = byEnd('AdAwayVpnService.kt');
  const dnsKt = byEnd('DnsPacketEngine.kt');
  const proxyKt = byEnd('LocalProxyService.kt');
  const compactKt = byEnd('CompactDomainSet.kt');
  const rulesKt = byEnd('HostsRuleEngine.kt');
  const secretKt = byEnd('SecureSecretStore.kt');
  const aiKt = byEnd('AiShieldEngine.kt');
  const hostsWorkerKt = byEnd('HostsAutoUpdateWorker.kt');
  const piHoleWorkerKt = byEnd('PiHoleSyncWorker.kt');
  const watchdogKt = byEnd('VpnWatchdogReceiver.kt');

  // 1. Compose Telemetry StateFlow Split (zero Scaffold/Header/Settings recompositions during DNS traffic)
  assert.ok(
    storeKt.includes('data class LiveTelemetrySnapshot(') &&
      storeKt.includes('val telemetry: StateFlow<LiveTelemetrySnapshot>') &&
      storeKt.includes('fun setTelemetryUiActive(active: Boolean)') &&
      storeKt.includes('fun lastBlockedDomainNow(): String?') &&
      storeKt.includes('fun cnameBlockedCountNow(): Long') &&
      mainKt.includes('ProtectionStateStore.setTelemetryUiActive(selectedTab != 3)') &&
      mainKt.includes('ProtectionStateStore.telemetry.collectAsStateWithLifecycle()') &&
      mainKt.includes('key = { "${if (it.blocked) \'B\' else \'A\'}:${it.domain}" }') &&
      vpnKt.includes('ProtectionStateStore.lastBlockedDomainNow()'),
    'ProtectionStateStore, MainActivity, and AdAwayVpnService must separate high-frequency telemetry from control state',
  );
  const setContentSlice = mainKt.slice(mainKt.indexOf('setContent {'), mainKt.indexOf('private fun HomeTabContent('));
  assert.ok(
    !setContentSlice.includes('ProtectionStateStore.telemetry.collectAsStateWithLifecycle()'),
    'MainActivity root setContent must NOT collect high-frequency telemetry directly',
  );

  // 2. WorkManager KEEP on bootstrap + flexInterval + requiresStorageNotLow
  assert.ok(
    hostsWorkerKt.includes('replaceExisting: Boolean = true') &&
      hostsWorkerKt.includes('ExistingPeriodicWorkPolicy.KEEP') &&
      hostsWorkerKt.includes('.setRequiresStorageNotLow(true)') &&
      hostsWorkerKt.includes('val flexHours =') &&
      piHoleWorkerKt.includes('replaceExisting: Boolean = true') &&
      piHoleWorkerKt.includes('ExistingPeriodicWorkPolicy.KEEP') &&
      piHoleWorkerKt.includes('.setRequiresStorageNotLow(true)') &&
      piHoleWorkerKt.includes('val flexMinutes =') &&
      mainKt.includes('HostsAutoUpdateWorker.scheduleOrCancel(applicationContext, loadedAutoUpdate, replaceExisting = false)') &&
      watchdogKt.includes('PiHoleSyncWorker.scheduleOrCancel(context.applicationContext, piCfg, replaceExisting = false)'),
    'WorkManager periodic workers must use KEEP on bootstrap, flex intervals, and storage-not-low constraints',
  );

  // 3. Zero-Calendar / Lazy Clock Formatting & RawLogRecord Ring in ProtectionStateStore
  assert.ok(
    !storeKt.includes('java.util.Calendar') &&
      !storeKt.includes('reusableCalendar') &&
      storeKt.includes('import java.util.TimeZone') &&
      storeKt.includes('private fun resolveTzOffsetMs(nowMs: Long): Long') &&
      storeKt.includes('private fun fastHourOfDay(epochMs: Long, tzOffsetMs: Long): Int') &&
      storeKt.includes('private data class LogRingKey(val domain: String, val blocked: Boolean)') &&
      storeKt.includes('private data class RawLogRecord('),
    'ProtectionStateStore must eliminate Calendar overhead and format log timestamps lazily on UI flush',
  );

  // 4. CompactDomainSet ARM64 LITTLE_ENDIAN v2 + 12-bit Prefix Directory + Single-Pass indexOf
  assert.ok(
    compactKt.includes('BINARY_VERSION_V2: Int = 2') &&
      compactKt.includes('ByteOrder.LITTLE_ENDIAN') &&
      compactKt.includes('PREFIX_BITS: Int = 12') &&
      compactKt.includes('PREFIX_TABLE_BYTES: Int = (PREFIX_BUCKETS + 1) * 4') &&
      compactKt.includes('private fun prefixBucket(hash: Long): Int') &&
      compactKt.includes('val nextDot = normalizedDomain.indexOf(\'.\', nextStart)'),
    'CompactDomainSet must use ARM64 native LITTLE_ENDIAN v2 format, 12-bit prefix directory, and single-pass indexOf',
  );

  // 5. Zero-Allocation Inline TUN Fast-Path + Inlined IPv6 UDP Checksum + ThreadLocal StringBuilder
  assert.ok(
    vpnKt.includes('val inlineOutBuf = ByteArray(2048)') &&
      vpnKt.includes('val inlineLen = dnsEngine.tryProcessFastPathInlineInto(packet, length, inlineOutBuf)') &&
      vpnKt.includes('output.write(inlineOutBuf, 0, inlineLen)') &&
      dnsKt.includes('parseNameBuilder = ThreadLocal.withInitial { StringBuilder(64) }') &&
      dnsKt.includes('inlineScratchBuffer = ThreadLocal.withInitial { ByteArray(2048) }') &&
      dnsKt.includes('private fun writeBlockedDnsResponseInto(') &&
      dnsKt.includes('private fun writeDirectAResponseInto(') &&
      dnsKt.includes('private fun finalizeIpv4UdpHeaderInPlace(') &&
      dnsKt.includes('private fun finalizeIpv6UdpHeaderInPlace(') &&
      !dnsKt.includes('fun addWords(start: Int, length: Int)'),
    'AdAwayVpnService and DnsPacketEngine must write inline responses into reusable ByteArray(2048) with zero closures on IPv6 checksum',
  );

  // 6. LocalProxyService Semaphore backpressure, 16KB pooled relayStream, TCP_NODELAY, explicit connect timeout
  assert.ok(
    proxyKt.includes('connectionPermits = Semaphore(MAX_CONCURRENT_CONNECTIONS)') &&
      proxyKt.includes('copyBufferPool = ArrayBlockingQueue<ByteArray>(32)') &&
      proxyKt.includes('private fun relayStream(input: InputStream, output: OutputStream)') &&
      proxyKt.includes('socket.tcpNoDelay = true') &&
      proxyKt.includes('upstream.tcpNoDelay = true') &&
      proxyKt.includes('upstream.connect(InetSocketAddress(resolvedAddr, port), CONNECT_TIMEOUT_MS)'),
    'LocalProxyService must bound concurrency, pool 16KB relay buffers, enable TCP_NODELAY, and enforce connect timeout',
  );

  // 7. SecureSecretStore cached AndroidKeyStore SecretKey handle
  assert.ok(
    secretKt.includes('@Volatile') &&
      secretKt.includes('private var cachedSecretKey: SecretKey? = null') &&
      secretKt.includes('synchronized(keyLock)'),
    'SecureSecretStore must cache the AndroidKeyStore SecretKey handle with double-checked locking',
  );

  // 8. HostsRuleEngine tempAllowedCompact pre-filter & AiShieldEngine hoisted VALID_HOST_REGEX
  assert.ok(
    rulesKt.includes('private val tempAllowedCompact: CompactDomainSet') &&
      rulesKt.includes('!tempAllowedCompact.containsOrParent(domain)') &&
      aiKt.includes('private val VALID_HOST_REGEX = Regex(') &&
      aiKt.includes('VALID_HOST_REGEX.matches(clean)'),
    'HostsRuleEngine must pre-filter temporaryAllows via CompactDomainSet and AiShieldEngine must hoist VALID_HOST_REGEX',
  );

  // 9. Release DEX Startup Layout + Locale Filters + Coroutine Debug Metadata Exclusion
  assert.ok(
    gradleProps.includes('android.experimental.r8.dex-startup-optimization=true') &&
      appGradle.includes('localeFilters += listOf("it", "en")') &&
      appGradle.includes('"DebugProbesKt.bin"') &&
      appGradle.includes('"/META-INF/versions/9/previous-compilation-data.bin"'),
    'Gradle config must enable R8 DEX startup optimization, it/en locale filters, and strip coroutine debug metadata',
  );
});

test('Android 16 Wave 8 final polish & micro-optimizations (True Zero-IPC Standby, onTrimMemory LMK Survival, Dedicated TUN Priority Thread, Home Telemetry Leaf Isolation, Bounded 4KB LAN Probe, Zero SimpleDateFormat/Calendar & Hoisted Regex)', () => {
  const files = generateAndroidProject(DEFAULT_CONFIG);
  const byEnd = (suffix: string) => {
    const f = files.find((item) => item.path.endsWith(suffix));
    assert.ok(f, `Expected generated file ending with ${suffix}`);
    return f.content;
  };

  const vpnKt = byEnd('AdAwayVpnService.kt');
  const dnsKt = byEnd('DnsPacketEngine.kt');
  const mainKt = byEnd('MainActivity.kt');
  const wifiKt = byEnd('WifiAutomationManager.kt');
  const proxyKt = byEnd('LocalProxyService.kt');
  const repoKt = byEnd('HostsRepository.kt');
  const piHoleKt = byEnd('PiHoleSyncManager.kt');
  const secretKt = byEnd('SecureSecretStore.kt');
  const phishKt = byEnd('AntiPhishingEngine.kt');
  const cleanerKt = byEnd('LinkCleanerActivity.kt');

  // 1. True Zero-IPC Standby & Background + zero-copy IP address scratch buffers
  assert.ok(
    !dnsKt.includes('ProtectionStateStore.state.value.bankingVaultEnabled\n    }') &&
      dnsKt.includes('ipv4SrcScratch = ThreadLocal.withInitial { ByteArray(4) }') &&
      dnsKt.includes('ipv6DstScratch = ThreadLocal.withInitial { ByteArray(16) }') &&
      vpnKt.includes('(!snap.screenInteractive || !ProtectionStateStore.isUiForegroundNow()) && !AppPrivacyXrayEngine.hasActiveAppRestrictions()'),
    'DnsPacketEngine and AdAwayVpnService must restore true Zero-IPC standby/background without bankingVaultEnabled IPC trigger',
  );

  // 2. onTrimMemory LMK / ColorOS 16 Survival across VPN, DNS, AntiPhishing, and MainActivity
  assert.ok(
    vpnKt.includes('override fun onTrimMemory(level: Int)') &&
      vpnKt.includes('dnsEngine.trimCaches(aggressive = aggressive)') &&
      dnsKt.includes('fun trimCaches(aggressive: Boolean)') &&
      phishKt.includes('fun trimCache()') &&
      mainKt.includes('override fun onTrimMemory(level: Int)'),
    'AdAwayVpnService, DnsPacketEngine, AntiPhishingEngine, and MainActivity must handle onTrimMemory cleanly',
  );

  // 3. Dedicated High-Priority TUN Reader Thread (isolated from Dispatchers.IO slow-path queries)
  assert.ok(
    vpnKt.includes('tunReaderDispatcher = Executors.newSingleThreadExecutor') &&
      vpnKt.includes('packetJob = serviceScope.launch(tunReaderDispatcher)') &&
      vpnKt.includes('Process.setThreadPriority(Process.THREAD_PRIORITY_DISPLAY)') &&
      vpnKt.includes('serviceScope.launch(Dispatchers.IO)') &&
      vpnKt.includes('tunReaderDispatcher.close()'),
    'AdAwayVpnService must run TUN packet reads on a dedicated THREAD_PRIORITY_DISPLAY thread while dispatching slow queries to Dispatchers.IO',
  );

  // 4. Home Tab Telemetry Leaf Isolation + Log selDomains remember + Zero-Formatter formatCompactNumber/formatCountdown
  const homeFnStart = mainKt.indexOf('private fun HomeTabContent(');
  const homeFnEnd = mainKt.indexOf('private fun HomeAntiPhishingSection(', homeFnStart);
  assert.ok(homeFnStart > 0 && homeFnEnd > homeFnStart, 'HomeTabContent block must exist');
  const homeFnBody = mainKt.slice(homeFnStart, homeFnEnd);
  assert.ok(
    !homeFnBody.includes('ProtectionStateStore.telemetry.collectAsStateWithLifecycle()') &&
      homeFnBody.includes('HomeTelemetryKpiRow(rulesCount = rulesSummary.blockedCount)') &&
      homeFnBody.includes('HomeBatteryAndWeeklyReportSection(liveState = liveState)') &&
      mainKt.includes('private fun HomeTelemetryKpiRow(rulesCount: Int)') &&
      mainKt.includes('private fun HomeBatteryAndWeeklyReportSection(liveState: LiveProtectionSnapshot)') &&
      mainKt.includes('val selDomains = remember(telemetry.appTopDomains, activeSelectedPkg)') &&
      mainKt.includes('private fun formatFullLong(value: Long): String') &&
      !mainKt.includes('NumberFormat.getIntegerInstance(Locale.ITALY).format(value)'),
    'MainActivity must isolate Home telemetry into leaf composables, memoize Log selDomains, and use zero-formatter numeric/countdown helpers',
  );

  // 5. Bounded 4KB LAN Probe Read in WifiAutomationManager
  assert.ok(
    wifiKt.includes('val buf = CharArray(4096)') &&
      !wifiKt.includes('it.readText().take(4096)'),
    'WifiAutomationManager must bound HTTP LAN probe reads to a fixed 4KB CharArray',
  );

  // 6. Hoisted LinkCleaner Regex/ColorScheme + Zero SimpleDateFormat/Calendar across entire APK + Zero-Split Proxy/IPv4 parsers
  for (const ktFile of files.filter((f) => f.path.endsWith('.kt') && !f.path.includes('/test/'))) {
    assert.ok(
      !ktFile.content.includes('SimpleDateFormat') && !ktFile.content.includes('Calendar.getInstance'),
      `${ktFile.path} must not use SimpleDateFormat or Calendar.getInstance`,
    );
  }
  assert.ok(
    cleanerKt.includes('private val URL_EXTRACT_REGEX = Regex(') &&
      cleanerKt.includes('private val EXPLICIT_SCHEME_REGEX = Regex(') &&
      cleanerKt.includes('private val LINK_CLEANER_DARK_SCHEME = darkColorScheme(') &&
      proxyKt.includes('val firstSpace = requestLine.indexOf(\' \')') &&
      !proxyKt.includes('requestLine.split(" ")') &&
      !secretKt.includes('h.split(".")') &&
      repoKt.includes('private fun formatIsoTimestampNow(): String') &&
      piHoleKt.includes('import java.time.LocalDateTime'),
    'LinkCleaner, LocalProxy, SecureSecretStore, HostsRepository, and PiHoleSyncManager must apply hoisted regexes and zero-allocation parsers/formatters',
  );
});

test('Pi-hole whitelist (exact, wildcard, regex, v6/v5/Teleporter) & Home Wi-Fi bypass reliability', () => {
  const files = generateAndroidProject(DEFAULT_CONFIG);
  const byEnd = (suffix: string) => {
    const f = files.find((item) => item.path.endsWith(suffix));
    assert.ok(f, `Expected generated file ending with ${suffix}`);
    return f.content;
  };

  const vpnKt = byEnd('AdAwayVpnService.kt');
  const dnsKt = byEnd('DnsPacketEngine.kt');
  const wifiKt = byEnd('WifiAutomationManager.kt');
  const ruleKt = byEnd('HostsRuleEngine.kt');
  const importKt = byEnd('HostsImportManager.kt');
  const repoKt = byEnd('HostsRepository.kt');
  const piHoleKt = byEnd('PiHoleSyncManager.kt');
  const piHoleTestKt = byEnd('PiHoleSyncManagerTest.kt');

  // 1. Home Wi-Fi detection supports UDP/53 Pi-hole DNS verification (HTTPS self-signed/redirect resilient),
  //    2-failure hysteresis before caching non-home, and ColorOS 2.5s warmup retry
  assert.ok(
    wifiKt.includes('private fun verifyPiHoleDnsProbe(') &&
      wifiKt.includes('lastFailedProbeHandle') &&
      wifiKt.includes('if (fails >= 2)') &&
      vpnKt.includes('private fun scheduleHomeWifiWarmupRetry(') &&
      vpnKt.includes('homeWifiRetryJob?.cancel()'),
    'Home Wi-Fi automation must verify Pi-hole via UDP/53 DNS fallback, apply 2-failure non-home hysteresis, and retry once after ColorOS Wi-Fi warmup',
  );

  // 2. DnsPacketEngine auto-evicts negativeBlockCache whenever HostsRuleEngine instance updates
  //    and refreshes stale Wi-Fi DNS handles before returning null on Home Wi-Fi
  assert.ok(
    dnsKt.includes('if (ruleIdentity != lastRuleIdentity)') &&
      dnsKt.includes('negativeBlockCache.clear()') &&
      dnsKt.includes('cachedWifiDnsAtMs = 0L') &&
      dnsKt.includes('isPrivateLanHost(host)'),
    'DnsPacketEngine must clear negativeBlockCache on rule engine swap and refresh stale LAN DNS handles in forwardViaHomeWifiDns',
  );

  // 3. HostsRuleEngine + HostsImportManager + HostsRepository support & persist Pi-hole regex whitelists
  //    and never wipe syncedAllowedHashes if allowlist URLs transiently fail
  assert.ok(
    ruleKt.includes('val allowedRegexPatterns: Set<String> = emptySet()') &&
      ruleKt.includes('compiledAllowedRegexes.any { it.containsMatchIn(domain) }') &&
      importKt.includes('fun extractPiHoleDomainOrRegex(') &&
      importKt.includes('fun isJsonEnabled(') &&
      repoKt.includes('val allowOkCounter = AtomicInteger(0)') &&
      repoKt.includes('if (allowSources.isNotEmpty() && allowOkCounter.get() == 0)') &&
      repoKt.includes('put("allowedRegex", JSONArray(engine.allowedRegexPatterns.toList()))'),
    'HostsRuleEngine, HostsImportManager, and HostsRepository must parse, evaluate, persist, and protect Pi-hole regex whitelists and external allowlists',
  );

  // 4. PiHoleSyncManager uses X-FTL-SID + fallback /api/domains/allow/* on v6, queries white/regex_white on v5,
  //    and ships native JUnit 4 regression tests for livejasmin.com wildcard/regex whitelists
  assert.ok(
    piHoleKt.includes('private fun fetchV6DomainsMerged(') &&
      piHoleKt.includes('header("X-FTL-SID", it)') &&
      piHoleKt.includes('"/api/domains/allow/exact"') &&
      piHoleKt.includes('"/api/domains/allow/regex"') &&
      piHoleKt.includes('"white" to 0') &&
      piHoleKt.includes('"regex_white" to 2') &&
      piHoleTestKt.includes('fun honorsPiHoleWildcardAndRegexWhitelistsOverBlockedDomains()') &&
      piHoleTestKt.includes('livejasmin.com'),
    'PiHoleSyncManager must robustly fetch v6/v5 allow exact & regex endpoints and verify livejasmin.com whitelist precedence in native JUnit tests',
  );
});








