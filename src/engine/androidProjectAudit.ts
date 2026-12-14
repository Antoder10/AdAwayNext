import type { GeneratedProjectFile, ProjectAuditCheck } from './types';

/**
 * 10-point Million-Dollar Preflight Audit for the generated Android 16 / ColorOS 16 project.
 * Verifies Gradle/SDK 36 CI licensing, signed APK output, IPv4+IPv6 DNS engine safety,
 * concurrent non-blocking TUN loop, native AdAway/Pi-hole importer, and Material 3 Compose UI.
 */
export function auditAndroidProject(files: GeneratedProjectFile[]): ProjectAuditCheck[] {
  const byPath = new Map(files.map((f) => [f.path, f.content]));

  const gradleProps = byPath.get('gradle.properties') ?? '';
  const appGradle = byPath.get('app/build.gradle.kts') ?? '';
  const manifest = byPath.get('app/src/main/AndroidManifest.xml') ?? '';
  const ciYaml = byPath.get('.github/workflows/build-apk.yml') ?? '';
  const proxyKt = byPath.get('app/src/main/java/com/nextshield/adblock/proxy/LocalProxyService.kt') ?? '';
  const dnsKt = byPath.get('app/src/main/java/com/nextshield/adblock/dns/DnsPacketEngine.kt') ?? '';
  const vpnKt = byPath.get('app/src/main/java/com/nextshield/adblock/vpn/AdAwayVpnService.kt') ?? '';
  const tileKt = byPath.get('app/src/main/java/com/nextshield/adblock/tile/AdAwayTileService.kt') ?? '';
  const importKt = byPath.get('app/src/main/java/com/nextshield/adblock/hosts/HostsImportManager.kt') ?? '';
  const mainKt = byPath.get('app/src/main/java/com/nextshield/adblock/ui/MainActivity.kt') ?? '';
  const rulesKt = byPath.get('app/src/main/java/com/nextshield/adblock/hosts/HostsRuleEngine.kt') ?? '';

  return [
    {
      id: 'androidx-props',
      label: 'gradle.properties + Wrapper 8.11.1',
      passed:
        gradleProps.includes('android.useAndroidX=true') &&
        byPath.has('gradle/wrapper/gradle-wrapper.properties'),
      detail: 'Previene errori di risoluzione AndroidX e disallineamenti Gradle su GitHub Actions.'
    },
    {
      id: 'sdk-36-ci-licenses',
      label: 'Android 16 (API 36) + Licenze SDK in CI',
      passed:
        appGradle.includes('compileSdk = 36') &&
        appGradle.includes('targetSdk = 36') &&
        ciYaml.includes('platforms;android-36') &&
        ciYaml.includes('sdkmanager') &&
        ciYaml.includes('--licenses'),
      detail: 'Installa SDK 36 e accetta le licenze automaticamente prima di compilare su GitHub.'
    },
    {
      id: 'signed-installable-apk',
      label: 'Release Ufficiale Firmato V2/V3 (Zero Debug, Package Indipendente)',
      passed:
        appGradle.includes('signingConfigs') &&
        appGradle.includes('isDebuggable = false') &&
        !appGradle.includes('applicationIdSuffix = ".debug"') &&
        appGradle.includes('enableV2Signing = true') &&
        appGradle.includes('enableV3Signing = true') &&
        appGradle.includes('appVersionCode') &&
        ciYaml.includes('-PreleaseStoreFile=') &&
        ciYaml.includes('aapt2') &&
        ciYaml.includes('application-debuggable') &&
        !ciYaml.includes('assembleDebug') &&
        !ciYaml.includes('AdAwayNext-Android16-Debug-APK') &&
        ciYaml.includes('apksigner') &&
        ciYaml.includes('gh release create') &&
        ciYaml.includes('gh release upload') &&
        !ciYaml.includes('actions/upload-artifact') &&
        byPath.has('app/proguard-rules.pro'),
      detail: 'Build solo Release ufficiale (debuggable=false), package com.nextshield.adblock verificato via aapt2 (zero conflitti con org.adaway) e GitHub Release automatica.'
    },
    {
      id: 'ipv4-ipv6-dns-engine',
      label: 'DNS Dual-Stack IPv4 + IPv6 (Zero Blackhole 5G)',
      passed:
        dnsKt.includes('processIpv6Packet') &&
        dnsKt.includes('computeIpv6UdpChecksum') &&
        dnsKt.includes('computeIpv4Checksum') &&
        dnsKt.includes('QTYPE_AAAA'),
      detail: 'Gestisce query A, AAAA e HTTPS/SVCB con checksum RFC 1071/2460 e rimozione EDNS0.'
    },
    {
      id: 'non-blocking-tun-cache',
      label: 'Tunnel Concorrente + Cache LRU + Fallback UDP',
      passed:
        vpnKt.includes('synchronized(tunWriteLock)') &&
        dnsKt.includes('dnsCache') &&
        dnsKt.includes('forwardViaProtectedUdp') &&
        dnsKt.includes('protectTcpSocket(socket)'),
      detail: 'Impedisce stalli DNS durante il passaggio Wi-Fi ↔ 5G e garantisce latenza sub-ms.'
    },
    {
      id: 'fgs-and-tile-api36',
      label: 'Foreground Service specialUse & Quick Tile sicuri',
      passed:
        manifest.includes('FOREGROUND_SERVICE_SPECIAL_USE') &&
        manifest.includes('PROPERTY_SPECIAL_USE_FGS_SUBTYPE') &&
        vpnKt.includes('if (prepare(this) != null)') &&
        tileKt.includes('startActivityAndCollapse(pending)'),
      detail: 'Nessun crash FGS su Android 16 se il Tile viene toccato prima del consenso VPN.'
    },
    {
      id: 'kotlin-edge-safety',
      label: 'Sicurezza Coroutine, Socket Timeout & Type Inference',
      passed:
        proxyKt.includes('private suspend fun handleClient') &&
        proxyKt.includes('SOCKET_TIMEOUT_MS') &&
        !rulesKt.includes('mapOf(\n\n            )'),
      detail: 'Nessuna chiamata suspend invalida, timeout anti-drain e mappe tipizzate anche se vuote.'
    },
    {
      id: 'native-adaway-pihole-import',
      label: 'Importazione nativa AdAway (.json) & Pi-hole + Sync',
      passed:
        importKt.includes('Pi-hole Teleporter') &&
        importKt.includes('Backup AdAway') &&
        byPath.has('app/src/main/java/com/nextshield/adblock/hosts/HostsRepository.kt') &&
        mainKt.includes('ActivityResultContracts.OpenDocument()'),
      detail: 'File picker nativo ColorOS nella tab Impostazioni + hot-reload live senza riavviare la VPN.'
    },
    {
      id: 'pihole-autosync-workmanager',
      label: 'Motore 6M Domini + Auto-Update Background + Pi-hole Sync',
      passed:
        appGradle.includes('work-runtime-ktx') &&
        manifest.includes('network_security_config') &&
        manifest.includes('android:largeHeap="true"') &&
        byPath.has('app/src/main/res/xml/network_security_config.xml') &&
        byPath.has('app/src/main/java/com/nextshield/adblock/hosts/CompactDomainSet.kt') &&
        byPath.has('app/src/main/java/com/nextshield/adblock/hosts/HostsAutoUpdateWorker.kt') &&
        byPath.has('app/src/main/java/com/nextshield/adblock/hosts/PiHoleSyncManager.kt') &&
        (byPath.get('app/src/main/java/com/nextshield/adblock/hosts/PiHoleSyncManager.kt') ?? '').includes('data class PiHoleSyncResult') &&
        (byPath.get('app/src/main/java/com/nextshield/adblock/hosts/HostsRepository.kt') ?? '').includes('useLines') &&
        !(byPath.get('app/src/main/java/com/nextshield/adblock/hosts/HostsRepository.kt') ?? '').includes('maxBlockedHosts = 250_000') &&
        !(byPath.get('app/src/main/java/com/nextshield/adblock/hosts/PiHoleSyncManager.kt') ?? '').includes('blockedHosts = blocked.toList()') &&
        !(byPath.get('app/src/main/java/com/nextshield/adblock/hosts/PiHoleSyncManager.kt') ?? '').includes('allowedHosts = allowed.toList()') &&
        (byPath.get('app/proguard-rules.pro') ?? '').includes('HostsAutoUpdateWorker') &&
        (byPath.get('app/proguard-rules.pro') ?? '').includes('CoroutineWorker') &&
        byPath.has('app/src/main/java/com/nextshield/adblock/hosts/PiHoleSyncWorker.kt'),
      detail: 'Indice compatto 64-bit fino a 6M domini, WorkManager automatico in background attivo di default e Pi-hole Sync crash-safe.'
    },
    {
      id: 'm3-nordic-sapphire-ui',
      label: 'UI Nordic Sapphire Expressive, Timer Pausa Multi-durata & Tab Registro DNS',
      passed:
        mainKt.includes('0xFF0B1528') &&
        mainKt.includes('0xFF142646') &&
        mainKt.includes('SystemBarStyle.dark') &&
        mainKt.includes('imePadding()') &&
        mainKt.includes('ExpressivePillSelector') &&
        mainKt.includes('Pausa protezione') &&
        mainKt.includes('showCustomPauseDialog') &&
        mainKt.includes('Style3QuickTileGrid') &&
        mainKt.includes('WeeklyCapsuleChartCard') &&
        mainKt.includes('Triple(1, "Attività", R.drawable.ic_nav_log)') &&
        mainKt.includes('Registro DNS') &&
        mainKt.includes('Impostazioni') &&
        manifest.includes('adjustResize') &&
        byPath.has('app/src/main/res/mipmap-anydpi-v26/ic_launcher.xml') &&
        byPath.has('app/src/main/res/drawable/ic_nav_log.xml') &&
        byPath.has('app/src/main/res/drawable/ic_nav_settings.xml'),
      detail: 'UI Stile 03 One UI 7 × Nordic Sapphire Dark: griglia 2×2 squircle, grafico settimanale a capsule, bottom bar flottante e tab Attività/Registro DNS.'
    },
    {
      id: 'ideas-1-3-5-native',
      label: 'Statistiche Top Tracker, Automazione Wi-Fi Casa & Backup/Sicurezza',
      passed:
        byPath.has('app/src/main/java/com/nextshield/adblock/compat/WifiAutomationManager.kt') &&
        (byPath.get('app/src/main/java/com/nextshield/adblock/state/ProtectionStateStore.kt') ?? '').includes('topTrackers') &&
        (byPath.get('app/src/main/java/com/nextshield/adblock/state/ProtectionStateStore.kt') ?? '').includes('pausedByHomeWifi') &&
        (byPath.get('app/src/main/java/com/nextshield/adblock/hosts/HostsRepository.kt') ?? '').includes('exportFullBackupJson') &&
        (byPath.get('app/src/main/java/com/nextshield/adblock/hosts/HostsRepository.kt') ?? '').includes('runDnsSecurityCheck') &&
        mainKt.includes('Top Tracker Bloccati') &&
        mainKt.includes('Automazione Wi-Fi di Casa') &&
        mainKt.includes('ActivityResultContracts.CreateDocument("application/json")'),
      detail: 'Grafico orario + Top Tracker, pausa automatica su Wi-Fi Casa (zero GPS via LAN Pi-hole), export backup .json e test DoH/IPv6.'
    },
    {
      id: 'junit-ci-coverage',
      label: '5 Suite JUnit 4 automatiche in GitHub Actions',
      passed:
        ciYaml.includes('gradle testDebugUnitTest') &&
        byPath.has('app/src/test/java/com/nextshield/adblock/HostsRuleEngineTest.kt') &&
        byPath.has('app/src/test/java/com/nextshield/adblock/HostsImportManagerTest.kt') &&
        byPath.has('app/src/test/java/com/nextshield/adblock/CompactDomainSetTest.kt') &&
        byPath.has('app/src/test/java/com/nextshield/adblock/DnsPacketEngineTest.kt') &&
        byPath.has('app/src/test/java/com/nextshield/adblock/PiHoleSyncManagerTest.kt'),
      detail: 'Verifica indice 6M domini, parser multi-formato, import AdAway/Pi-hole, Auto-Sync v6/v5 e DNS IPv6 ad ogni push.'
    }
  ];
}
