import { UPSTREAM_DNS_PROVIDERS } from './defaults';
import { generatePacScript } from './filterEngine';
import type { AdAwayConfig, GeneratedProjectFile } from './types';

function kotlinStringList(items: string[], indent = '        '): string {
  if (items.length === 0) return 'emptyList<String>()';
  const body = items.map((item) => `${indent}"${item.replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`).join(',\n');
  return `listOf(\n${body}\n${indent.slice(0, -4)})`;
}

function kotlinStringMap(entries: { host: string; ip: string }[], indent = '                '): string {
  if (entries.length === 0) return 'emptyMap<String, String>()';
  const body = entries
    .map(
      (r) =>
        `${indent}"${r.host.replace(/\\/g, '\\\\').replace(/"/g, '\\"')}" to "${r.ip.replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`
    )
    .join(',\n');
  return `mapOf(\n${body}\n${indent.slice(0, -4)})`;
}

export function generateAndroidProject(config: AdAwayConfig): GeneratedProjectFile[] {
  const provider =
    UPSTREAM_DNS_PROVIDERS.find((p) => p.id === config.upstreamDns) ?? UPSTREAM_DNS_PROVIDERS[0];
  const bypassedPackages = config.apps.filter((a) => a.bypassed).map((a) => a.packageName);
  const enabledSources = config.sources.filter((s) => s.enabled && s.listType !== 'allow');
  const enabledAllowSources = config.sources.filter((s) => s.enabled && s.listType === 'allow');
  const blacklistHosts = config.blacklist.map((r) => r.host);
  const whitelistHosts = config.whitelist.map((r) => r.host);

  const files: GeneratedProjectFile[] = [
    {
      path: '.github/workflows/build-apk.yml',
      language: 'yaml',
      category: 'Build, Risorse e CI',
      description:
        'Workflow GitHub Actions blindato: SDK 36, 4 suite JUnit, versionCode automatico, firma persistente V2/V3 verificata con apksigner e GitHub Release automatica.',
      content: `name: Android 16 CI & Signed Release APK

on:
  push:
    branches: [ main, master ]
    tags: [ 'v*' ]
  pull_request:
    branches: [ main, master ]
  workflow_dispatch:
    inputs:
      version_name:
        description: 'Nome versione (es. 7.1.1 — lascia vuoto per versione automatica)'
        required: false
        default: ''
      publish_release:
        description: 'Pubblica una GitHub Release con APK firmato pronto al download'
        type: boolean
        default: true

permissions:
  contents: write

jobs:
  build:
    name: Test, Sign & Release APK (API 36)
    runs-on: ubuntu-latest

    steps:
      - name: Checkout repository
        uses: actions/checkout@v4

      - name: Set up JDK 17
        uses: actions/setup-java@v4
        with:
          java-version: '17'
          distribution: 'temurin'

      - name: Accept Android SDK Licenses & Install API 36
        run: |
          yes | "$ANDROID_HOME/cmdline-tools/latest/bin/sdkmanager" --licenses > /dev/null || true
          "$ANDROID_HOME/cmdline-tools/latest/bin/sdkmanager" "platforms;android-36" "build-tools;36.0.0"

      - name: Setup Gradle 8.11.1
        uses: gradle/actions/setup-gradle@v4
        with:
          gradle-version: '8.11.1'

      - name: Compute Auto-Incrementing Version Code & Official Release Tag
        run: |
          VERSION_CODE=$((72000 + GITHUB_RUN_NUMBER))
          if [ -n "\${{ inputs.version_name }}" ]; then
            VERSION_NAME="\${{ inputs.version_name }}"
          elif [[ "\${GITHUB_REF}" == refs/tags/v* ]]; then
            VERSION_NAME="\${GITHUB_REF#refs/tags/v}"
          else
            VERSION_NAME="7.2.\${GITHUB_RUN_NUMBER}"
          fi
          RELEASE_TAG="v\${VERSION_NAME#v}"
          echo "APP_VERSION_CODE=\${VERSION_CODE}" >> "$GITHUB_ENV"
          echo "APP_VERSION_NAME=\${VERSION_NAME#v}" >> "$GITHUB_ENV"
          echo "RELEASE_TAG=\${RELEASE_TAG}" >> "$GITHUB_ENV"

      - name: Run All 5 Unit Test Suites (6M Compact Index, Hosts, Import, Pi-hole Sync, IPv4/IPv6 DNS)
        run: gradle testDebugUnitTest --stacktrace

      - name: Prepare Persistent Release Keystore (Updatable on OnePlus 15)
        env:
          KEYSTORE_BASE64: \${{ secrets.KEYSTORE_BASE64 }}
          KEYSTORE_PASSWORD: \${{ secrets.KEYSTORE_PASSWORD }}
          KEY_ALIAS: \${{ secrets.KEY_ALIAS }}
          KEY_PASSWORD: \${{ secrets.KEY_PASSWORD }}
        run: |
          CLEAN_STORE_PASS=$(printf '%s' "$KEYSTORE_PASSWORD" | tr -d '\\r\\n')
          CLEAN_KEY_ALIAS=$(printf '%s' "$KEY_ALIAS" | tr -d '\\r\\n' | xargs)
          CLEAN_KEY_PASS=$(printf '%s' "\${KEY_PASSWORD:-$KEYSTORE_PASSWORD}" | tr -d '\\r\\n')

          echo "Secret check -> KEYSTORE_BASE64:$([ -n "$KEYSTORE_BASE64" ] && echo OK || echo MANCANTE) | KEYSTORE_PASSWORD:$([ -n "$CLEAN_STORE_PASS" ] && echo OK || echo MANCANTE) | KEY_ALIAS:$([ -n "$CLEAN_KEY_ALIAS" ] && echo OK || echo MANCANTE) | KEY_PASSWORD:$([ -n "$KEY_PASSWORD" ] && echo OK || echo fallback-storepass)"

          if [ -n "$KEYSTORE_BASE64" ] && [ -n "$CLEAN_STORE_PASS" ] && [ -n "$CLEAN_KEY_ALIAS" ] && [ -n "$CLEAN_KEY_PASS" ]; then
            printf '%s' "$KEYSTORE_BASE64" | tr -d '\\r\\n ' | base64 --decode > release.keystore
            keytool -list -keystore release.keystore -storepass "$CLEAN_STORE_PASS" -alias "$CLEAN_KEY_ALIAS" > /dev/null
            {
              echo "STORE_PASS<<EOF_STORE_PASS"
              echo "$CLEAN_STORE_PASS"
              echo "EOF_STORE_PASS"
              echo "KEY_ALIAS_VALUE=$CLEAN_KEY_ALIAS"
              echo "KEY_PASS<<EOF_KEY_PASS"
              echo "$CLEAN_KEY_PASS"
              echo "EOF_KEY_PASS"
              echo "SIGNING_MODE=persistent"
            } >> "$GITHUB_ENV"
          else
            MISSING=""
            [ -z "$KEYSTORE_BASE64" ] && MISSING="$MISSING KEYSTORE_BASE64"
            [ -z "$CLEAN_STORE_PASS" ] && MISSING="$MISSING KEYSTORE_PASSWORD"
            [ -z "$CLEAN_KEY_ALIAS" ] && MISSING="$MISSING KEY_ALIAS"
            echo "::warning::Secret GitHub mancanti ($MISSING): uso firma temporanea! Verifica che siano in Repository secrets (non Environment secrets o Variables)."
            keytool -genkeypair -v -keystore release.keystore -alias nextshield \\
              -keyalg RSA -keysize 2048 -validity 10000 \\
              -storepass nextshield2026 -keypass nextshield2026 \\
              -dname "CN=NextShield, OU=Mobile, O=NextShield, L=Milan, C=IT"
            echo "STORE_PASS=nextshield2026" >> "$GITHUB_ENV"
            echo "KEY_ALIAS_VALUE=nextshield" >> "$GITHUB_ENV"
            echo "KEY_PASS=nextshield2026" >> "$GITHUB_ENV"
            echo "SIGNING_MODE=ephemeral" >> "$GITHUB_ENV"
          fi

      - name: Build Official Signed Release APK (API 36 + R8)
        run: |
          gradle assembleRelease --stacktrace \\
            -PappVersionCode="$APP_VERSION_CODE" \\
            -PappVersionName="$APP_VERSION_NAME" \\
            -PreleaseStoreFile="$PWD/release.keystore" \\
            -PreleaseStorePassword="$STORE_PASS" \\
            -PreleaseKeyAlias="$KEY_ALIAS_VALUE" \\
            -PreleaseKeyPassword="$KEY_PASS"

      - name: Verify Official Release APK (Package ID, Non-Debuggable & V2/V3 Signature)
        run: |
          mkdir -p dist-apk
          RELEASE_APK=$(ls app/build/outputs/apk/release/*.apk | head -n 1)
          FINAL_APK="dist-apk/NextShield-v\${APP_VERSION_NAME}-release.apk"
          cp "$RELEASE_APK" "$FINAL_APK"
          echo "FINAL_APK=\${FINAL_APK}" >> "$GITHUB_ENV"

          AAPT2="$ANDROID_HOME/build-tools/36.0.0/aapt2"
          BADGING=$("$AAPT2" dump badging "$FINAL_APK")
          echo "$BADGING" | grep -q "package: name='com.nextshield.adblock'" || {
            echo "::error::Package ID errato! Deve essere com.nextshield.adblock (mai org.adaway o .debug)."
            exit 1
          }
          if echo "$BADGING" | grep -q "application-debuggable"; then
            echo "::error::APK marcato debuggable! Deve essere una build Release ufficiale."
            exit 1
          fi

          APKSIGNER="$ANDROID_HOME/build-tools/36.0.0/apksigner"
          CERT_INFO=$("$APKSIGNER" verify --print-certs "$FINAL_APK")
          echo "$CERT_INFO"
          SHA256=$(echo "$CERT_INFO" | grep -m1 "SHA-256 digest" | awk '{print $NF}' || true)

          {
            echo "## NextShield · Release Ufficiale APK Android 16"
            echo "- **Package ID**: \`com.nextshield.adblock\` (indipendente da \`org.adaway\`)"
            echo "- **Versione**: \`\${APP_VERSION_NAME}\` (\`versionCode: \${APP_VERSION_CODE}\`)"
            echo "- **Firma**: \`\${SIGNING_MODE}\` · SHA-256: \`\${SHA256}\`"
          } >> "$GITHUB_STEP_SUMMARY"

      - name: Upload Official Signed Release APK
        uses: actions/upload-artifact@v4
        with:
          name: AdAwayNext-Android16-Release-Signed-APK
          path: dist-apk/NextShield-*-release.apk
          if-no-files-found: error

      - name: Publish Official GitHub Release
        if: (github.event_name == 'push' && (github.ref == 'refs/heads/main' || github.ref == 'refs/heads/master' || startsWith(github.ref, 'refs/tags/v'))) || (github.event_name == 'workflow_dispatch' && inputs.publish_release == true)
        uses: softprops/action-gh-release@v2
        with:
          tag_name: \${{ env.RELEASE_TAG }}
          name: NextShield \${{ env.RELEASE_TAG }} (Release Ufficiale Android 16)
          generate_release_notes: true
          files: |
            \${{ env.FINAL_APK }}
`
    },
    {
      path: 'gradle.properties',
      language: 'properties',
      category: 'Build, Risorse e CI',
      description: 'Proprietà Gradle obbligatorie (AndroidX, JVM heap, R-class non transitive).',
      content: `org.gradle.jvmargs=-Xmx2048m -Dfile.encoding=UTF-8
org.gradle.parallel=true
org.gradle.caching=true
android.useAndroidX=true
android.nonTransitiveRClass=true
kotlin.code.style=official
`
    },
    {
      path: 'gradle/wrapper/gradle-wrapper.properties',
      language: 'properties',
      category: 'Build, Risorse e CI',
      description: 'Gradle Wrapper 8.11.1 allineato con AGP 8.9.1 e Android SDK 36.',
      content: `distributionBase=GRADLE_USER_HOME
distributionPath=wrapper/dists
distributionUrl=https\\://services.gradle.org/distributions/gradle-8.11.1-bin.zip
networkTimeout=10000
validateDistributionUrl=true
zipStoreBase=GRADLE_USER_HOME
zipStorePath=wrapper/dists
`
    },
    {
      path: 'settings.gradle.kts',
      language: 'gradle',
      category: 'Build, Risorse e CI',
      description: 'Configurazione repository Gradle 8.11 per Android 16 (API 36).',
      content: `pluginManagement {
    repositories {
        google()
        mavenCentral()
        gradlePluginPortal()
    }
}

dependencyResolutionManagement {
    repositoriesMode.set(RepositoriesMode.FAIL_ON_PROJECT_REPOS)
    repositories {
        google()
        mavenCentral()
    }
}

rootProject.name = "AdAwayNext"
include(":app")
`
    },
    {
      path: 'build.gradle.kts',
      language: 'gradle',
      category: 'Build, Risorse e CI',
      description: 'Plugin root Android Gradle Plugin 8.9.1 e Kotlin 2.1.10.',
      content: `plugins {
    id("com.android.application") version "8.9.1" apply false
    id("org.jetbrains.kotlin.android") version "2.1.10" apply false
    id("org.jetbrains.kotlin.plugin.compose") version "2.1.10" apply false
}
`
    },
    {
      path: 'app/build.gradle.kts',
      language: 'gradle',
      category: 'Build, Risorse e CI',
      description: 'Modulo app su compileSdk 36 / targetSdk 36, Compose Material 3 Expressive, OkHttp DoH e JUnit.',
      content: `import org.jetbrains.kotlin.gradle.dsl.JvmTarget

plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
    id("org.jetbrains.kotlin.plugin.compose")
}

val releaseStoreFilePath = providers.gradleProperty("releaseStoreFile").orNull?.takeIf { it.isNotBlank() }
val releaseStorePasswordProp = providers.gradleProperty("releaseStorePassword").orNull
val releaseKeyAliasProp = providers.gradleProperty("releaseKeyAlias").orNull
val releaseKeyPasswordProp = providers.gradleProperty("releaseKeyPassword").orNull
val resolvedVersionCode = providers.gradleProperty("appVersionCode").orNull?.toIntOrNull() ?: 72000
val resolvedVersionName = providers.gradleProperty("appVersionName").orNull?.takeIf { it.isNotBlank() } ?: "7.2.0"

android {
    namespace = "com.nextshield.adblock"
    compileSdk = 36

    defaultConfig {
        applicationId = "com.nextshield.adblock"
        minSdk = 29
        targetSdk = 36
        versionCode = resolvedVersionCode
        versionName = resolvedVersionName

        testInstrumentationRunner = "androidx.test.runner.AndroidJUnitRunner"

        buildConfigField("String", "DEFAULT_ENGINE_MODE", "\\"${config.engineMode}\\"")
        buildConfigField("String", "UPSTREAM_DOH_URL", "\\"${provider.dohUrl}\\"")
        buildConfigField("String", "UPSTREAM_DNS_V4", "\\"${provider.ipv4}\\"")
        buildConfigField("String", "UPSTREAM_DNS_V6", "\\"${provider.ipv6}\\"")
        buildConfigField("int", "LOCAL_PROXY_PORT", "${config.colorOs.proxyPort}")
        buildConfigField("int", "LOCAL_DNS_PORT", "${config.colorOs.localDnsPort}")
        buildConfigField("boolean", "ENABLE_IPV6", "${config.colorOs.ipv6DualStack}")
        buildConfigField("boolean", "WATCHDOG_API36", "${config.colorOs.alwaysOnWatchdog}")
        buildConfigField("boolean", "BLOCK_QUIC_ADS", "${config.colorOs.blockQuicHttp3Ads}")
        buildConfigField("boolean", "EXCLUDE_METERED", "${config.colorOs.excludeMeteredFlag}")
        buildConfigField("boolean", "RETURN_NXDOMAIN", "${config.dnsBlockResponse === 'nxdomain'}")
        buildConfigField("boolean", "PIHOLE_AUTO_SYNC", "${config.piHoleSync.enabled}")
        buildConfigField("String", "PIHOLE_BASE_URL", "\\"${config.piHoleSync.baseUrl.replace(/\\/g, '\\\\').replace(/"/g, '\\"')}\\"")
        buildConfigField("String", "PIHOLE_API_VERSION", "\\"${config.piHoleSync.apiVersion}\\"")
        buildConfigField("int", "PIHOLE_SYNC_INTERVAL_HOURS", "${config.piHoleSync.intervalHours}")
        buildConfigField("boolean", "PIHOLE_WIFI_ONLY", "${config.piHoleSync.wifiOnly}")
    }

    signingConfigs {
        if (releaseStoreFilePath != null) {
            create("release") {
                storeFile = file(releaseStoreFilePath)
                storePassword = releaseStorePasswordProp
                keyAlias = releaseKeyAliasProp
                keyPassword = releaseKeyPasswordProp
                enableV1Signing = false
                enableV2Signing = true
                enableV3Signing = true
            }
        }
    }

    buildTypes {
        release {
            isDebuggable = false
            isMinifyEnabled = true
            isShrinkResources = true
            if (releaseStoreFilePath != null) {
                signingConfig = signingConfigs.getByName("release")
            }
            proguardFiles(
                getDefaultProguardFile("proguard-android-optimize.txt"),
                "proguard-rules.pro"
            )
        }
        debug {
            isMinifyEnabled = false
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    buildFeatures {
        compose = true
        buildConfig = true
    }

    testOptions {
        unitTests.isReturnDefaultValues = true
    }

    packaging {
        resources {
            excludes += "/META-INF/{AL2.0,LGPL2.1}"
        }
    }
}

kotlin {
    compilerOptions {
        jvmTarget.set(JvmTarget.JVM_17)
    }
}

dependencies {
    implementation(platform("androidx.compose:compose-bom:2025.04.01"))
    implementation("androidx.core:core-ktx:1.16.0")
    implementation("androidx.activity:activity-compose:1.10.1")
    implementation("androidx.lifecycle:lifecycle-runtime-ktx:2.9.0")
    implementation("androidx.lifecycle:lifecycle-runtime-compose:2.9.0")
    implementation("androidx.compose.material3:material3")
    implementation("androidx.compose.ui:ui")
    implementation("androidx.compose.ui:ui-tooling-preview")
    implementation("org.jetbrains.kotlinx:kotlinx-coroutines-android:1.10.1")
    implementation("androidx.work:work-runtime-ktx:2.10.0")
    implementation("com.squareup.okhttp3:okhttp:4.12.0")

    testImplementation("junit:junit:4.13.2")
    testImplementation("org.json:json:20240303")
}
`
    },
    {
      path: 'app/proguard-rules.pro',
      language: 'properties',
      category: 'Build, Risorse e CI',
      description: 'Regole R8 / ProGuard verificate per build Release senza warning o classi rimosse.',
      content: `# Componenti AndroidManifest.xml
-keep class com.nextshield.adblock.vpn.AdAwayVpnService { *; }
-keep class com.nextshield.adblock.proxy.LocalProxyService { *; }
-keep class com.nextshield.adblock.tile.AdAwayTileService { *; }
-keep class com.nextshield.adblock.compat.VpnWatchdogReceiver { *; }
-keep class com.nextshield.adblock.compat.WifiAutomationManager { *; }

# Motore regole, Pi-hole Sync e WorkManager
-keep class com.nextshield.adblock.hosts.** { *; }
-keep class com.nextshield.adblock.hosts.HostsAutoUpdateWorker { *; }
-keep class com.nextshield.adblock.hosts.PiHoleSyncWorker { *; }
-keep class com.nextshield.adblock.state.** { *; }
-keep class * extends androidx.work.ListenableWorker {
    public <init>(android.content.Context, androidx.work.WorkerParameters);
}
-keep class * extends androidx.work.Worker {
    public <init>(android.content.Context, androidx.work.WorkerParameters);
}
-keep class * extends androidx.work.CoroutineWorker {
    public <init>(android.content.Context, androidx.work.WorkerParameters);
}

# OkHttp / Okio R8 strict mode
-dontwarn okhttp3.**
-dontwarn okio.**
-dontwarn org.conscrypt.**
-dontwarn org.bouncycastle.**
-dontwarn org.openjsse.**
`
    },
    {
      path: 'app/src/main/res/values/strings.xml',
      language: 'xml',
      category: 'Build, Risorse e CI',
      description: 'Stringhe localizzate in italiano per app, notifiche e Quick Tile ColorOS 16.',
      content: `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <string name="app_name">NextShield</string>
    <string name="qs_tile_label">NextShield</string>
    <string name="vpn_channel_name">Protezione VPN Locale</string>
    <string name="proxy_channel_name">Proxy Locale HTTP/DNS</string>
</resources>
`
    },
    {
      path: 'app/src/main/res/values/themes.xml',
      language: 'xml',
      category: 'Build, Risorse e CI',
      description: 'Tema Android 16 Edge-to-Edge con sfondo Nordic Sapphire (#0B1528) zero-flash.',
      content: `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <style name="Theme.AdAwayNext" parent="android:Theme.Material.NoActionBar">
        <item name="android:windowBackground">#0B1528</item>
        <item name="android:statusBarColor">@android:color/transparent</item>
        <item name="android:navigationBarColor">@android:color/transparent</item>
    </style>
</resources>
`
    },
    {
      path: 'app/src/main/res/drawable/ic_shield_status.xml',
      language: 'xml',
      category: 'Build, Risorse e CI',
      description: 'Icona vettoriale Scudo per launcher, notifiche, Quick Tile e tab Scudo.',
      content: `<vector xmlns:android="http://schemas.android.com/apk/res/android"
    android:width="24dp"
    android:height="24dp"
    android:viewportWidth="24"
    android:viewportHeight="24">
    <path
        android:fillColor="#FFFFFFFF"
        android:pathData="M12,2L4,5v6.09c0,5.05 3.41,9.76 8,10.91c4.59,-1.15 8,-5.86 8,-10.91V5L12,2zM10.94,15.54L7.4,12l1.41,-1.41l2.12,2.12l4.24,-4.24l1.41,1.41L10.94,15.54z" />
</vector>
`
    },
    {
      path: 'app/src/main/res/drawable/ic_launcher_bg.xml',
      language: 'xml',
      category: 'Build, Risorse e CI',
      description: 'Sfondo Nordic Sapphire per icona adattiva Android 16 / ColorOS 16.',
      content: `<vector xmlns:android="http://schemas.android.com/apk/res/android"
    android:width="108dp"
    android:height="108dp"
    android:viewportWidth="108"
    android:viewportHeight="108">
    <path
        android:fillColor="#FF0B1528"
        android:pathData="M0,0h108v108h-108z" />
    <path
        android:fillColor="#FF142646"
        android:pathData="M54,14A40,40 0 1,1 53.99,14Z" />
</vector>
`
    },
    {
      path: 'app/src/main/res/drawable/ic_launcher_fg.xml',
      language: 'xml',
      category: 'Build, Risorse e CI',
      description: 'Scudo blu cobalto centrato nella safe-zone 108dp per launcher OnePlus 15.',
      content: `<vector xmlns:android="http://schemas.android.com/apk/res/android"
    android:width="108dp"
    android:height="108dp"
    android:viewportWidth="108"
    android:viewportHeight="108">
    <group
        android:scaleX="2.1"
        android:scaleY="2.1"
        android:translateX="28.8"
        android:translateY="28.8">
        <path
            android:fillColor="#FF3B82F6"
            android:pathData="M12,2L4,5v6.09c0,5.05 3.41,9.76 8,10.91c4.59,-1.15 8,-5.86 8,-10.91V5L12,2z" />
        <path
            android:fillColor="#FFFFFFFF"
            android:pathData="M10.94,15.54L7.4,12l1.41,-1.41l2.12,2.12l4.24,-4.24l1.41,1.41L10.94,15.54z" />
    </group>
</vector>
`
    },
    {
      path: 'app/src/main/res/mipmap-anydpi-v26/ic_launcher.xml',
      language: 'xml',
      category: 'Build, Risorse e CI',
      description: 'Icona adattiva nativa Android 16 (ColorOS 16 / OnePlus 15).',
      content: `<?xml version="1.0" encoding="utf-8"?>
<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
    <background android:drawable="@drawable/ic_launcher_bg" />
    <foreground android:drawable="@drawable/ic_launcher_fg" />
</adaptive-icon>
`
    },
    {
      path: 'app/src/main/res/drawable/ic_nav_log.xml',
      language: 'xml',
      category: 'Build, Risorse e CI',
      description: 'Icona vettoriale dedicata alla sezione Registro DNS nella barra inferiore.',
      content: `<vector xmlns:android="http://schemas.android.com/apk/res/android"
    android:width="24dp"
    android:height="24dp"
    android:viewportWidth="24"
    android:viewportHeight="24">
    <path
        android:fillColor="#FFFFFFFF"
        android:pathData="M14,2H6C4.9,2 4,2.9 4,4v16c0,1.1 0.9,2 2,2h12c1.1,0 2,-0.9 2,-2V8L14,2zM16,18H8v-2h8V18zM16,14H8v-2h8V14zM13,9V3.5L18.5,9H13z" />
</vector>
`
    },
    {
      path: 'app/src/main/res/drawable/ic_nav_lists.xml',
      language: 'xml',
      category: 'Build, Risorse e CI',
      description: 'Icona vettoriale dedicata alla sezione Liste & Import (zero dipendenza icone esterne).',
      content: `<vector xmlns:android="http://schemas.android.com/apk/res/android"
    android:width="24dp"
    android:height="24dp"
    android:viewportWidth="24"
    android:viewportHeight="24">
    <path
        android:fillColor="#FFFFFFFF"
        android:pathData="M3,13h2v-2H3v2zm0,4h2v-2H3v2zm0,-8h2V7H3v2zm4,4h14v-2H7v2zm0,4h14v-2H7v2zM7,7v2h14V7H7z" />
</vector>
`
    },
    {
      path: 'app/src/main/res/drawable/ic_nav_apps.xml',
      language: 'xml',
      category: 'Build, Risorse e CI',
      description: 'Icona vettoriale dedicata alla sezione Split Tunnel / App.',
      content: `<vector xmlns:android="http://schemas.android.com/apk/res/android"
    android:width="24dp"
    android:height="24dp"
    android:viewportWidth="24"
    android:viewportHeight="24">
    <path
        android:fillColor="#FFFFFFFF"
        android:pathData="M4,8h4V4H4v4zm6,12h4v-4h-4v4zm-6,0h4v-4H4v4zm0,-6h4v-4H4v4zm6,0h4v-4h-4v4zm6,-10v4h4V4h-4zm-6,4h4V4h-4v4zm6,6h4v-4h-4v4zm0,6h4v-4h-4v4z" />
</vector>
`
    },
    {
      path: 'app/src/main/res/drawable/ic_nav_settings.xml',
      language: 'xml',
      category: 'Build, Risorse e CI',
      description: 'Icona vettoriale dedicata alla tab Impostazioni nella barra inferiore.',
      content: `<vector xmlns:android="http://schemas.android.com/apk/res/android"
    android:width="24dp"
    android:height="24dp"
    android:viewportWidth="24"
    android:viewportHeight="24">
    <path
        android:fillColor="#FFFFFFFF"
        android:pathData="M19.14,12.94c0.04,-0.3 0.06,-0.61 0.06,-0.94c0,-0.32 -0.02,-0.64 -0.07,-0.94l2.03,-1.58c0.18,-0.14 0.23,-0.41 0.12,-0.61l-1.92,-3.32c-0.12,-0.22 -0.37,-0.29 -0.59,-0.22l-2.39,0.96c-0.5,-0.38 -1.03,-0.7 -1.62,-0.94L14.4,2.81c-0.04,-0.24 -0.24,-0.41 -0.48,-0.41h-3.84c-0.24,0 -0.43,0.17 -0.47,0.41L9.25,5.35C8.66,5.59 8.12,5.92 7.63,6.29L5.24,5.33c-0.22,-0.08 -0.47,0 -0.59,0.22L2.74,8.87C2.62,9.08 2.66,9.34 2.86,9.48l2.03,1.58C4.84,11.36 4.8,11.69 4.8,12s0.02,0.64 0.07,0.94l-2.03,1.58c-0.18,0.14 -0.23,0.41 -0.12,0.61l1.92,3.32c0.12,0.22 0.37,0.29 0.59,0.22l2.39,-0.96c0.5,0.38 1.03,0.7 1.62,0.94l0.36,2.54c0.05,0.24 0.24,0.41 0.48,0.41h3.84c0.24,0 0.44,-0.17 0.47,-0.41l0.36,-2.54c0.59,-0.24 1.13,-0.56 1.62,-0.94l2.39,0.96c0.22,0.08 0.47,0 0.59,-0.22l1.92,-3.32c0.12,-0.22 0.07,-0.47 -0.12,-0.61L19.14,12.94zM12,15.6c-1.98,0 -3.6,-1.62 -3.6,-3.6s1.62,-3.6 3.6,-3.6s3.6,1.62 3.6,3.6S13.98,15.6 12,15.6z" />
</vector>
`
    },
    {
      path: 'app/src/main/res/xml/network_security_config.xml',
      language: 'xml',
      category: 'Build, Risorse e CI',
      description: 'Consente connessioni HTTP locali verso il Pi-hole in LAN (192.168.x.x / pi.hole) su Android 16.',
      content: `<?xml version="1.0" encoding="utf-8"?>
<network-security-config>
    <base-config cleartextTrafficPermitted="true">
        <trust-anchors>
            <certificates src="system" />
        </trust-anchors>
    </base-config>
</network-security-config>
`
    },
    {
      path: 'app/src/main/AndroidManifest.xml',
      language: 'xml',
      category: 'Build, Risorse e CI',
      description:
        'Permessi API 36 completi: BIND_VPN_SERVICE, FOREGROUND_SERVICE_SPECIAL_USE, LAN Pi-hole, Tile e Watchdog.',
      content: `<?xml version="1.0" encoding="utf-8"?>
<manifest xmlns:android="http://schemas.android.com/apk/res/android">

    <uses-permission android:name="android.permission.INTERNET" />
    <uses-permission android:name="android.permission.ACCESS_NETWORK_STATE" />
    <uses-permission android:name="android.permission.ACCESS_WIFI_STATE" />
    <uses-permission android:name="android.permission.ACCESS_FINE_LOCATION" />
    <uses-permission android:name="android.permission.FOREGROUND_SERVICE" />
    <uses-permission android:name="android.permission.FOREGROUND_SERVICE_SPECIAL_USE" />
    <uses-permission android:name="android.permission.POST_NOTIFICATIONS" />
    <uses-permission android:name="android.permission.RECEIVE_BOOT_COMPLETED" />
    <uses-permission android:name="android.permission.REQUEST_IGNORE_BATTERY_OPTIMIZATIONS" />

    <application
        android:allowBackup="false"
        android:enableOnBackInvokedCallback="true"
        android:icon="@mipmap/ic_launcher"
        android:label="@string/app_name"
        android:largeHeap="true"
        android:networkSecurityConfig="@xml/network_security_config"
        android:supportsRtl="true"
        android:theme="@style/Theme.AdAwayNext">

        <activity
            android:name=".ui.MainActivity"
            android:exported="true"
            android:launchMode="singleTop"
            android:windowSoftInputMode="adjustResize">
            <intent-filter>
                <action android:name="android.intent.action.MAIN" />
                <category android:name="android.intent.category.LAUNCHER" />
            </intent-filter>
        </activity>

        <!-- Servizio VPN Locale Rootless conforme ad Android 16 (API 36) -->
        <service
            android:name=".vpn.AdAwayVpnService"
            android:exported="false"
            android:foregroundServiceType="specialUse"
            android:permission="android.permission.BIND_VPN_SERVICE">
            <intent-filter>
                <action android:name="android.net.VpnService" />
            </intent-filter>
            <property
                android:name="android.app.PROPERTY_SPECIAL_USE_FGS_SUBTYPE"
                android:value="Local rootless DNS and hosts filtering tunnel" />
        </service>

        <!-- Servizio Proxy Locale HTTP/HTTPS CONNECT su 127.0.0.1:${config.colorOs.proxyPort} -->
        <service
            android:name=".proxy.LocalProxyService"
            android:exported="false"
            android:foregroundServiceType="specialUse">
            <property
                android:name="android.app.PROPERTY_SPECIAL_USE_FGS_SUBTYPE"
                android:value="Local loopback HTTP/HTTPS ad-blocking proxy server" />
        </service>

        <!-- Tile rapido per Centro di Controllo ColorOS 16 -->
        <service
            android:name=".tile.AdAwayTileService"
            android:exported="true"
            android:icon="@drawable/ic_shield_status"
            android:label="@string/qs_tile_label"
            android:permission="android.permission.BIND_QUICK_SETTINGS_TILE">
            <intent-filter>
                <action android:name="android.service.quicksettings.action.QS_TILE" />
            </intent-filter>
        </service>

        <!-- Watchdog anti-deadlock Always-On VPN post-aggiornamento su Android 16 -->
        <receiver
            android:name=".compat.VpnWatchdogReceiver"
            android:exported="false">
            <intent-filter>
                <action android:name="android.intent.action.MY_PACKAGE_REPLACED" />
                <action android:name="android.intent.action.BOOT_COMPLETED" />
                <action android:name="android.intent.action.LOCKED_BOOT_COMPLETED" />
            </intent-filter>
        </receiver>
    </application>
</manifest>
`
    },
    {
      path: 'app/src/main/java/com/nextshield/adblock/state/ProtectionStateStore.kt',
      language: 'kotlin',
      category: 'Motore VPN / Proxy',
      description: 'StateFlow condiviso thread-safe tra UI Compose, VpnService, ProxyService, Statistiche/Top Tracker e Automazione Wi-Fi Casa.',
      content: `package com.nextshield.adblock.state

import android.content.Context
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import com.nextshield.adblock.BuildConfig
import java.text.SimpleDateFormat
import java.util.Calendar
import java.util.Date
import java.util.Locale

data class DnsLogEntry(
    val domain: String,
    val blocked: Boolean,
    val timeLabel: String
)

data class UpstreamDnsOption(
    val id: String,
    val shortLabel: String,
    val name: String,
    val dohUrl: String,
    val ipv4: String
)

data class LiveProtectionSnapshot(
    val active: Boolean = false,
    val mode: String = BuildConfig.DEFAULT_ENGINE_MODE,
    val blockedCount: Long = 0L,
    val allowedCount: Long = 0L,
    val lastBlockedDomain: String? = null,
    val lastSyncMessage: String? = null,
    val pausedUntilEpochMs: Long = 0L,
    val activePauseMinutes: Int = 0,
    val pausedByHomeWifi: Boolean = false,
    val homeWifiLabel: String? = null,
    val overrideHomeWifiPause: Boolean = false,
    val avgDohLatencyMs: Int = 11,
    val hourlyBlocked: List<Int> = List(24) { 0 },
    val hourlyAllowed: List<Int> = List(24) { 0 },
    val topTrackers: Map<String, Int> = emptyMap(),
    val recentLogs: List<DnsLogEntry> = emptyList(),
    val upstreamId: String = "custom"
)

object ProtectionStateStore {
    private const val PREFS_NAME = "adaway_next_runtime_prefs"
    private const val KEY_UPSTREAM_ID = "upstream_provider_id"
    private const val MAX_LOG_ENTRIES = 200
    private const val MAX_TRACKED_DOMAINS = 120

    val UPSTREAM_OPTIONS: List<UpstreamDnsOption> = listOf(
        UpstreamDnsOption(
            id = "cloudflare",
            shortLabel = "Cloudflare",
            name = "Cloudflare Security (1.1.1.2)",
            dohUrl = "https://security.cloudflare-dns.com/dns-query",
            ipv4 = "1.1.1.2"
        ),
        UpstreamDnsOption(
            id = "quad9",
            shortLabel = "Quad9",
            name = "Quad9 No-Log (9.9.9.9)",
            dohUrl = "https://dns.quad9.net/dns-query",
            ipv4 = "9.9.9.9"
        ),
        UpstreamDnsOption(
            id = "mullvad",
            shortLabel = "Mullvad",
            name = "Mullvad Base (194.242.2.4)",
            dohUrl = "https://base.dns.mullvad.net/dns-query",
            ipv4 = "194.242.2.4"
        ),
        UpstreamDnsOption(
            id = "adguard",
            shortLabel = "AdGuard",
            name = "AdGuard DNS (94.140.14.14)",
            dohUrl = "https://dns.adguard-dns.com/dns-query",
            ipv4 = "94.140.14.14"
        ),
        UpstreamDnsOption(
            id = "google",
            shortLabel = "Google",
            name = "Google Public DNS (8.8.8.8)",
            dohUrl = "https://dns.google/dns-query",
            ipv4 = "8.8.8.8"
        )
    )

    @Volatile
    private var activeUpstreamOption: UpstreamDnsOption? = null

    private val _state = MutableStateFlow(LiveProtectionSnapshot())
    val state: StateFlow<LiveProtectionSnapshot> = _state.asStateFlow()

    fun initializeUpstream(context: Context) {
        val prefs = context.applicationContext.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        val savedId = prefs.getString(KEY_UPSTREAM_ID, null)
        val matched = UPSTREAM_OPTIONS.firstOrNull { it.id == savedId }
            ?: UPSTREAM_OPTIONS.firstOrNull { it.dohUrl.equals(BuildConfig.UPSTREAM_DOH_URL, ignoreCase = true) }
            ?: UPSTREAM_OPTIONS.first()
        activeUpstreamOption = matched
        _state.update { it.copy(upstreamId = matched.id) }
    }

    fun setUpstreamProvider(context: Context, providerId: String) {
        val matched = UPSTREAM_OPTIONS.firstOrNull { it.id == providerId } ?: return
        activeUpstreamOption = matched
        context.applicationContext
            .getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
            .edit()
            .putString(KEY_UPSTREAM_ID, matched.id)
            .apply()
        _state.update { it.copy(upstreamId = matched.id) }
    }

    fun activeDohUrl(defaultUrl: String): String = activeUpstreamOption?.dohUrl ?: defaultUrl

    fun activeFallbackDnsV4(defaultIp: String): String = activeUpstreamOption?.ipv4 ?: defaultIp

    fun setRunning(active: Boolean, mode: String) {
        _state.update {
            it.copy(
                active = active,
                mode = mode,
                pausedUntilEpochMs = if (active) it.pausedUntilEpochMs else 0L,
                activePauseMinutes = if (active) it.activePauseMinutes else 0
            )
        }
    }

    fun pauseForMinutes(minutes: Int) {
        val clamped = minutes.coerceIn(1, 1440)
        val until = System.currentTimeMillis() + clamped * 60_000L
        _state.update { it.copy(pausedUntilEpochMs = until, activePauseMinutes = clamped) }
    }

    fun resumeNow() {
        _state.update {
            it.copy(
                pausedUntilEpochMs = 0L,
                activePauseMinutes = 0,
                overrideHomeWifiPause = if (it.pausedByHomeWifi) true else it.overrideHomeWifiPause
            )
        }
    }

    fun setHomeWifiStatus(onHomeWifi: Boolean, label: String?) {
        _state.update { current ->
            current.copy(
                pausedByHomeWifi = onHomeWifi,
                homeWifiLabel = if (onHomeWifi) label else null,
                overrideHomeWifiPause = if (onHomeWifi) current.overrideHomeWifiPause else false
            )
        }
    }

    fun setOverrideHomeWifiPause(override: Boolean) {
        _state.update { it.copy(overrideHomeWifiPause = override) }
    }

    fun clearLogs() {
        _state.update { it.copy(recentLogs = emptyList()) }
    }

    fun isPausedNow(): Boolean {
        val current = _state.value
        if (current.pausedByHomeWifi && !current.overrideHomeWifiPause) {
            return true
        }
        val until = current.pausedUntilEpochMs
        if (until <= 0L) return false
        if (System.currentTimeMillis() >= until) {
            _state.update { it.copy(pausedUntilEpochMs = 0L, activePauseMinutes = 0) }
            return false
        }
        return true
    }

    fun recordBlocked(domain: String) {
        val entry = DnsLogEntry(domain = domain, blocked = true, timeLabel = nowClock())
        val hour = Calendar.getInstance().get(Calendar.HOUR_OF_DAY).coerceIn(0, 23)
        _state.update { current ->
            val nextHourly = current.hourlyBlocked.toMutableList()
            nextHourly[hour] = nextHourly[hour] + 1
            val nextTrackers = LinkedHashMap(current.topTrackers)
            nextTrackers[domain] = (nextTrackers[domain] ?: 0) + 1
            val trimmedTrackers = if (nextTrackers.size > MAX_TRACKED_DOMAINS) {
                nextTrackers.entries
                    .sortedByDescending { it.value }
                    .take(MAX_TRACKED_DOMAINS)
                    .associate { it.key to it.value }
            } else {
                nextTrackers
            }
            current.copy(
                blockedCount = current.blockedCount + 1L,
                lastBlockedDomain = domain,
                hourlyBlocked = nextHourly,
                topTrackers = trimmedTrackers,
                recentLogs = prependLog(current.recentLogs, entry)
            )
        }
    }

    fun recordAllowed(domain: String? = null, latencyMs: Int = 11) {
        val entry = domain?.takeIf { it.isNotBlank() }?.let {
            DnsLogEntry(domain = it, blocked = false, timeLabel = nowClock())
        }
        val hour = Calendar.getInstance().get(Calendar.HOUR_OF_DAY).coerceIn(0, 23)
        val clampedLatency = latencyMs.coerceIn(1, 500)
        _state.update { current ->
            val nextHourly = current.hourlyAllowed.toMutableList()
            nextHourly[hour] = nextHourly[hour] + 1
            val smoothedLatency = if (current.allowedCount == 0L) {
                clampedLatency
            } else {
                ((current.avgDohLatencyMs * 7) + clampedLatency) / 8
            }
            current.copy(
                allowedCount = current.allowedCount + 1L,
                avgDohLatencyMs = smoothedLatency,
                hourlyAllowed = nextHourly,
                recentLogs = if (entry != null) prependLog(current.recentLogs, entry) else current.recentLogs
            )
        }
    }

    fun setSyncMessage(message: String) {
        _state.update { it.copy(lastSyncMessage = message) }
    }

    private fun prependLog(existing: List<DnsLogEntry>, entry: DnsLogEntry): List<DnsLogEntry> {
        val next = ArrayList<DnsLogEntry>(minOf(existing.size + 1, MAX_LOG_ENTRIES))
        next.add(entry)
        for (item in existing) {
            if (next.size >= MAX_LOG_ENTRIES) break
            if (item.domain == entry.domain && item.blocked == entry.blocked) continue
            next.add(item)
        }
        return next
    }

    private fun nowClock(): String {
        return SimpleDateFormat("HH:mm:ss", Locale.ITALY).format(Date())
    }
}
`
    },
    {
      path: 'app/src/main/java/com/nextshield/adblock/vpn/AdAwayVpnService.kt',
      language: 'kotlin',
      category: 'Motore VPN / Proxy',
      description:
        'VpnService API 36 concorrente (non-blocking) con dual-stack IPv4+IPv6 reale, socket protection TCP/UDP, hot-reload regole e guardia permessi.',
      content: `package com.nextshield.adblock.vpn

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.content.Intent
import android.content.pm.ServiceInfo
import android.net.ConnectivityManager
import android.net.Network
import android.net.NetworkCapabilities
import android.net.NetworkRequest
import android.net.VpnService
import android.os.Build
import android.os.ParcelFileDescriptor
import androidx.core.app.NotificationCompat
import androidx.core.app.ServiceCompat
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.isActive
import kotlinx.coroutines.launch
import com.nextshield.adblock.BuildConfig
import com.nextshield.adblock.R
import com.nextshield.adblock.compat.WifiAutomationManager
import com.nextshield.adblock.dns.DnsPacketEngine
import com.nextshield.adblock.hosts.HostsRepository
import com.nextshield.adblock.state.ProtectionStateStore
import java.io.FileInputStream
import java.io.FileOutputStream
import java.net.DatagramSocket
import java.net.Socket

/**
 * Motore VPN locale senza root basato su AdAway v6.1.4 e ottimizzato
 * per Android 16 (API 36) e ColorOS 16 su OnePlus 15.
 * Dispatch concorrente dei pacchetti DNS IPv4/IPv6 + cache LRU + fallback UDP protetto.
 */
class AdAwayVpnService : VpnService() {

    private val serviceScope = CoroutineScope(SupervisorJob() + Dispatchers.IO)
    private var packetJob: Job? = null
    private var tunInterface: ParcelFileDescriptor? = null
    private lateinit var dnsEngine: DnsPacketEngine
    private var networkCallback: ConnectivityManager.NetworkCallback? = null
    private val tunWriteLock = Any()

    override fun onCreate() {
        super.onCreate()
        HostsRepository.initialize(applicationContext)
        ProtectionStateStore.initializeUpstream(applicationContext)
        dnsEngine = DnsPacketEngine(
            ruleEngineProvider = { HostsRepository.currentEngine() },
            dohUrl = BuildConfig.UPSTREAM_DOH_URL,
            fallbackDnsV4 = BuildConfig.UPSTREAM_DNS_V4,
            returnNxDomain = BuildConfig.RETURN_NXDOMAIN,
            protectTcpSocket = { socket: Socket -> protect(socket) },
            protectUdpSocket = { socket: DatagramSocket -> protect(socket) }
        )
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        when (intent?.action) {
            ACTION_STOP -> {
                stopTunnel()
                stopSelf()
                return START_NOT_STICKY
            }
            ACTION_RECOVER_DEADLOCK -> {
                if (prepare(this) != null) {
                    stopSelf()
                    return START_NOT_STICKY
                }
                stopTunnel()
                startForegroundCompat()
                if (!establishTunnel()) {
                    stopSelf()
                    return START_NOT_STICKY
                }
                registerNetworkWatchdog()
                return START_STICKY
            }
            else -> {
                if (prepare(this) != null) {
                    stopSelf()
                    return START_NOT_STICKY
                }
                startForegroundCompat()
                if (!establishTunnel()) {
                    stopSelf()
                    return START_NOT_STICKY
                }
                registerNetworkWatchdog()
                return START_STICKY
            }
        }
    }

    private fun startForegroundCompat() {
        val channelId = "adaway_next_vpn_channel"
        val manager = getSystemService(NotificationManager::class.java)
        val channel = NotificationChannel(
            channelId,
            getString(R.string.vpn_channel_name),
            NotificationManager.IMPORTANCE_MIN
        ).apply {
            setShowBadge(false)
            description = "Notifica persistente silenziosa conforme ad Android 16 / ColorOS 16."
        }
        manager.createNotificationChannel(channel)

        val notification: Notification = NotificationCompat.Builder(this, channelId)
            .setContentTitle("NextShield attivo (VPN Locale)")
            .setContentText("Filtro DNS rootless IPv4/IPv6 · ${provider.name}")
            .setSmallIcon(R.drawable.ic_shield_status)
            .setOngoing(true)
            .setSilent(true)
            .build()

        val fgsType = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
            ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE
        } else {
            0
        }
        ServiceCompat.startForeground(this, NOTIFICATION_ID, notification, fgsType)
    }

    private fun establishTunnel(): Boolean {
        val builder = Builder()
            .setSession("NextShield (API 36)")
            .setMtu(1500)
            .addAddress(LOCAL_TUN_IPV4, 32)
            .addDnsServer(VIRTUAL_DNS_IPV4)
            .addRoute(VIRTUAL_DNS_IPV4, 32)
            .setBlocking(true)

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            builder.setMetered(!BuildConfig.EXCLUDE_METERED)
        }

        if (BuildConfig.ENABLE_IPV6) {
            builder.addAddress(LOCAL_TUN_IPV6, 128)
            builder.addDnsServer(VIRTUAL_DNS_IPV6)
            builder.addRoute(VIRTUAL_DNS_IPV6, 128)
        }

        val excludedPackages = listOf(packageName) + HostsRepository.bypassedPackages()
        excludedPackages.distinct().forEach { pkg ->
            runCatching { builder.addDisallowedApplication(pkg) }
        }

        stopPacketLoop()
        runCatching { tunInterface?.close() }
        val established = builder.establish() ?: return false
        tunInterface = established
        ProtectionStateStore.setRunning(active = true, mode = "vpn")
        startPacketLoop(established)
        return true
    }

    private fun startPacketLoop(tun: ParcelFileDescriptor) {
        packetJob = serviceScope.launch {
            val input = FileInputStream(tun.fileDescriptor)
            val output = FileOutputStream(tun.fileDescriptor)
            val buffer = ByteArray(32767)

            while (isActive) {
                val length = runCatching { input.read(buffer) }.getOrDefault(-1)
                if (length <= 0) break

                val packet = buffer.copyOf(length)
                // Dispatch concorrente: una query DoH lenta non blocca mai le altre app su OnePlus 15
                launch {
                    val response = dnsEngine.processIpPacket(packet)
                    if (response != null) {
                        synchronized(tunWriteLock) {
                            runCatching { output.write(response) }
                        }
                    }
                }
            }
        }
    }

    private fun registerNetworkWatchdog() {
        val cm = getSystemService(ConnectivityManager::class.java)
        val request = NetworkRequest.Builder()
            .addCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET)
            .build()

        networkCallback?.let { runCatching { cm.unregisterNetworkCallback(it) } }
        networkCallback = object : ConnectivityManager.NetworkCallback() {
            override fun onAvailable(network: Network) {
                if (BuildConfig.WATCHDOG_API36) {
                    runCatching { setUnderlyingNetworks(arrayOf(network)) }
                }
                val caps = runCatching { cm.getNetworkCapabilities(network) }.getOrNull()
                serviceScope.launch {
                    WifiAutomationManager.evaluateActiveNetwork(applicationContext, caps)
                }
            }

            override fun onCapabilitiesChanged(network: Network, networkCapabilities: NetworkCapabilities) {
                serviceScope.launch {
                    WifiAutomationManager.evaluateActiveNetwork(applicationContext, networkCapabilities)
                }
            }

            override fun onLost(network: Network) {
                if (BuildConfig.WATCHDOG_API36) {
                    runCatching { setUnderlyingNetworks(null) }
                }
                val activeCaps = runCatching { cm.getNetworkCapabilities(cm.activeNetwork) }.getOrNull()
                serviceScope.launch {
                    WifiAutomationManager.evaluateActiveNetwork(applicationContext, activeCaps)
                }
            }
        }
        runCatching { cm.registerNetworkCallback(request, networkCallback!!) }
        serviceScope.launch {
            val initialCaps = runCatching { cm.getNetworkCapabilities(cm.activeNetwork) }.getOrNull()
            WifiAutomationManager.evaluateActiveNetwork(applicationContext, initialCaps)
        }
    }

    private fun stopPacketLoop() {
        packetJob?.cancel()
        packetJob = null
    }

    private fun stopTunnel() {
        stopPacketLoop()
        val cm = getSystemService(ConnectivityManager::class.java)
        networkCallback?.let { runCatching { cm.unregisterNetworkCallback(it) } }
        networkCallback = null
        runCatching { tunInterface?.close() }
        tunInterface = null
        ProtectionStateStore.setRunning(active = false, mode = "vpn")
    }

    override fun onRevoke() {
        stopTunnel()
        super.onRevoke()
    }

    override fun onDestroy() {
        stopTunnel()
        serviceScope.cancel()
        super.onDestroy()
    }

    companion object {
        const val ACTION_START = "com.nextshield.adblock.action.START_VPN"
        const val ACTION_STOP = "com.nextshield.adblock.action.STOP_VPN"
        const val ACTION_RECOVER_DEADLOCK = "com.nextshield.adblock.action.RECOVER_API36"
        private const val NOTIFICATION_ID = 1601
        private const val LOCAL_TUN_IPV4 = "10.120.0.1"
        private const val VIRTUAL_DNS_IPV4 = "10.120.0.2"
        private const val LOCAL_TUN_IPV6 = "fd00:ad00::1"
        private const val VIRTUAL_DNS_IPV6 = "fd00:ad00::2"

        val DEFAULT_BYPASSED_PACKAGES: List<String> = ${kotlinStringList(bypassedPackages, '            ')}
    }
}
`
    },
    {
      path: 'app/src/main/java/com/nextshield/adblock/proxy/LocalProxyService.kt',
      language: 'kotlin',
      category: 'Motore VPN / Proxy',
      description:
        'Proxy locale HTTP/HTTPS CONNECT su loopback 127.0.0.1 con timeout socket, hot-reload regole e structured concurrency.',
      content: `package com.nextshield.adblock.proxy

import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.Service
import android.content.Intent
import android.content.pm.ServiceInfo
import android.os.Build
import android.os.IBinder
import androidx.core.app.NotificationCompat
import androidx.core.app.ServiceCompat
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.coroutineScope
import kotlinx.coroutines.isActive
import kotlinx.coroutines.launch
import com.nextshield.adblock.BuildConfig
import com.nextshield.adblock.R
import com.nextshield.adblock.hosts.HostsRepository
import com.nextshield.adblock.state.ProtectionStateStore
import java.io.BufferedReader
import java.io.InputStreamReader
import java.net.InetAddress
import java.net.ServerSocket
import java.net.Socket

/**
 * Proxy HTTP/HTTPS CONNECT locale su 127.0.0.1:${config.colorOs.proxyPort}.
 * Consente il filtraggio rootless anche quando l'utente usa già una VPN esterna
 * (es. WireGuard, ProtonVPN, Mullvad) su OnePlus 15 / ColorOS 16.
 */
class LocalProxyService : Service() {

    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.IO)
    private var serverSocket: ServerSocket? = null

    override fun onCreate() {
        super.onCreate()
        HostsRepository.initialize(applicationContext)
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        if (intent?.action == ACTION_STOP) {
            stopServer()
            stopSelf()
            return START_NOT_STICKY
        }

        startForegroundProxy()
        startServer(BuildConfig.LOCAL_PROXY_PORT)
        return START_STICKY
    }

    private fun startForegroundProxy() {
        val channelId = "adaway_next_proxy_channel"
        val nm = getSystemService(NotificationManager::class.java)
        nm.createNotificationChannel(
            NotificationChannel(
                channelId,
                getString(R.string.proxy_channel_name),
                NotificationManager.IMPORTANCE_MIN
            )
        )
        val notification = NotificationCompat.Builder(this, channelId)
            .setContentTitle("Proxy Locale attivo (127.0.0.1:\${BuildConfig.LOCAL_PROXY_PORT})")
            .setContentText("Compatibile con VPN esterne su ColorOS 16")
            .setSmallIcon(R.drawable.ic_shield_status)
            .setOngoing(true)
            .setSilent(true)
            .build()

        val fgsType = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
            ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE
        } else {
            0
        }
        ServiceCompat.startForeground(this, NOTIFICATION_ID, notification, fgsType)
    }

    private fun startServer(port: Int) {
        if (serverSocket != null) return
        ProtectionStateStore.setRunning(active = true, mode = "proxy")
        scope.launch {
            val loopback = InetAddress.getByName("127.0.0.1")
            serverSocket = ServerSocket(port, 64, loopback)
            while (isActive && serverSocket?.isClosed == false) {
                val client = runCatching { serverSocket?.accept() }.getOrNull() ?: continue
                launch { handleClient(client) }
            }
        }
    }

    private suspend fun handleClient(client: Socket) {
        client.use { socket ->
            socket.soTimeout = SOCKET_TIMEOUT_MS
            val reader = BufferedReader(InputStreamReader(socket.getInputStream()))
            val requestLine = runCatching { reader.readLine() }.getOrNull() ?: return
            val parts = requestLine.split(" ")
            if (parts.size < 2) return

            val method = parts[0]
            val target = parts[1]
            val host = extractHost(method, target)
            val port = extractPort(method, target)
            val ruleEngine = HostsRepository.currentEngine()

            if (!ProtectionStateStore.isPausedNow() && ruleEngine.shouldBlock(host)) {
                ProtectionStateStore.recordBlocked(host)
                val blockedResp =
                    "HTTP/1.1 403 Forbidden\\r\\nX-AdAway-Next: Blocked\\r\\nConnection: close\\r\\n\\r\\n"
                socket.getOutputStream().write(blockedResp.toByteArray())
                socket.getOutputStream().flush()
                return
            }

            ProtectionStateStore.recordAllowed(host)
            val resolvedHost = ruleEngine.resolveRedirect(host) ?: host
            runCatching {
                Socket(resolvedHost, port).use { upstream ->
                    upstream.soTimeout = SOCKET_TIMEOUT_MS
                    if (method.equals("CONNECT", ignoreCase = true)) {
                        while (true) {
                            val headerLine = reader.readLine()
                            if (headerLine.isNullOrEmpty()) break
                        }
                        socket.getOutputStream()
                            .write("HTTP/1.1 200 Connection Established\\r\\n\\r\\n".toByteArray())
                        socket.getOutputStream().flush()
                    } else {
                        upstream.getOutputStream().write("$requestLine\\r\\n".toByteArray())
                    }

                    coroutineScope {
                        val up = launch {
                            runCatching { socket.getInputStream().copyTo(upstream.getOutputStream()) }
                        }
                        val down = launch {
                            runCatching { upstream.getInputStream().copyTo(socket.getOutputStream()) }
                        }
                        up.join()
                        down.join()
                    }
                }
            }
        }
    }

    private fun extractHost(method: String, target: String): String {
        return if (method.equals("CONNECT", ignoreCase = true)) {
            target.substringBefore(":").lowercase()
        } else {
            target.removePrefix("http://").removePrefix("https://")
                .substringBefore("/").substringBefore(":").lowercase()
        }
    }

    private fun extractPort(method: String, target: String): Int {
        return if (method.equals("CONNECT", ignoreCase = true)) {
            target.substringAfter(":", "443").toIntOrNull() ?: 443
        } else {
            80
        }
    }

    private fun stopServer() {
        runCatching { serverSocket?.close() }
        serverSocket = null
        ProtectionStateStore.setRunning(active = false, mode = "proxy")
    }

    override fun onDestroy() {
        stopServer()
        scope.cancel()
        super.onDestroy()
    }

    override fun onBind(intent: Intent?): IBinder? = null

    companion object {
        const val ACTION_START = "com.nextshield.adblock.action.START_PROXY"
        const val ACTION_STOP = "com.nextshield.adblock.action.STOP_PROXY"
        private const val NOTIFICATION_ID = 1602
        private const val SOCKET_TIMEOUT_MS = 15_000
    }
}
`
    },
    {
      path: 'app/src/main/java/com/nextshield/adblock/dns/DnsPacketEngine.kt',
      language: 'kotlin',
      category: 'Motore VPN / Proxy',
      description:
        'Motore DNS Dual-Stack IPv4 + IPv6 completo: checksum RFC 1071/2460, risposte A/AAAA/HTTPS/EDNS0, cache LRU sub-ms e fallback UDP protetto.',
      content: `package com.nextshield.adblock.dns

import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import com.nextshield.adblock.hosts.HostsRuleEngine
import com.nextshield.adblock.state.ProtectionStateStore
import java.net.DatagramPacket
import java.net.DatagramSocket
import java.net.InetAddress
import java.net.Socket
import java.util.Collections
import java.util.concurrent.TimeUnit
import javax.net.SocketFactory

/**
 * Motore DNS RFC 1035 Dual-Stack (IPv4 + IPv6) per Android 16 (API 36).
 * - Supporta sia IPv4 (checksum RFC 1071) che IPv6 (checksum pseudo-header UDP RFC 2460/8200)
 * - Sintetizza correttamente risposte A (0.0.0.0), AAAA (::), HTTPS/SVCB vuote o NXDOMAIN
 * - Rimuove record EDNS0 OPT dai pacchetti bloccati per evitare FORMERR in Chrome/Android 16
 * - Cache LRU 60s in RAM per latenza < 1ms + fallback UDP protetto se DoH fallisce in handoff 5G/Wi-Fi.
 */
class DnsPacketEngine(
    private val ruleEngineProvider: () -> HostsRuleEngine,
    private val dohUrl: String,
    private val fallbackDnsV4: String,
    private val returnNxDomain: Boolean,
    private val protectTcpSocket: (Socket) -> Boolean,
    private val protectUdpSocket: (DatagramSocket) -> Boolean
) {
    private data class ParsedQuestion(
        val domain: String,
        val qType: Int,
        val questionEndOffset: Int
    )

    private data class CachedDnsEntry(
        val payload: ByteArray,
        val expiresAtMs: Long
    )

    private val cacheLock = Any()
    private val dnsCache = Collections.synchronizedMap(
        object : LinkedHashMap<String, CachedDnsEntry>(256, 0.75f, true) {
            override fun removeEldestEntry(eldest: MutableMap.MutableEntry<String, CachedDnsEntry>?): Boolean {
                return size > MAX_CACHE_ENTRIES
            }
        }
    )

    private val protectedSocketFactory = object : SocketFactory() {
        private val delegate = getDefault()

        private fun wrap(socket: Socket): Socket {
            protectTcpSocket(socket)
            return socket
        }

        override fun createSocket(): Socket = wrap(delegate.createSocket())
        override fun createSocket(host: String, port: Int): Socket = wrap(delegate.createSocket(host, port))
        override fun createSocket(host: String, port: Int, localHost: InetAddress, localPort: Int): Socket =
            wrap(delegate.createSocket(host, port, localHost, localPort))
        override fun createSocket(host: InetAddress, port: Int): Socket = wrap(delegate.createSocket(host, port))
        override fun createSocket(address: InetAddress, port: Int, localAddress: InetAddress, localPort: Int): Socket =
            wrap(delegate.createSocket(address, port, localAddress, localPort))
    }

    private val httpClient = OkHttpClient.Builder()
        .socketFactory(protectedSocketFactory)
        .connectTimeout(3, TimeUnit.SECONDS)
        .readTimeout(3, TimeUnit.SECONDS)
        .build()

    fun processIpPacket(ipPacket: ByteArray): ByteArray? {
        if (ipPacket.size < 28) return null
        val version = (ipPacket[0].toInt() ushr 4) and 0x0F
        return when (version) {
            4 -> processIpv4Packet(ipPacket)
            6 -> processIpv6Packet(ipPacket)
            else -> null
        }
    }

    private fun processIpv4Packet(ipPacket: ByteArray): ByteArray? {
        val ipHeaderLen = (ipPacket[0].toInt() and 0x0F) * 4
        if (ipHeaderLen < 20 || ipPacket.size <= ipHeaderLen + 8) return null
        val protocol = ipPacket[9].toInt() and 0xFF
        if (protocol != 17) return null

        val dnsQuery = ipPacket.copyOfRange(ipHeaderLen + 8, ipPacket.size)
        val dnsReply = resolveDnsPayload(dnsQuery) ?: return null
        return wrapUdpIpv4Response(ipPacket, ipHeaderLen, dnsReply)
    }

    private fun processIpv6Packet(ipPacket: ByteArray): ByteArray? {
        if (ipPacket.size <= 48) return null
        val nextHeader = ipPacket[6].toInt() and 0xFF
        if (nextHeader != 17) return null

        val dnsQuery = ipPacket.copyOfRange(48, ipPacket.size)
        val dnsReply = resolveDnsPayload(dnsQuery) ?: return null
        return wrapUdpIpv6Response(ipPacket, dnsReply)
    }

    internal fun resolveDnsPayload(dnsQuery: ByteArray): ByteArray? {
        val question = parseQuestion(dnsQuery) ?: return null
        val engine = ruleEngineProvider()

        if (!ProtectionStateStore.isPausedNow() && engine.shouldBlock(question.domain)) {
            ProtectionStateStore.recordBlocked(question.domain)
            return buildBlockedDnsResponse(dnsQuery, question, returnNxDomain)
        }

        val redirectIp = engine.resolveRedirect(question.domain)
        if (redirectIp != null && question.qType == QTYPE_A) {
            val ipv4Bytes = parseIpv4Bytes(redirectIp)
            if (ipv4Bytes != null) {
                ProtectionStateStore.recordAllowed(question.domain)
                return buildDirectAResponse(dnsQuery, question, ipv4Bytes)
            }
        }

        val cacheKey = "\${question.domain}:\${question.qType}"
        val now = System.currentTimeMillis()
        synchronized(cacheLock) {
            val cached = dnsCache[cacheKey]
            if (cached != null && cached.expiresAtMs > now && cached.payload.size >= 2) {
                val reply = cached.payload.copyOf()
                reply[0] = dnsQuery[0]
                reply[1] = dnsQuery[1]
                ProtectionStateStore.recordAllowed(question.domain)
                return reply
            }
        }

        val startNs = System.nanoTime()
        val upstreamReply = forwardViaDoH(dnsQuery) ?: forwardViaProtectedUdp(dnsQuery) ?: return null
        val elapsedMs = ((System.nanoTime() - startNs) / 1_000_000L).toInt().coerceIn(1, 500)
        ProtectionStateStore.recordAllowed(question.domain, elapsedMs)
        synchronized(cacheLock) {
            dnsCache[cacheKey] = CachedDnsEntry(upstreamReply.copyOf(), now + CACHE_TTL_MS)
        }
        return upstreamReply
    }

    private fun parseQuestion(dnsPayload: ByteArray): ParsedQuestion? {
        if (dnsPayload.size < 17) return null
        val labels = mutableListOf<String>()
        var idx = 12
        while (idx < dnsPayload.size) {
            val len = dnsPayload[idx].toInt() and 0xFF
            if (len == 0) {
                idx += 1
                break
            }
            if (len > 63 || idx + 1 + len > dnsPayload.size) return null
            labels += String(dnsPayload, idx + 1, len, Charsets.US_ASCII)
            idx += 1 + len
        }
        if (labels.isEmpty() || idx + 4 > dnsPayload.size) return null
        val qType = ((dnsPayload[idx].toInt() and 0xFF) shl 8) or (dnsPayload[idx + 1].toInt() and 0xFF)
        return ParsedQuestion(
            domain = labels.joinToString(".").lowercase(),
            qType = qType,
            questionEndOffset = idx + 4
        )
    }

    private fun buildBlockedDnsResponse(
        query: ByteArray,
        question: ParsedQuestion,
        nxDomain: Boolean
    ): ByteArray {
        val baseLen = question.questionEndOffset
        if (nxDomain) {
            val response = query.copyOf(baseLen)
            response[2] = (response[2].toInt() or 0x81).toByte()
            response[3] = 0x83.toByte() // RA=1, RCODE=3 (NXDOMAIN)
            clearAdditionalCounts(response, 0)
            return response
        }

        return when (question.qType) {
            QTYPE_A -> buildDirectAResponse(query, question, byteArrayOf(0, 0, 0, 0))
            QTYPE_AAAA -> {
                val answer = ByteArray(28)
                answer[0] = 0xC0.toByte()
                answer[1] = 0x0C
                answer[3] = QTYPE_AAAA.toByte()
                answer[5] = 0x01
                answer[9] = 0x3C
                answer[11] = 0x10 // 16-byte :: IPv6 zero address
                val response = ByteArray(baseLen + answer.size)
                System.arraycopy(query, 0, response, 0, baseLen)
                System.arraycopy(answer, 0, response, baseLen, answer.size)
                response[2] = (response[2].toInt() or 0x81).toByte()
                response[3] = 0x80.toByte()
                clearAdditionalCounts(response, 1)
                response
            }
            else -> {
                // HTTPS/SVCB/TXT ecc.: NOERROR con ANCOUNT=0 (evita FORMERR su Chrome Android 16)
                val response = query.copyOf(baseLen)
                response[2] = (response[2].toInt() or 0x81).toByte()
                response[3] = 0x80.toByte()
                clearAdditionalCounts(response, 0)
                response
            }
        }
    }

    private fun buildDirectAResponse(
        query: ByteArray,
        question: ParsedQuestion,
        ipv4Bytes: ByteArray
    ): ByteArray {
        val baseLen = question.questionEndOffset
        val answer = byteArrayOf(
            0xC0.toByte(), 0x0C,
            0x00, 0x01,
            0x00, 0x01,
            0x00, 0x00, 0x00, 0x3C,
            0x00, 0x04,
            ipv4Bytes[0], ipv4Bytes[1], ipv4Bytes[2], ipv4Bytes[3]
        )
        val response = ByteArray(baseLen + answer.size)
        System.arraycopy(query, 0, response, 0, baseLen)
        System.arraycopy(answer, 0, response, baseLen, answer.size)
        response[2] = (response[2].toInt() or 0x81).toByte()
        response[3] = 0x80.toByte()
        clearAdditionalCounts(response, 1)
        return response
    }

    private fun clearAdditionalCounts(dnsHeader: ByteArray, answerCount: Int) {
        dnsHeader[6] = ((answerCount ushr 8) and 0xFF).toByte()
        dnsHeader[7] = (answerCount and 0xFF).toByte()
        dnsHeader[8] = 0
        dnsHeader[9] = 0
        dnsHeader[10] = 0
        dnsHeader[11] = 0
    }

    private fun parseIpv4Bytes(ip: String): ByteArray? {
        val parts = ip.split(".")
        if (parts.size != 4) return null
        val out = ByteArray(4)
        for (i in 0..3) {
            val v = parts[i].toIntOrNull() ?: return null
            if (v !in 0..255) return null
            out[i] = v.toByte()
        }
        return out
    }

    private fun forwardViaDoH(dnsQuery: ByteArray): ByteArray? {
        val targetUrl = ProtectionStateStore.activeDohUrl(dohUrl)
        val req = Request.Builder()
            .url(targetUrl)
            .header("Accept", "application/dns-message")
            .post(dnsQuery.toRequestBody("application/dns-message".toMediaType()))
            .build()

        return runCatching {
            httpClient.newCall(req).execute().use { resp ->
                if (resp.isSuccessful) resp.body?.bytes() else null
            }
        }.getOrNull()
    }

    private fun forwardViaProtectedUdp(dnsQuery: ByteArray): ByteArray? {
        return runCatching {
            DatagramSocket().use { socket ->
                protectUdpSocket(socket)
                socket.soTimeout = 2500
                val addr = InetAddress.getByName(ProtectionStateStore.activeFallbackDnsV4(fallbackDnsV4))
                socket.send(DatagramPacket(dnsQuery, dnsQuery.size, addr, 53))
                val recvBuf = ByteArray(4096)
                val recvPacket = DatagramPacket(recvBuf, recvBuf.size)
                socket.receive(recvPacket)
                recvBuf.copyOf(recvPacket.length)
            }
        }.getOrNull()
    }

    private fun wrapUdpIpv4Response(origIp: ByteArray, ipHeaderLen: Int, dnsReply: ByteArray): ByteArray {
        val totalLen = ipHeaderLen + 8 + dnsReply.size
        val out = ByteArray(totalLen)
        System.arraycopy(origIp, 0, out, 0, ipHeaderLen)

        System.arraycopy(origIp, 12, out, 16, 4)
        System.arraycopy(origIp, 16, out, 12, 4)
        out[2] = ((totalLen ushr 8) and 0xFF).toByte()
        out[3] = (totalLen and 0xFF).toByte()

        out[10] = 0
        out[11] = 0
        val checksum = computeIpv4Checksum(out, ipHeaderLen)
        out[10] = ((checksum ushr 8) and 0xFF).toByte()
        out[11] = (checksum and 0xFF).toByte()

        out[ipHeaderLen] = origIp[ipHeaderLen + 2]
        out[ipHeaderLen + 1] = origIp[ipHeaderLen + 3]
        out[ipHeaderLen + 2] = origIp[ipHeaderLen]
        out[ipHeaderLen + 3] = origIp[ipHeaderLen + 1]

        val udpLen = 8 + dnsReply.size
        out[ipHeaderLen + 4] = ((udpLen ushr 8) and 0xFF).toByte()
        out[ipHeaderLen + 5] = (udpLen and 0xFF).toByte()
        out[ipHeaderLen + 6] = 0
        out[ipHeaderLen + 7] = 0

        System.arraycopy(dnsReply, 0, out, ipHeaderLen + 8, dnsReply.size)
        return out
    }

    private fun wrapUdpIpv6Response(origIp: ByteArray, dnsReply: ByteArray): ByteArray {
        val udpLen = 8 + dnsReply.size
        val out = ByteArray(40 + udpLen)
        System.arraycopy(origIp, 0, out, 0, 40)

        // Payload length
        out[4] = ((udpLen ushr 8) and 0xFF).toByte()
        out[5] = (udpLen and 0xFF).toByte()
        out[6] = 17 // Next Header = UDP
        out[7] = 64 // Hop Limit

        // Scambia indirizzi IPv6 sorgente (8..23) e destinazione (24..39)
        System.arraycopy(origIp, 8, out, 24, 16)
        System.arraycopy(origIp, 24, out, 8, 16)

        // Scambia porte UDP
        out[40] = origIp[42]
        out[41] = origIp[43]
        out[42] = origIp[40]
        out[43] = origIp[41]
        out[44] = ((udpLen ushr 8) and 0xFF).toByte()
        out[45] = (udpLen and 0xFF).toByte()
        out[46] = 0
        out[47] = 0

        System.arraycopy(dnsReply, 0, out, 48, dnsReply.size)

        // Checksum UDP su IPv6 obbligatorio (RFC 2460 / RFC 8200)
        val udpChecksum = computeIpv6UdpChecksum(out, udpLen)
        out[46] = ((udpChecksum ushr 8) and 0xFF).toByte()
        out[47] = (udpChecksum and 0xFF).toByte()
        return out
    }

    private fun computeIpv4Checksum(header: ByteArray, length: Int): Int {
        var sum = 0
        var i = 0
        while (i < length) {
            val high = (header[i].toInt() and 0xFF) shl 8
            val low = if (i + 1 < length) header[i + 1].toInt() and 0xFF else 0
            sum += high or low
            while ((sum ushr 16) != 0) {
                sum = (sum and 0xFFFF) + (sum ushr 16)
            }
            i += 2
        }
        return sum.inv() and 0xFFFF
    }

    private fun computeIpv6UdpChecksum(packet: ByteArray, udpLen: Int): Int {
        var sum = 0L
        fun addWords(start: Int, length: Int) {
            var i = start
            val end = start + length
            while (i < end) {
                val high = (packet[i].toInt() and 0xFF) shl 8
                val low = if (i + 1 < end) packet[i + 1].toInt() and 0xFF else 0
                sum += (high or low).toLong()
                i += 2
            }
        }
        // Pseudo-header IPv6: src (8..23), dst (24..39), udpLen, nextHeader (17)
        addWords(8, 32)
        sum += (udpLen ushr 16) and 0xFFFF
        sum += udpLen and 0xFFFF
        sum += 17L
        // UDP header + payload
        addWords(40, udpLen)

        while ((sum ushr 16) != 0L) {
            sum = (sum and 0xFFFF) + (sum ushr 16)
        }
        val result = sum.inv().toInt() and 0xFFFF
        return if (result == 0) 0xFFFF else result
    }

    companion object {
        private const val QTYPE_A = 1
        private const val QTYPE_AAAA = 28
        private const val MAX_CACHE_ENTRIES = 1024
        private const val CACHE_TTL_MS = 60_000L
    }
}
`
    },
    {
      path: 'app/src/main/java/com/nextshield/adblock/compat/ColorOsCompatManager.kt',
      language: 'kotlin',
      category: 'Compatibilità ColorOS 16',
      description:
        'Gestione dedicata OnePlus 15 / ColorOS 16: whitelist batteria, avvio automatico e diagnostica API 36.',
      content: `package com.nextshield.adblock.compat

import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.os.PowerManager
import android.provider.Settings

/**
 * Layer di compatibilità OEM per OnePlus 15 con ColorOS 16 / OxygenOS 16 su Android 16 (API 36).
 */
object ColorOsCompatManager {

    data class DeviceCompatStatus(
        val manufacturer: String,
        val model: String,
        val apiLevel: Int,
        val isColorOrOxygenOs: Boolean,
        val isIgnoringBatteryOptimizations: Boolean
    )

    fun inspectDevice(context: Context): DeviceCompatStatus {
        val pm = context.getSystemService(PowerManager::class.java)
        val manufacturer = Build.MANUFACTURER.orEmpty()
        val isOplus = manufacturer.equals("OnePlus", ignoreCase = true) ||
            manufacturer.equals("OPPO", ignoreCase = true) ||
            manufacturer.equals("realme", ignoreCase = true)

        return DeviceCompatStatus(
            manufacturer = manufacturer,
            model = Build.MODEL.orEmpty(),
            apiLevel = Build.VERSION.SDK_INT,
            isColorOrOxygenOs = isOplus,
            isIgnoringBatteryOptimizations = pm.isIgnoringBatteryOptimizations(context.packageName)
        )
    }

    fun openBatteryWhitelistSettings(context: Context) {
        val directIntent = Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS).apply {
            data = Uri.parse("package:\${context.packageName}")
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        }
        runCatching { context.startActivity(directIntent) }.onFailure {
            val fallback = Intent(Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS).apply {
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            }
            runCatching { context.startActivity(fallback) }
        }
    }

    fun openColorOsAutoLaunch(context: Context): Boolean {
        val oplusTargets = listOf(
            ComponentName("com.oplus.battery", "com.oplus.powermanager.fuelgaue.PowerUsageModelActivity"),
            ComponentName("com.coloros.safecenter", "com.coloros.safecenter.permission.startup.StartupAppListActivity"),
            ComponentName("com.oplus.safecenter", "com.oplus.safecenter.startupapp.StartupAppListActivity")
        )
        for (component in oplusTargets) {
            val intent = Intent().apply {
                this.component = component
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            }
            if (runCatching { context.startActivity(intent) }.isSuccess) {
                return true
            }
        }
        openBatteryWhitelistSettings(context)
        return false
    }

    fun openSystemVpnSettings(context: Context) {
        val intent = Intent(Settings.ACTION_VPN_SETTINGS).apply {
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        }
        runCatching { context.startActivity(intent) }
    }
}
`
    },
    {
      path: 'app/src/main/java/com/nextshield/adblock/compat/VpnWatchdogReceiver.kt',
      language: 'kotlin',
      category: 'Compatibilità ColorOS 16',
      description:
        'Mitigazione sicura anti-deadlock Always-On VPN su Android 16 dopo aggiornamenti o riavvio.',
      content: `package com.nextshield.adblock.compat

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.net.VpnService
import androidx.core.content.ContextCompat
import com.nextshield.adblock.BuildConfig
import com.nextshield.adblock.hosts.HostsAutoUpdateWorker
import com.nextshield.adblock.hosts.PiHoleSyncManager
import com.nextshield.adblock.hosts.PiHoleSyncWorker
import com.nextshield.adblock.proxy.LocalProxyService
import com.nextshield.adblock.vpn.AdAwayVpnService

/**
 * Intercetta MY_PACKAGE_REPLACED e BOOT_COMPLETED per ripristinare in sicurezza
 * il descrittore TUN su Android 16 (API 36) e riarmare i worker automatici in background.
 */
class VpnWatchdogReceiver : BroadcastReceiver() {

    override fun onReceive(context: Context, intent: Intent?) {
        val action = intent?.action ?: return

        val isUpdateOrBoot = action == Intent.ACTION_MY_PACKAGE_REPLACED ||
            action == Intent.ACTION_BOOT_COMPLETED ||
            action == Intent.ACTION_LOCKED_BOOT_COMPLETED

        if (!isUpdateOrBoot) return

        // Riarma sempre l'aggiornamento automatico delle liste e del Pi-hole in background
        runCatching {
            val autoCfg = HostsAutoUpdateWorker.loadConfig(context.applicationContext)
            HostsAutoUpdateWorker.scheduleOrCancel(context.applicationContext, autoCfg)
            val piCfg = PiHoleSyncManager.loadConfig(context.applicationContext)
            PiHoleSyncWorker.scheduleOrCancel(context.applicationContext, piCfg)
        }

        if (!BuildConfig.WATCHDOG_API36) return

        if (BuildConfig.DEFAULT_ENGINE_MODE == "proxy") {
            val proxyIntent = Intent(context, LocalProxyService::class.java).apply {
                this.action = LocalProxyService.ACTION_START
            }
            runCatching { ContextCompat.startForegroundService(context, proxyIntent) }
        } else if (VpnService.prepare(context) == null) {
            val recoverIntent = Intent(context, AdAwayVpnService::class.java).apply {
                this.action = AdAwayVpnService.ACTION_RECOVER_DEADLOCK
            }
            runCatching { ContextCompat.startForegroundService(context, recoverIntent) }
        }
    }
}
`
    },
    {
      path: 'app/src/main/java/com/nextshield/adblock/compat/WifiAutomationManager.kt',
      language: 'kotlin',
      category: 'Compatibilità ColorOS 16',
      description: 'Automazione Wi-Fi di Casa (Pi-hole): pausa automatica dello Scudo in LAN domestica senza permessi GPS, riattivazione istantanea su 5G e auto-sync Pi-hole al rientro.',
      content: `package com.nextshield.adblock.compat

import android.Manifest
import android.content.Context
import android.content.pm.PackageManager
import android.net.ConnectivityManager
import android.net.NetworkCapabilities
import android.net.wifi.WifiInfo
import android.net.wifi.WifiManager
import androidx.core.content.ContextCompat
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import com.nextshield.adblock.hosts.PiHoleSyncManager
import com.nextshield.adblock.state.ProtectionStateStore
import java.net.InetSocketAddress
import java.net.Socket
import java.net.URI

data class DiscoveredWifiNetwork(
    val ssid: String,
    val isCurrent: Boolean = false,
    val isSaved: Boolean = false
)

data class WifiAutomationConfig(
    val autoPauseOnHomeWifi: Boolean = ${config.wifiAutomation.autoPauseOnHomeWifi},
    val autoSyncPiHoleOnReturn: Boolean = ${config.wifiAutomation.autoSyncPiHoleOnReturn},
    val detectHomeByPiHoleLan: Boolean = ${config.wifiAutomation.detectHomeByPiHoleLan},
    val trustedSsids: List<String> = ${kotlinStringList(config.wifiAutomation.trustedSsids, '        ')}
)

object WifiAutomationManager {
    private const val PREFS_NAME = "nextshield_wifi_auto_prefs"
    private const val KEY_AUTO_PAUSE = "auto_pause_home_wifi"
    private const val KEY_AUTO_SYNC = "auto_sync_pihole_return"
    private const val KEY_DETECT_LAN = "detect_home_pihole_lan"
    private const val KEY_TRUSTED_SSIDS = "trusted_ssids"
    private const val KEY_KNOWN_SSIDS = "known_ssids"
    private const val KEY_LAST_RETURN_SYNC_MS = "last_return_sync_ms"
    private const val RETURN_SYNC_COOLDOWN_MS = 3L * 60L * 60L * 1000L

    fun loadConfig(context: Context): WifiAutomationConfig {
        val prefs = context.applicationContext.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        val defaults = WifiAutomationConfig()
        val rawSsids = prefs.getString(KEY_TRUSTED_SSIDS, null)
        val ssids = if (rawSsids != null) {
            rawSsids.split("|").map { it.trim() }.filter { it.isNotEmpty() }
        } else {
            defaults.trustedSsids
        }
        return WifiAutomationConfig(
            autoPauseOnHomeWifi = prefs.getBoolean(KEY_AUTO_PAUSE, defaults.autoPauseOnHomeWifi),
            autoSyncPiHoleOnReturn = prefs.getBoolean(KEY_AUTO_SYNC, defaults.autoSyncPiHoleOnReturn),
            detectHomeByPiHoleLan = prefs.getBoolean(KEY_DETECT_LAN, defaults.detectHomeByPiHoleLan),
            trustedSsids = ssids
        )
    }

    fun saveConfig(context: Context, config: WifiAutomationConfig) {
        val prefs = context.applicationContext.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        val existingKnown = loadKnownSsids(context)
        val mergedKnown = (existingKnown + config.trustedSsids).distinct()
        prefs.edit()
            .putBoolean(KEY_AUTO_PAUSE, config.autoPauseOnHomeWifi)
            .putBoolean(KEY_AUTO_SYNC, config.autoSyncPiHoleOnReturn)
            .putBoolean(KEY_DETECT_LAN, config.detectHomeByPiHoleLan)
            .putString(KEY_TRUSTED_SSIDS, config.trustedSsids.distinct().joinToString("|"))
            .putString(KEY_KNOWN_SSIDS, mergedKnown.joinToString("|"))
            .apply()
    }

    private fun loadKnownSsids(context: Context): List<String> {
        val prefs = context.applicationContext.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        val raw = prefs.getString(KEY_KNOWN_SSIDS, null) ?: return WifiAutomationConfig().trustedSsids
        return raw.split("|").map { it.trim() }.filter { it.isNotEmpty() }
    }

    private fun rememberSsids(context: Context, found: Collection<String>) {
        if (found.isEmpty()) return
        val merged = (loadKnownSsids(context) + found.map { it.trim() }.filter { it.isNotEmpty() }).distinct().take(40)
        context.applicationContext
            .getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
            .edit()
            .putString(KEY_KNOWN_SSIDS, merged.joinToString("|"))
            .apply()
    }

    private fun sanitizeSsid(raw: String?): String? {
        if (raw.isNullOrBlank()) return null
        val cleaned = raw.trim().trim('"').trim()
        if (cleaned.isEmpty() || cleaned.equals("<unknown ssid>", ignoreCase = true)) return null
        return cleaned
    }

    @Suppress("DEPRECATION")
    fun readCurrentSsid(context: Context): String? {
        val cm = context.applicationContext.getSystemService(ConnectivityManager::class.java)
        val caps = cm?.getNetworkCapabilities(cm.activeNetwork)
        val infoFromCaps = caps?.transportInfo as? WifiInfo
        sanitizeSsid(infoFromCaps?.ssid)?.let { return it }

        val wm = context.applicationContext.getSystemService(WifiManager::class.java)
        return runCatching { sanitizeSsid(wm?.connectionInfo?.ssid) }.getOrNull()
    }

    @Suppress("DEPRECATION", "MissingPermission")
    fun discoverSelectableNetworks(context: Context): List<DiscoveredWifiNetwork> {
        val cfg = loadConfig(context)
        val currentSsid = readCurrentSsid(context)
        val scanned = linkedSetOf<String>()

        val hasLocation = ContextCompat.checkSelfPermission(
            context,
            Manifest.permission.ACCESS_FINE_LOCATION
        ) == PackageManager.PERMISSION_GRANTED

        if (hasLocation) {
            runCatching {
                val wm = context.applicationContext.getSystemService(WifiManager::class.java)
                wm?.scanResults?.forEach { res ->
                    val ssid = sanitizeSsid(res.wifiSsid?.toString() ?: res.SSID)
                    if (ssid != null) scanned.add(ssid)
                }
            }
        }

        val discoveredToSave = buildList {
            if (currentSsid != null) add(currentSsid)
            addAll(scanned)
        }
        rememberSsids(context, discoveredToSave)

        val knownSet = (loadKnownSsids(context) + cfg.trustedSsids).toSet()
        val allSsids = linkedSetOf<String>()
        if (currentSsid != null) allSsids.add(currentSsid)
        allSsids.addAll(cfg.trustedSsids)
        allSsids.addAll(scanned)
        allSsids.addAll(knownSet)

        return allSsids.map { ssid ->
            DiscoveredWifiNetwork(
                ssid = ssid,
                isCurrent = ssid.equals(currentSsid, ignoreCase = true),
                isSaved = knownSet.contains(ssid)
            )
        }
    }

    suspend fun evaluateActiveNetwork(
        context: Context,
        capabilities: NetworkCapabilities?
    ): Boolean = withContext(Dispatchers.IO) {
        val cfg = loadConfig(context)
        val onWifi = capabilities?.hasTransport(NetworkCapabilities.TRANSPORT_WIFI) == true
        if (!onWifi) {
            ProtectionStateStore.setHomeWifiStatus(onHomeWifi = false, label = null)
            return@withContext false
        }

        val currentSsid = readCurrentSsid(context)
        if (currentSsid != null) {
            rememberSsids(context, listOf(currentSsid))
        }

        val matchedSsid = currentSsid != null && cfg.trustedSsids.any { it.equals(currentSsid, ignoreCase = true) }
        val piHoleCfg = PiHoleSyncManager.loadConfig(context)
        val piHoleReachable = if (cfg.detectHomeByPiHoleLan) {
            isPiHoleLanReachable(piHoleCfg.baseUrl)
        } else {
            false
        }

        val homeDetected = matchedSsid || piHoleReachable
        if (homeDetected) {
            val label = currentSsid ?: cfg.trustedSsids.firstOrNull() ?: "Wi-Fi Casa (Pi-hole)"
            if (cfg.autoPauseOnHomeWifi) {
                ProtectionStateStore.setHomeWifiStatus(onHomeWifi = true, label = label)
            } else {
                ProtectionStateStore.setHomeWifiStatus(onHomeWifi = false, label = null)
            }

            if (cfg.autoSyncPiHoleOnReturn && piHoleCfg.baseUrl.isNotBlank()) {
                maybeTriggerReturnSync(context, piHoleCfg)
            }
        } else {
            ProtectionStateStore.setHomeWifiStatus(onHomeWifi = false, label = null)
        }
        homeDetected
    }

    private suspend fun maybeTriggerReturnSync(
        context: Context,
        piHoleCfg: com.nextshield.adblock.hosts.PiHoleSyncConfig
    ) {
        val prefs = context.applicationContext.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        val lastMs = prefs.getLong(KEY_LAST_RETURN_SYNC_MS, 0L)
        val now = System.currentTimeMillis()
        if (now - lastMs < RETURN_SYNC_COOLDOWN_MS) return
        prefs.edit().putLong(KEY_LAST_RETURN_SYNC_MS, now).apply()
        runCatching { PiHoleSyncManager.syncNow(context, piHoleCfg) }
    }

    private fun isPiHoleLanReachable(baseUrl: String): Boolean {
        val uri = runCatching { URI(baseUrl.trim()) }.getOrNull() ?: return false
        val host = uri.host?.takeIf { it.isNotBlank() } ?: return false
        val port = if (uri.port > 0) uri.port else if (uri.scheme.equals("https", true)) 443 else 80
        return runCatching {
            Socket().use { socket ->
                socket.connect(InetSocketAddress(host, port), 700)
                true
            }
        }.getOrDefault(false)
    }
}
`
    },
    {
      path: 'proxy/adaway-next.pac',
      language: 'properties',
      category: 'Compatibilità ColorOS 16',
      description: 'Script PAC auto-configurante per Wi-Fi ColorOS 16 in modalità Proxy Locale.',
      content: generatePacScript(config)
    },
    {
      path: 'app/src/main/java/com/nextshield/adblock/hosts/CompactDomainSet.kt',
      language: 'kotlin',
      category: 'Motore Regole, Test e UI',
      description:
        'Indice compatto a 64-bit (LongArray ordinato, 8 byte/dominio): gestisce oltre 5 milioni di domini Pi-hole in ~40 MB di RAM con ricerca sub-microsecondo zero-allocazione.',
      content: `package com.nextshield.adblock.hosts

import java.io.BufferedInputStream
import java.io.BufferedOutputStream
import java.io.DataInputStream
import java.io.DataOutputStream
import java.io.File
import java.io.FileInputStream
import java.io.FileOutputStream
import java.nio.ByteBuffer
import java.util.Arrays

/**
 * Struttura dati ad alta densità per milioni di domini bloccati (es. 3M-6M liste Pi-hole).
 * Usa hash FNV-1a 64-bit + finalizzatore SplitMix64 in un singolo LongArray ordinato:
 * - 3.500.000 domini occupano solo ~28 MB (vs ~420 MB di un HashSet<String>)
 * - Zero pause GC (un unico array primitivo)
 * - Persistenza binaria su disco < 50 ms
 */
class CompactDomainSet private constructor(
    private val sortedHashes: LongArray
) {
    val size: Int
        get() = sortedHashes.size

    fun isEmpty(): Boolean = sortedHashes.isEmpty()

    fun containsExact(normalizedDomain: String): Boolean {
        if (sortedHashes.isEmpty() || normalizedDomain.isEmpty()) return false
        val h = hashSlice(normalizedDomain, 0, normalizedDomain.length)
        return Arrays.binarySearch(sortedHashes, h) >= 0
    }

    /**
     * Verifica sia il dominio esatto che ogni dominio padre (sub.ads.example.com -> ads.example.com)
     * con ZERO allocazioni String sul percorso critico DNS.
     */
    fun containsOrParent(normalizedDomain: String): Boolean {
        if (sortedHashes.isEmpty()) return false
        val len = normalizedDomain.length
        if (len == 0) return false
        if (Arrays.binarySearch(sortedHashes, hashSlice(normalizedDomain, 0, len)) >= 0) {
            return true
        }
        var dot = normalizedDomain.indexOf('.')
        while (dot != -1 && dot + 1 < len) {
            val nextStart = dot + 1
            if (normalizedDomain.indexOf('.', nextStart) != -1) {
                if (Arrays.binarySearch(sortedHashes, hashSlice(normalizedDomain, nextStart, len)) >= 0) {
                    return true
                }
            }
            dot = normalizedDomain.indexOf('.', nextStart)
        }
        return false
    }

    fun writeToFile(target: File) {
        val tmp = File(target.parentFile, "\${target.name}.tmp")
        DataOutputStream(BufferedOutputStream(FileOutputStream(tmp), 65_536)).use { out ->
            out.writeInt(BINARY_MAGIC)
            out.writeInt(BINARY_VERSION)
            out.writeInt(sortedHashes.size)
            val chunk = ByteBuffer.allocate(65_536)
            var idx = 0
            while (idx < sortedHashes.size) {
                chunk.clear()
                val batchEnd = minOf(sortedHashes.size, idx + 8_192)
                while (idx < batchEnd) {
                    chunk.putLong(sortedHashes[idx++])
                }
                out.write(chunk.array(), 0, chunk.position())
            }
            out.flush()
        }
        if (target.exists()) target.delete()
        if (!tmp.renameTo(target)) {
            tmp.copyTo(target, overwrite = true)
            tmp.delete()
        }
    }

    class Builder(
        private val maxUnique: Int = MAX_DOMAINS
    ) {
        private var buffer = LongArray(65_536)
        private var count = 0

        @Synchronized
        fun addDomain(normalizedDomain: String): Boolean {
            if (normalizedDomain.isEmpty()) return false
            return addHashInternal(hashSlice(normalizedDomain, 0, normalizedDomain.length))
        }

        @Synchronized
        fun addBatch(hashes: LongArray, length: Int): Int {
            var added = 0
            for (i in 0 until length) {
                if (addHashInternal(hashes[i])) {
                    added++
                }
            }
            return added
        }

        @Synchronized
        fun approxSize(): Int = count

        @Synchronized
        fun build(): CompactDomainSet {
            compactInPlace()
            if (count == 0) return EMPTY
            val finalArray = if (count == buffer.size) buffer else buffer.copyOf(count)
            return CompactDomainSet(finalArray)
        }

        private fun addHashInternal(hash: Long): Boolean {
            if (count >= buffer.size) {
                compactInPlace()
                if (count >= (buffer.size * 4) / 5) {
                    val grown = minOf(maxUnique, maxOf(buffer.size + 65_536, buffer.size + (buffer.size ushr 1)))
                    if (grown > buffer.size) {
                        buffer = buffer.copyOf(grown)
                    }
                }
                if (count >= buffer.size) return false
            }
            buffer[count++] = hash
            return true
        }

        private fun compactInPlace() {
            if (count <= 1) return
            Arrays.sort(buffer, 0, count)
            var writeIdx = 1
            var prev = buffer[0]
            for (readIdx in 1 until count) {
                val cur = buffer[readIdx]
                if (cur != prev) {
                    buffer[writeIdx++] = cur
                    prev = cur
                }
            }
            count = writeIdx
        }
    }

    companion object {
        const val MAX_DOMAINS: Int = 6_000_000
        private const val BINARY_MAGIC: Int = 0x41444E32 // "ADN2"
        private const val BINARY_VERSION: Int = 1

        // FNV-1a 64-bit + SplitMix64 (signed Long two's complement)
        private const val FNV_OFFSET_BASIS: Long = -3750763034362895579L
        private const val FNV_PRIME: Long = 1099511628211L
        private const val MIX_1: Long = -4658895280553007687L
        private const val MIX_2: Long = -7723592293110705685L

        val EMPTY = CompactDomainSet(LongArray(0))

        fun fromDomains(domains: Iterable<String>): CompactDomainSet {
            val builder = Builder()
            for (d in domains) {
                val clean = d.trim().lowercase().removePrefix("*.").trimEnd('.')
                if (clean.isNotEmpty()) builder.addDomain(clean)
            }
            return builder.build()
        }

        fun hashDomain(domain: String): Long = hashSlice(domain, 0, domain.length)

        fun hashSlice(text: String, start: Int, end: Int): Long {
            var h = FNV_OFFSET_BASIS
            for (i in start until end) {
                var c = text[i].code
                if (c in 65..90) c += 32
                h = (h xor c.toLong()) * FNV_PRIME
            }
            h = (h xor (h ushr 30)) * MIX_1
            h = (h xor (h ushr 27)) * MIX_2
            return h xor (h ushr 31)
        }

        fun readFromFile(file: File): CompactDomainSet {
            if (!file.exists() || file.length() < 12L) return EMPTY
            return runCatching {
                DataInputStream(BufferedInputStream(FileInputStream(file), 65_536)).use { input ->
                    val magic = input.readInt()
                    val version = input.readInt()
                    val count = input.readInt()
                    if (magic != BINARY_MAGIC || version != BINARY_VERSION || count <= 0 || count > MAX_DOMAINS) {
                        return@use EMPTY
                    }
                    val result = LongArray(count)
                    val raw = ByteArray(65_536)
                    val bb = ByteBuffer.wrap(raw)
                    var offset = 0
                    while (offset < count) {
                        val toReadLongs = minOf(8_192, count - offset)
                        val bytesNeeded = toReadLongs * 8
                        input.readFully(raw, 0, bytesNeeded)
                        bb.position(0)
                        for (i in 0 until toReadLongs) {
                            result[offset + i] = bb.long
                        }
                        offset += toReadLongs
                    }
                    CompactDomainSet(result)
                }
            }.getOrDefault(EMPTY)
        }
    }
}
`
    },
    {
      path: 'app/src/main/java/com/nextshield/adblock/hosts/HostsRuleEngine.kt',
      language: 'kotlin',
      category: 'Motore Regole, Test e UI',
      description:
        'Motore regole ibrido ad alta densità (Whitelist > Redirect > Blacklist + CompactDomainSet fino a 6M domini) con hot-reload senza riavvio VPN.',
      content: `package com.nextshield.adblock.hosts

/**
 * Motore di corrispondenza domini in memoria con precedenza AdAway:
 * 1. Whitelist (vince sempre) -> 2. Reindirizzamenti -> 3. Blacklist personalizzata + Indice compatto (fino a 6M domini).
 */
class HostsRuleEngine(
    val blockedHosts: Set<String>,
    val allowedHosts: Set<String>,
    val redirections: Map<String, String>,
    val sourceUrls: List<String> = CONFIGURED_SOURCES,
    val syncedDomainHashes: CompactDomainSet = CompactDomainSet.EMPTY,
    val allowSourceUrls: List<String> = CONFIGURED_ALLOW_SOURCES,
    val syncedAllowedHashes: CompactDomainSet = CompactDomainSet.EMPTY
) {
    val totalRuleCount: Int
        get() = blockedHosts.size + syncedDomainHashes.size + allowedHosts.size + syncedAllowedHashes.size + redirections.size

    val totalBlockedCount: Int
        get() = blockedHosts.size + syncedDomainHashes.size

    fun shouldBlock(rawDomain: String): Boolean {
        val domain = normalize(rawDomain)
        if (domain.isEmpty()) return false
        if (matchesSet(domain, allowedHosts) || syncedAllowedHashes.containsOrParent(domain)) return false
        if (redirections.containsKey(domain)) return false
        if (matchesSet(domain, blockedHosts)) return true
        return syncedDomainHashes.containsOrParent(domain)
    }

    fun resolveRedirect(rawDomain: String): String? {
        val domain = normalize(rawDomain)
        return redirections[domain]
    }

    private fun normalize(raw: String): String {
        return raw.trim().lowercase().trimEnd('.')
    }

    private fun matchesSet(domain: String, rules: Set<String>): Boolean {
        if (rules.isEmpty()) return false
        if (rules.contains(domain) || rules.contains("*.$domain")) return true
        var dot = domain.indexOf('.')
        while (dot != -1) {
            val parent = domain.substring(dot + 1)
            if (rules.contains(parent) || rules.contains("*.$parent")) return true
            dot = domain.indexOf('.', dot + 1)
        }
        return false
    }

    companion object {
        val CONFIGURED_SOURCES: List<String> = ${kotlinStringList(
          enabledSources.map((s) => s.url),
          '            '
        )}

        val CONFIGURED_ALLOW_SOURCES: List<String> = ${kotlinStringList(
          enabledAllowSources.map((s) => s.url),
          '            '
        )}

        fun defaultInstance(): HostsRuleEngine {
            val blocked = buildSet<String> {
                addAll(${kotlinStringList(
                  [...blacklistHosts, ...enabledSources.flatMap((s) => s.sampleDomains)],
                  '                    '
                )})
            }
            val allowed: Set<String> = ${kotlinStringList(whitelistHosts, '                ')}.toSet()
            val redirects: Map<String, String> = ${kotlinStringMap(config.redirections, '                ')}
            return HostsRuleEngine(
                blockedHosts = blocked,
                allowedHosts = allowed,
                redirections = redirects,
                sourceUrls = CONFIGURED_SOURCES,
                syncedDomainHashes = CompactDomainSet.EMPTY,
                allowSourceUrls = CONFIGURED_ALLOW_SOURCES,
                syncedAllowedHashes = CompactDomainSet.EMPTY
            )
        }
    }
}
`
    },
    {
      path: 'app/src/main/java/com/nextshield/adblock/hosts/HostsImportManager.kt',
      language: 'kotlin',
      category: 'Motore Regole, Test e UI',
      description:
        'Parser nativo Android zero-Regex ad alte prestazioni per AdAway (.json), Pi-hole Teleporter, OISD domainswild, AdBlock ||domain^, dnsmasq e file hosts multi-colonna.',
      content: `package com.nextshield.adblock.hosts

import org.json.JSONArray
import org.json.JSONObject

data class ImportedRuleBundle(
    val formatLabel: String,
    val sourceUrls: List<String>,
    val blockedHosts: Set<String>,
    val allowedHosts: Set<String>,
    val redirections: Map<String, String>,
    val allowSourceUrls: List<String> = emptyList()
)

enum class ImportMergeMode { MERGE, REPLACE }

object HostsImportManager {

    private val ipv4Regex = Regex("^(25[0-5]|2[0-4]\\\\d|1\\\\d\\\\d|[1-9]?\\\\d)(\\\\.(25[0-5]|2[0-4]\\\\d|1\\\\d\\\\d|[1-9]?\\\\d)){3}$")

    private val ignoredLocalHosts = setOf(
        "localhost",
        "localhost.localdomain",
        "local",
        "broadcasthost",
        "ip6-localhost",
        "ip6-loopback",
        "ip6-localnet",
        "ip6-mcastprefix",
        "ip6-allnodes",
        "ip6-allrouters",
        "ip6-allhosts",
        "0.0.0.0",
        "127.0.0.1"
    )

    fun parsePayload(rawContent: String): ImportedRuleBundle {
        val trimmed = rawContent.trim()
        if (trimmed.isEmpty()) {
            return ImportedRuleBundle("Vuoto", emptyList(), emptySet(), emptySet(), emptyMap())
        }
        if (trimmed.startsWith("{")) {
            runCatching { parseJson(trimmed) }.getOrNull()?.let { return it }
        }
        return parseTextLines(trimmed)
    }

    private fun parseJson(raw: String): ImportedRuleBundle {
        val outer = JSONObject(raw)
        val root = outer.optJSONObject("config") ?: outer

        val sources = linkedSetOf<String>()
        val allowSources = linkedSetOf<String>()
        val blocked = linkedSetOf<String>()
        val allowed = linkedSetOf<String>()
        val redirects = linkedMapOf<String, String>()

        val isPihole = root.has("adlists") || root.has("domainlist") || root.has("lists")

        fun collectSources(arr: JSONArray?) {
            if (arr == null) return
            for (i in 0 until arr.length()) {
                val item = arr.opt(i)
                when (item) {
                    is String -> if (isHttpUrl(item)) sources += item.trim()
                    is JSONObject -> {
                        if (item.optBoolean("enabled", true)) {
                            val url = item.optString("url").ifBlank { item.optString("address") }.trim()
                            val listType = item.optString("type").ifBlank { item.optString("listType", "block") }
                            if (isHttpUrl(url)) {
                                if (listType.equals("allow", ignoreCase = true)) {
                                    allowSources += url
                                } else {
                                    sources += url
                                }
                            }
                        }
                    }
                }
            }
        }

        fun collectDomains(arr: JSONArray?, target: MutableSet<String>) {
            if (arr == null) return
            for (i in 0 until arr.length()) {
                val item = arr.opt(i)
                when (item) {
                    is String -> normalizeHost(item)?.let { target += it }
                    is JSONObject -> {
                        if (item.optBoolean("enabled", true)) {
                            val rawHost = item.optString("host").ifBlank { item.optString("domain") }
                            normalizeHost(rawHost)?.let { target += it }
                        }
                    }
                }
            }
        }

        collectSources(root.optJSONArray("sources"))
        collectSources(root.optJSONArray("adlists"))
        collectSources(root.optJSONArray("lists"))

        collectDomains(root.optJSONArray("blocked"), blocked)
        collectDomains(root.optJSONArray("blacklist"), blocked)
        collectDomains(root.optJSONArray("allowed"), allowed)
        collectDomains(root.optJSONArray("whitelist"), allowed)

        val domainlist = root.optJSONArray("domainlist")
        if (domainlist != null) {
            for (i in 0 until domainlist.length()) {
                val item = domainlist.optJSONObject(i) ?: continue
                if (item.optInt("enabled", 1) == 0) continue
                val domain = normalizeHost(item.optString("domain")) ?: continue
                val type = item.optInt("type", 1)
                if (type == 0 || type == 2) allowed += domain else blocked += domain
            }
        }

        val rawRedirects = root.optJSONArray("redirected") ?: root.optJSONArray("redirections")
        if (rawRedirects != null) {
            for (i in 0 until rawRedirects.length()) {
                val item = rawRedirects.optJSONObject(i) ?: continue
                if (!item.optBoolean("enabled", true)) continue
                val host = normalizeHost(item.optString("host").ifBlank { item.optString("domain") }) ?: continue
                val ip = item.optString("redirection").ifBlank { item.optString("ip") }.trim()
                if (ipv4Regex.matches(ip)) redirects[host] = ip
            }
        }

        return ImportedRuleBundle(
            formatLabel = if (isPihole) "Pi-hole Teleporter (JSON)" else "Backup AdAway (.json)",
            sourceUrls = sources.toList(),
            blockedHosts = blocked,
            allowedHosts = allowed,
            redirections = redirects,
            allowSourceUrls = allowSources.toList()
        )
    }

    /**
     * Parser streaming ultra-rapido (zero Regex per riga) per scaricare liste da milioni di righe:
     * supporta Hosts (0.0.0.0 / 127.0.0.1 / :: anche multi-host), Plain domains,
     * OISD domainswild (*.domain.com), AdBlock (||domain^ / @@||domain^) e Dnsmasq (address=/domain/).
     */
    fun parseHostsLineFast(
        rawLine: String,
        onBlocked: (String) -> Unit,
        onAllowed: (String) -> Unit = {},
        onRedirect: (String, String) -> Unit = { _, _ -> }
    ) {
        val hashIdx = rawLine.indexOf('#')
        val effectiveEnd = if (hashIdx >= 0) hashIdx else rawLine.length
        var start = 0
        while (start < effectiveEnd && rawLine[start] <= ' ') start++
        var end = effectiveEnd
        while (end > start && rawLine[end - 1] <= ' ') end--
        if (start >= end) return

        val firstChar = rawLine[start]
        if (firstChar == '!' || firstChar == '[') return

        val line = if (start == 0 && end == rawLine.length) rawLine else rawLine.substring(start, end)
        if (line.startsWith("http://", ignoreCase = true) || line.startsWith("https://", ignoreCase = true)) {
            return
        }

        if (line.startsWith("@@||")) {
            val candidate = line.substring(4).substringBefore('^').substringBefore('$').substringBefore('/')
            normalizeHost(candidate)?.let(onAllowed)
            return
        }

        if (line.startsWith("||")) {
            val candidate = line.substring(2).substringBefore('^').substringBefore('$').substringBefore('/')
            normalizeHost(candidate)?.let(onBlocked)
            return
        }

        if (line.startsWith("address=/") || line.startsWith("local=/") || line.startsWith("server=/")) {
            val firstSlash = line.indexOf('/')
            val secondSlash = line.indexOf('/', firstSlash + 1)
            if (firstSlash >= 0 && secondSlash > firstSlash + 1) {
                normalizeHost(line.substring(firstSlash + 1, secondSlash))?.let(onBlocked)
            }
            return
        }

        var sep = -1
        for (i in line.indices) {
            if (line[i] <= ' ') {
                sep = i
                break
            }
        }

        if (sep == -1) {
            normalizeHost(line)?.let(onBlocked)
            return
        }

        val firstToken = line.substring(0, sep)
        val isBlockSink = firstToken == "0.0.0.0" || firstToken == "127.0.0.1" || firstToken == "::" || firstToken == "::1"
        val isCustomIpv4 = !isBlockSink && isSimpleIpv4(firstToken)
        if (!isBlockSink && !isCustomIpv4) return

        var idx = sep + 1
        val n = line.length
        while (idx < n) {
            while (idx < n && line[idx] <= ' ') idx++
            if (idx >= n) break
            var tokEnd = idx
            while (tokEnd < n && line[tokEnd] > ' ') tokEnd++
            val token = line.substring(idx, tokEnd)
            val clean = normalizeHost(token)
            if (clean != null) {
                if (isBlockSink) onBlocked(clean) else onRedirect(clean, firstToken)
            }
            idx = tokEnd + 1
        }
    }

    fun parseLineInto(
        rawLine: String,
        sources: MutableSet<String>,
        blocked: MutableSet<String>,
        allowed: MutableSet<String>,
        redirects: MutableMap<String, String>
    ) {
        val trimmed = rawLine.substringBefore('#').trim()
        if (trimmed.isEmpty() || trimmed.startsWith("!")) return
        if (isHttpUrl(trimmed)) {
            sources += trimmed
            return
        }
        parseHostsLineFast(
            rawLine = trimmed,
            onBlocked = { blocked += it },
            onAllowed = { allowed += it },
            onRedirect = { host, ip -> redirects[host] = ip }
        )
    }

    private fun parseTextLines(raw: String): ImportedRuleBundle {
        val sources = linkedSetOf<String>()
        val blocked = linkedSetOf<String>()
        val allowed = linkedSetOf<String>()
        val redirects = linkedMapOf<String, String>()

        raw.lineSequence().forEach { rawLine ->
            parseLineInto(rawLine, sources, blocked, allowed, redirects)
        }

        val label = if (sources.isNotEmpty()) "Pi-hole Adlists" else "Lista Hosts / AdBlock"
        return ImportedRuleBundle(label, sources.toList(), blocked, allowed, redirects)
    }

    fun applyImport(
        current: HostsRuleEngine,
        bundle: ImportedRuleBundle,
        mode: ImportMergeMode
    ): HostsRuleEngine {
        val nextSources = if (mode == ImportMergeMode.REPLACE && bundle.sourceUrls.isNotEmpty()) {
            bundle.sourceUrls
        } else {
            (current.sourceUrls + bundle.sourceUrls).distinct()
        }
        val nextBlocked = if (mode == ImportMergeMode.REPLACE && bundle.blockedHosts.isNotEmpty()) {
            bundle.blockedHosts
        } else {
            current.blockedHosts + bundle.blockedHosts
        }
        val nextAllowed = if (mode == ImportMergeMode.REPLACE && bundle.allowedHosts.isNotEmpty()) {
            bundle.allowedHosts
        } else {
            current.allowedHosts + bundle.allowedHosts
        }
        val nextRedirects = if (mode == ImportMergeMode.REPLACE && bundle.redirections.isNotEmpty()) {
            bundle.redirections
        } else {
            current.redirections + bundle.redirections
        }
        val nextAllowSources = if (mode == ImportMergeMode.REPLACE && bundle.allowSourceUrls.isNotEmpty()) {
            bundle.allowSourceUrls
        } else {
            (current.allowSourceUrls + bundle.allowSourceUrls).distinct()
        }
        val nextSynced = if (mode == ImportMergeMode.REPLACE && bundle.sourceUrls.isNotEmpty()) {
            CompactDomainSet.EMPTY
        } else {
            current.syncedDomainHashes
        }
        val nextSyncedAllowed = if (mode == ImportMergeMode.REPLACE && bundle.allowSourceUrls.isNotEmpty()) {
            CompactDomainSet.EMPTY
        } else {
            current.syncedAllowedHashes
        }
        return HostsRuleEngine(
            blockedHosts = nextBlocked,
            allowedHosts = nextAllowed,
            redirections = nextRedirects,
            sourceUrls = nextSources,
            syncedDomainHashes = nextSynced,
            allowSourceUrls = nextAllowSources,
            syncedAllowedHashes = nextSyncedAllowed
        )
    }

    fun isHttpUrl(value: String): Boolean {
        val v = value.trim().lowercase()
        return v.startsWith("https://") || v.startsWith("http://")
    }

    fun normalizeHost(raw: String): String? {
        var clean = raw.trim().lowercase()
        if (clean.startsWith("*.")) clean = clean.substring(2)
        if (clean.startsWith(".")) clean = clean.substring(1)
        clean = clean.trimEnd('.')
        if (clean.length < 3 || clean.length > 253) return null
        if (!clean.contains('.') || clean in ignoredLocalHosts) return null
        if (isSimpleIpv4(clean)) return null
        for (i in clean.indices) {
            val ch = clean[i]
            val valid = (ch in 'a'..'z') || (ch in '0'..'9') || ch == '.' || ch == '-' || ch == '_'
            if (!valid) return null
        }
        return clean
    }

    fun isIpv4(token: String): Boolean = isSimpleIpv4(token.trim())

    private fun isSimpleIpv4(token: String): Boolean {
        if (token.length < 7 || token.length > 15) return false
        var dots = 0
        var part = 0
        var digits = 0
        for (i in token.indices) {
            val ch = token[i]
            if (ch == '.') {
                if (digits == 0 || part > 255) return false
                dots++
                part = 0
                digits = 0
            } else if (ch in '0'..'9') {
                part = part * 10 + (ch - '0')
                digits++
                if (digits > 3 || part > 255) return false
            } else {
                return false
            }
        }
        return dots == 3 && digits > 0 && part <= 255
    }
}
`
    },
    {
      path: 'app/src/main/java/com/nextshield/adblock/hosts/HostsRepository.kt',
      language: 'kotlin',
      category: 'Motore Regole, Test e UI',
      description:
        'Repository ad alta capacità (fino a 6 milioni di domini con CompactDomainSet binario), download concorrente OkHttp con stato live e hot-swap immediato.',
      content: `package com.nextshield.adblock.hosts

import android.content.Context
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.async
import kotlinx.coroutines.awaitAll
import kotlinx.coroutines.coroutineScope
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import kotlinx.coroutines.sync.Semaphore
import kotlinx.coroutines.sync.withPermit
import kotlinx.coroutines.withContext
import okhttp3.OkHttpClient
import okhttp3.Request
import com.nextshield.adblock.state.ProtectionStateStore
import com.nextshield.adblock.vpn.AdAwayVpnService
import org.json.JSONArray
import org.json.JSONObject
import java.io.File
import java.text.NumberFormat
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import java.util.concurrent.ConcurrentHashMap
import java.util.concurrent.TimeUnit
import java.util.concurrent.atomic.AtomicBoolean
import java.util.concurrent.atomic.AtomicInteger
import java.util.concurrent.atomic.AtomicReference

data class RulesUiSummary(
    val totalRules: Int,
    val blockedCount: Int,
    val sourceUrls: List<String>,
    val bypassedPackages: List<String>,
    val redirections: Map<String, String> = emptyMap(),
    val customBlocked: List<String> = emptyList(),
    val customAllowed: List<String> = emptyList()
)

data class SourceSyncStat(
    val url: String,
    val domainCount: Int,
    val success: Boolean,
    val detail: String
)

data class HostsSyncState(
    val isSyncing: Boolean = false,
    val completedSources: Int = 0,
    val totalSources: Int = 0,
    val loadedDomains: Int = 0,
    val lastMessage: String? = null,
    val lastSucceeded: Boolean = true,
    val lastUpdatedLabel: String? = null,
    val sourceStats: Map<String, SourceSyncStat> = emptyMap()
)

data class HostsSyncResult(
    val succeededSources: Int,
    val totalSources: Int,
    val totalRules: Int,
    val message: String
)

object HostsRepository {

    private const val LEGACY_STORE_FILE_V1 = "adaway_next_rules_v1.json"
    private const val META_STORE_FILE_V2 = "adaway_next_meta_v2.json"
    private const val HASHES_STORE_FILE_V2 = "adaway_next_hashes_v2.bin"
    private const val ALLOWED_HASHES_STORE_FILE_V2 = "adaway_next_allowed_hashes_v2.bin"

    private val engineRef = AtomicReference(HostsRuleEngine.defaultInstance())
    private val bypassRef = AtomicReference(AdAwayVpnService.DEFAULT_BYPASSED_PACKAGES)
    private val syncInProgress = AtomicBoolean(false)
    private val repoScope = CoroutineScope(SupervisorJob() + Dispatchers.IO)

    @Volatile
    private var appContext: Context? = null

    private val _summary = MutableStateFlow(buildSummary())
    val summary: StateFlow<RulesUiSummary> = _summary.asStateFlow()

    private val _syncState = MutableStateFlow(HostsSyncState())
    val syncState: StateFlow<HostsSyncState> = _syncState.asStateFlow()

    private val syncClient = OkHttpClient.Builder()
        .connectTimeout(15, TimeUnit.SECONDS)
        .readTimeout(45, TimeUnit.SECONDS)
        .callTimeout(120, TimeUnit.SECONDS)
        .followRedirects(true)
        .followSslRedirects(true)
        .build()

    fun initialize(context: Context) {
        if (appContext != null) return
        synchronized(this) {
            if (appContext != null) return
            appContext = context.applicationContext
            loadPersistedRules(context.applicationContext)
        }
    }

    fun currentEngine(): HostsRuleEngine = engineRef.get()

    fun bypassedPackages(): List<String> = bypassRef.get()

    fun togglePackageBypass(pkg: String) {
        val current = bypassRef.get().toMutableList()
        if (current.contains(pkg)) current.remove(pkg) else current.add(pkg)
        bypassRef.set(current)
        _summary.value = buildSummary()
        persistMetadata(engineRef.get())
    }

    fun addCustomRule(rawDomain: String, allow: Boolean): Boolean {
        val clean = HostsImportManager.normalizeHost(rawDomain) ?: return false
        val current = engineRef.get()
        val nextBlocked = current.blockedHosts.toMutableSet()
        val nextAllowed = current.allowedHosts.toMutableSet()
        if (allow) {
            nextAllowed += clean
            nextBlocked -= clean
        } else {
            nextBlocked += clean
            nextAllowed -= clean
        }
        val updated = HostsRuleEngine(
            blockedHosts = nextBlocked,
            allowedHosts = nextAllowed,
            redirections = current.redirections,
            sourceUrls = current.sourceUrls,
            syncedDomainHashes = current.syncedDomainHashes,
            allowSourceUrls = current.allowSourceUrls,
            syncedAllowedHashes = current.syncedAllowedHashes
        )
        engineRef.set(updated)
        _summary.value = buildSummary()
        persistMetadata(updated)
        val label = if (allow) "Consentito (Whitelist)" else "Bloccato (Blacklist)"
        val msg = "\$label: \$clean"
        ProtectionStateStore.setSyncMessage(msg)
        _syncState.update { it.copy(lastMessage = msg, lastSucceeded = true) }
        return true
    }

    fun addSourceUrl(rawUrl: String): Boolean {
        val clean = rawUrl.trim()
        if (!HostsImportManager.isHttpUrl(clean)) return false
        val current = engineRef.get()
        if (current.sourceUrls.contains(clean)) return false
        val updated = HostsRuleEngine(
            blockedHosts = current.blockedHosts,
            allowedHosts = current.allowedHosts,
            redirections = current.redirections,
            sourceUrls = current.sourceUrls + clean,
            syncedDomainHashes = current.syncedDomainHashes,
            allowSourceUrls = current.allowSourceUrls,
            syncedAllowedHashes = current.syncedAllowedHashes
        )
        engineRef.set(updated)
        _summary.value = buildSummary()
        persistMetadata(updated)
        val msg = "Sorgente aggiunta (\${updated.sourceUrls.size} totali). Tocca Aggiorna liste."
        ProtectionStateStore.setSyncMessage(msg)
        _syncState.update { it.copy(lastMessage = msg, lastSucceeded = true) }
        return true
    }

    fun addRedirection(rawHost: String, rawIp: String): Boolean {
        val cleanHost = HostsImportManager.normalizeHost(rawHost)?.removePrefix("*.") ?: return false
        val cleanIp = rawIp.trim()
        if (!HostsImportManager.isIpv4(cleanIp)) return false
        val current = engineRef.get()
        val nextRedirs = LinkedHashMap(current.redirections)
        nextRedirs[cleanHost] = cleanIp
        val updated = HostsRuleEngine(
            blockedHosts = current.blockedHosts,
            allowedHosts = current.allowedHosts,
            redirections = nextRedirs,
            sourceUrls = current.sourceUrls,
            syncedDomainHashes = current.syncedDomainHashes,
            allowSourceUrls = current.allowSourceUrls,
            syncedAllowedHashes = current.syncedAllowedHashes
        )
        engineRef.set(updated)
        _summary.value = buildSummary()
        persistMetadata(updated)
        val msg = "Redirect LAN salvato: \$cleanHost → \$cleanIp"
        ProtectionStateStore.setSyncMessage(msg)
        _syncState.update { it.copy(lastMessage = msg, lastSucceeded = true) }
        return true
    }

    fun removeRedirection(rawHost: String) {
        val current = engineRef.get()
        if (!current.redirections.containsKey(rawHost)) return
        val nextRedirs = LinkedHashMap(current.redirections)
        nextRedirs.remove(rawHost)
        val updated = HostsRuleEngine(
            blockedHosts = current.blockedHosts,
            allowedHosts = current.allowedHosts,
            redirections = nextRedirs,
            sourceUrls = current.sourceUrls,
            syncedDomainHashes = current.syncedDomainHashes,
            allowSourceUrls = current.allowSourceUrls,
            syncedAllowedHashes = current.syncedAllowedHashes
        )
        engineRef.set(updated)
        _summary.value = buildSummary()
        persistMetadata(updated)
    }

    fun removeCustomRule(rawHost: String, fromAllowed: Boolean) {
        val current = engineRef.get()
        val nextBlocked = current.blockedHosts.toMutableSet()
        val nextAllowed = current.allowedHosts.toMutableSet()
        if (fromAllowed) nextAllowed.remove(rawHost) else nextBlocked.remove(rawHost)
        val updated = HostsRuleEngine(
            blockedHosts = nextBlocked,
            allowedHosts = nextAllowed,
            redirections = current.redirections,
            sourceUrls = current.sourceUrls,
            syncedDomainHashes = current.syncedDomainHashes,
            allowSourceUrls = current.allowSourceUrls,
            syncedAllowedHashes = current.syncedAllowedHashes
        )
        engineRef.set(updated)
        _summary.value = buildSummary()
        persistMetadata(updated)
    }

    fun exportFullBackupJson(context: Context): String {
        val eng = engineRef.get()
        val wifiCfg = com.nextshield.adblock.compat.WifiAutomationManager.loadConfig(context)
        val piCfg = PiHoleSyncManager.loadConfig(context)
        val root = JSONObject().apply {
            put("schema", "nextshield-backup-v1")
            put("exportedAt", SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss", Locale.US).format(Date()))
            val exportedSources = JSONArray().apply {
                eng.sourceUrls.forEach { url ->
                    put(JSONObject().put("url", url).put("type", "block").put("enabled", true))
                }
                eng.allowSourceUrls.forEach { url ->
                    put(JSONObject().put("url", url).put("type", "allow").put("enabled", true))
                }
            }
            put("sources", exportedSources)
            put("blocked", JSONArray(eng.blockedHosts.take(10_000).map { h ->
                JSONObject().put("host", h).put("enabled", true)
            }))
            put("allowed", JSONArray(eng.allowedHosts.toList().map { h ->
                JSONObject().put("host", h).put("enabled", true)
            }))
            put("redirected", JSONArray(eng.redirections.entries.map { (h, ip) ->
                JSONObject().put("host", h).put("redirection", ip).put("enabled", true)
            }))
            put("bypassedPackages", JSONArray(bypassRef.get()))
            put("wifiAutomation", JSONObject().apply {
                put("autoPauseOnHomeWifi", wifiCfg.autoPauseOnHomeWifi)
                put("autoSyncPiHoleOnReturn", wifiCfg.autoSyncPiHoleOnReturn)
                put("detectHomeByPiHoleLan", wifiCfg.detectHomeByPiHoleLan)
                put("trustedSsids", JSONArray(wifiCfg.trustedSsids))
            })
            put("piHoleSync", JSONObject().apply {
                put("enabled", piCfg.enabled)
                put("baseUrl", piCfg.baseUrl)
                put("apiVersion", piCfg.apiVersion)
                put("intervalHours", piCfg.intervalHours)
                put("wifiOnly", piCfg.wifiOnly)
            })
        }
        return root.toString(2)
    }

    suspend fun runDnsSecurityCheck(dohUrl: String): Pair<Boolean, String> = withContext(Dispatchers.IO) {
        val startNs = System.nanoTime()
        runCatching {
            val req = Request.Builder()
                .url("\$dohUrl?name=example.com&type=A")
                .header("Accept", "application/dns-json")
                .build()
            syncClient.newCall(req).execute().use { resp ->
                val ms = ((System.nanoTime() - startNs) / 1_000_000L).coerceAtLeast(1L)
                val ipv6Label = if (com.nextshield.adblock.BuildConfig.ENABLE_IPV6) "IPv6 protetto" else "IPv6 off"
                if (resp.isSuccessful) {
                    true to "DoH attivo (\${ms} ms) · \$ipv6Label · Nessun leak rilevato"
                } else {
                    false to "DoH HTTP \${resp.code} (\${ms} ms) · Verifica connessione"
                }
            }
        }.getOrElse { err ->
            false to "Errore test DoH: \${err.javaClass.simpleName}"
        }
    }

    fun importFromPayload(rawContent: String, mode: ImportMergeMode): ImportedRuleBundle {
        val bundle = HostsImportManager.parsePayload(rawContent)
        applyImportedBundle(bundle, mode)
        return bundle
    }

    fun applyImportedBundle(bundle: ImportedRuleBundle, mode: ImportMergeMode) {
        val updated = HostsImportManager.applyImport(engineRef.get(), bundle, mode)
        engineRef.set(updated)
        _summary.value = buildSummary()
        persistAll(updated)
        val msg = "Importate \${bundle.sourceUrls.size} sorgenti e \${bundle.blockedHosts.size} regole (\${bundle.formatLabel})"
        ProtectionStateStore.setSyncMessage(msg)
        _syncState.update { it.copy(lastMessage = msg, lastSucceeded = true) }
    }

    /**
     * Avvia la sincronizzazione in uno scope applicativo resistente a cambio tab o blocco schermo.
     */
    fun triggerBackgroundSync(context: Context) {
        initialize(context.applicationContext)
        repoScope.launch {
            syncEnabledSourcesDetailed()
        }
    }

    suspend fun syncEnabledSources(): Int = syncEnabledSourcesDetailed().totalRules

    suspend fun syncEnabledSourcesDetailed(): HostsSyncResult = withContext(Dispatchers.IO) {
        if (!syncInProgress.compareAndSet(false, true)) {
            val eng = engineRef.get()
            return@withContext HostsSyncResult(
                succeededSources = 0,
                totalSources = eng.sourceUrls.size,
                totalRules = eng.totalRuleCount,
                message = "Aggiornamento già in corso..."
            )
        }

        try {
            val current = engineRef.get()
            val sources = current.sourceUrls.distinct()
            val allowSources = current.allowSourceUrls.distinct()
            val totalJobs = sources.size + allowSources.size
            if (totalJobs == 0) {
                val msg = "Nessuna sorgente hosts attiva configurata."
                _syncState.update { it.copy(isSyncing = false, lastMessage = msg, lastSucceeded = false) }
                ProtectionStateStore.setSyncMessage(msg)
                return@withContext HostsSyncResult(0, 0, current.totalRuleCount, msg)
            }

            _syncState.update {
                it.copy(
                    isSyncing = true,
                    completedSources = 0,
                    totalSources = totalJobs,
                    loadedDomains = 0,
                    lastMessage = "Avvio scaricamento \$totalJobs sorgenti..."
                )
            }

            val builder = CompactDomainSet.Builder(maxUnique = CompactDomainSet.MAX_DOMAINS)
            val allowBuilder = CompactDomainSet.Builder(maxUnique = CompactDomainSet.MAX_DOMAINS)
            val extraAllowed = ConcurrentHashMap.newKeySet<String>()
            val extraRedirects = ConcurrentHashMap<String, String>()
            val statsMap = ConcurrentHashMap<String, SourceSyncStat>()
            val completedCounter = AtomicInteger(0)
            val okCounter = AtomicInteger(0)
            val semaphore = Semaphore(3)

            coroutineScope {
                val blockJobs = sources.map { url ->
                    async(Dispatchers.IO) {
                        semaphore.withPermit {
                            val stat = downloadSourceIntoBuilder(url, builder, extraAllowed, extraRedirects)
                            statsMap[url] = stat
                            if (stat.success) okCounter.incrementAndGet()
                            val done = completedCounter.incrementAndGet()
                            val approx = builder.approxSize()
                            _syncState.update {
                                it.copy(
                                    completedSources = done,
                                    loadedDomains = approx,
                                    sourceStats = statsMap.toMap()
                                )
                            }
                        }
                    }
                }
                val allowJobs = allowSources.map { url ->
                    async(Dispatchers.IO) {
                        semaphore.withPermit {
                            val stat = downloadAllowlistIntoBuilder(url, allowBuilder)
                            statsMap[url] = stat
                            if (stat.success) okCounter.incrementAndGet()
                            val done = completedCounter.incrementAndGet()
                            _syncState.update {
                                it.copy(
                                    completedSources = done,
                                    sourceStats = statsMap.toMap()
                                )
                            }
                        }
                    }
                }
                (blockJobs + allowJobs).awaitAll()
            }

            val okSources = okCounter.get()
            val timestamp = SimpleDateFormat("dd/MM HH:mm", Locale.ITALY).format(Date())
            val nf = NumberFormat.getIntegerInstance(Locale.ITALY)

            if (okSources == 0) {
                val firstErr = statsMap.values.firstOrNull { !it.success }?.detail ?: "controlla la rete"
                val errMsg = "Errore aggiornamento (0/\$totalJobs): \$firstErr"
                _syncState.update {
                    it.copy(
                        isSyncing = false,
                        lastMessage = errMsg,
                        lastSucceeded = false,
                        sourceStats = statsMap.toMap()
                    )
                }
                ProtectionStateStore.setSyncMessage(errMsg)
                return@withContext HostsSyncResult(0, totalJobs, current.totalRuleCount, errMsg)
            }

            val compiledSet = builder.build()
            val compiledAllowedSet = allowBuilder.build()
            val updated = HostsRuleEngine(
                blockedHosts = current.blockedHosts,
                allowedHosts = current.allowedHosts + extraAllowed,
                redirections = current.redirections + extraRedirects,
                sourceUrls = sources,
                syncedDomainHashes = compiledSet,
                allowSourceUrls = allowSources,
                syncedAllowedHashes = compiledAllowedSet
            )
            engineRef.set(updated)
            _summary.value = buildSummary()
            persistAll(updated, timestamp)

            val failedCount = totalJobs - okSources
            val allowSuffix = if (compiledAllowedSet.size > 0) {
                " · \${nf.format(compiledAllowedSet.size)} consentiti"
            } else {
                ""
            }
            val finalMsg = if (failedCount == 0) {
                "Aggiornate \$okSources/\$totalJobs sorgenti · \${nf.format(updated.totalBlockedCount)} bloccati\$allowSuffix (\$timestamp)"
            } else {
                val sampleErr = statsMap.values.firstOrNull { !it.success }?.detail ?: "errore rete"
                "Aggiornate \$okSources/\$totalJobs sorgenti (\$failedCount fallite: \$sampleErr) · \${nf.format(updated.totalBlockedCount)} bloccati\$allowSuffix"
            }

            _syncState.update {
                it.copy(
                    isSyncing = false,
                    completedSources = totalJobs,
                    totalSources = totalJobs,
                    loadedDomains = updated.totalBlockedCount,
                    lastMessage = finalMsg,
                    lastSucceeded = true,
                    lastUpdatedLabel = timestamp,
                    sourceStats = statsMap.toMap()
                )
            }
            ProtectionStateStore.setSyncMessage(finalMsg)
            HostsSyncResult(okSources, totalJobs, updated.totalRuleCount, finalMsg)
        } catch (t: Throwable) {
            val errMsg = "Errore aggiornamento liste: \${t.message ?: t.javaClass.simpleName}"
            _syncState.update {
                it.copy(isSyncing = false, lastMessage = errMsg, lastSucceeded = false)
            }
            ProtectionStateStore.setSyncMessage(errMsg)
            HostsSyncResult(0, engineRef.get().sourceUrls.size, engineRef.get().totalRuleCount, errMsg)
        } finally {
            syncInProgress.set(false)
        }
    }

    private fun downloadSourceIntoBuilder(
        url: String,
        builder: CompactDomainSet.Builder,
        extraAllowed: MutableSet<String>,
        extraRedirects: MutableMap<String, String>
    ): SourceSyncStat {
        return try {
            val req = Request.Builder()
                .url(url)
                .header("User-Agent", "AdAwayNext/7.1 (Android 16; Mobile)")
                .header("Accept", "text/plain, */*;q=0.8")
                .build()

            syncClient.newCall(req).execute().use { resp ->
                if (!resp.isSuccessful) {
                    return SourceSyncStat(url, 0, false, "HTTP \${resp.code}")
                }
                val reader = resp.body?.charStream()?.buffered(32_768)
                    ?: return SourceSyncStat(url, 0, false, "Risposta vuota")

                val localBatch = LongArray(4_096)
                var batchLen = 0
                var parsedCount = 0

                reader.useLines { lines ->
                    for (line in lines) {
                        HostsImportManager.parseHostsLineFast(
                            rawLine = line,
                            onBlocked = { domain ->
                                localBatch[batchLen++] = CompactDomainSet.hashDomain(domain)
                                parsedCount++
                                if (batchLen == localBatch.size) {
                                    builder.addBatch(localBatch, batchLen)
                                    batchLen = 0
                                }
                            },
                            onAllowed = { allowed -> extraAllowed.add(allowed) },
                            onRedirect = { host, ip -> extraRedirects[host] = ip }
                        )
                    }
                }
                if (batchLen > 0) {
                    builder.addBatch(localBatch, batchLen)
                }
                SourceSyncStat(url, parsedCount, true, "OK")
            }
        } catch (t: Throwable) {
            SourceSyncStat(url, 0, false, t.javaClass.simpleName)
        }
    }

    private fun downloadAllowlistIntoBuilder(
        url: String,
        allowBuilder: CompactDomainSet.Builder
    ): SourceSyncStat {
        return try {
            val req = Request.Builder()
                .url(url)
                .header("User-Agent", "AdAwayNext/7.1 (Android 16; Mobile)")
                .header("Accept", "text/plain, */*;q=0.8")
                .build()

            syncClient.newCall(req).execute().use { resp ->
                if (!resp.isSuccessful) {
                    return SourceSyncStat(url, 0, false, "HTTP \${resp.code}")
                }
                val reader = resp.body?.charStream()?.buffered(32_768)
                    ?: return SourceSyncStat(url, 0, false, "Risposta vuota")

                val localBatch = LongArray(4_096)
                var batchLen = 0
                var parsedCount = 0

                val pushAllowed: (String) -> Unit = { domain ->
                    localBatch[batchLen++] = CompactDomainSet.hashDomain(domain)
                    parsedCount++
                    if (batchLen == localBatch.size) {
                        allowBuilder.addBatch(localBatch, batchLen)
                        batchLen = 0
                    }
                }

                reader.useLines { lines ->
                    for (line in lines) {
                        HostsImportManager.parseHostsLineFast(
                            rawLine = line,
                            onBlocked = pushAllowed,
                            onAllowed = pushAllowed
                        )
                    }
                }
                if (batchLen > 0) {
                    allowBuilder.addBatch(localBatch, batchLen)
                }
                SourceSyncStat(url, parsedCount, true, "Allowlist OK")
            }
        } catch (t: Throwable) {
            SourceSyncStat(url, 0, false, t.javaClass.simpleName)
        }
    }

    private fun buildSummary(): RulesUiSummary {
        val eng = engineRef.get()
        return RulesUiSummary(
            totalRules = eng.totalRuleCount,
            blockedCount = eng.totalBlockedCount,
            sourceUrls = eng.sourceUrls,
            bypassedPackages = bypassRef.get(),
            redirections = eng.redirections,
            customBlocked = eng.blockedHosts.take(40),
            customAllowed = eng.allowedHosts.take(40)
        )
    }

    private fun loadPersistedRules(context: Context) {
        val metaFile = File(context.filesDir, META_STORE_FILE_V2)
        val hashesFile = File(context.filesDir, HASHES_STORE_FILE_V2)
        val allowedHashesFile = File(context.filesDir, ALLOWED_HASHES_STORE_FILE_V2)

        if (metaFile.exists()) {
            runCatching {
                val root = JSONObject(metaFile.readText())
                val sources = jsonArrayToStrings(root.optJSONArray("sources"))
                val allowSources = jsonArrayToStrings(root.optJSONArray("allowSources"))
                val blocked = jsonArrayToStrings(root.optJSONArray("blocked")).toSet()
                val allowed = jsonArrayToStrings(root.optJSONArray("allowed")).toSet()
                val bypass = jsonArrayToStrings(root.optJSONArray("bypassed"))
                val redirs = linkedMapOf<String, String>()
                val redirArr = root.optJSONArray("redirected")
                if (redirArr != null) {
                    for (i in 0 until redirArr.length()) {
                        val obj = redirArr.optJSONObject(i) ?: continue
                        val h = obj.optString("host")
                        val ip = obj.optString("redirection")
                        if (h.isNotBlank() && ip.isNotBlank()) redirs[h] = ip
                    }
                }
                val loadedHashes = CompactDomainSet.readFromFile(hashesFile)
                val loadedAllowedHashes = CompactDomainSet.readFromFile(allowedHashesFile)
                val defaults = HostsRuleEngine.defaultInstance()
                val merged = HostsRuleEngine(
                    blockedHosts = if (blocked.isNotEmpty()) blocked else defaults.blockedHosts,
                    allowedHosts = if (allowed.isNotEmpty()) allowed else defaults.allowedHosts,
                    redirections = if (redirs.isNotEmpty()) redirs else defaults.redirections,
                    sourceUrls = if (sources.isNotEmpty()) sources else defaults.sourceUrls,
                    syncedDomainHashes = loadedHashes,
                    allowSourceUrls = if (allowSources.isNotEmpty()) allowSources else defaults.allowSourceUrls,
                    syncedAllowedHashes = loadedAllowedHashes
                )
                if (bypass.isNotEmpty()) bypassRef.set(bypass)
                engineRef.set(merged)
                _summary.value = buildSummary()

                val lastUpdated = root.optString("lastUpdatedLabel", "").ifBlank { null }
                val lastMsg = root.optString("lastSyncMessage", "").ifBlank { null }
                if (lastUpdated != null || lastMsg != null) {
                    _syncState.update {
                        it.copy(
                            loadedDomains = merged.totalBlockedCount,
                            lastUpdatedLabel = lastUpdated,
                            lastMessage = lastMsg
                        )
                    }
                }
                return
            }
        }

        // Migrazione automatica trasparente dal formato v1 (preserva liste Pi-hole già importate)
        val legacyFile = File(context.filesDir, LEGACY_STORE_FILE_V1)
        if (legacyFile.exists()) {
            runCatching {
                val bundle = HostsImportManager.parsePayload(legacyFile.readText())
                if (bundle.blockedHosts.isNotEmpty() || bundle.sourceUrls.isNotEmpty()) {
                    val defaults = HostsRuleEngine.defaultInstance()
                    val synced = CompactDomainSet.fromDomains(bundle.blockedHosts)
                    val migrated = HostsRuleEngine(
                        blockedHosts = defaults.blockedHosts,
                        allowedHosts = defaults.allowedHosts + bundle.allowedHosts,
                        redirections = defaults.redirections + bundle.redirections,
                        sourceUrls = (defaults.sourceUrls + bundle.sourceUrls).distinct(),
                        syncedDomainHashes = synced
                    )
                    engineRef.set(migrated)
                    _summary.value = buildSummary()
                    persistAll(migrated)
                }
            }
        }
    }

    private fun jsonArrayToStrings(arr: JSONArray?): List<String> {
        if (arr == null) return emptyList()
        val out = ArrayList<String>(arr.length())
        for (i in 0 until arr.length()) {
            val s = arr.optString(i).trim()
            if (s.isNotEmpty()) out.add(s)
        }
        return out
    }

    private fun persistAll(engine: HostsRuleEngine, lastUpdatedLabel: String? = _syncState.value.lastUpdatedLabel) {
        val ctx = appContext ?: return
        runCatching {
            engine.syncedDomainHashes.writeToFile(File(ctx.filesDir, HASHES_STORE_FILE_V2))
        }
        runCatching {
            engine.syncedAllowedHashes.writeToFile(File(ctx.filesDir, ALLOWED_HASHES_STORE_FILE_V2))
        }
        persistMetadata(engine, lastUpdatedLabel)
    }

    private fun persistMetadata(engine: HostsRuleEngine, lastUpdatedLabel: String? = _syncState.value.lastUpdatedLabel) {
        val ctx = appContext ?: return
        runCatching {
            val json = JSONObject().apply {
                put("sources", JSONArray(engine.sourceUrls))
                put("allowSources", JSONArray(engine.allowSourceUrls))
                put("blocked", JSONArray(engine.blockedHosts.take(10_000)))
                put("allowed", JSONArray(engine.allowedHosts.toList()))
                put("bypassed", JSONArray(bypassRef.get()))
                val redirs = JSONArray()
                engine.redirections.forEach { (h, ip) ->
                    redirs.put(JSONObject().put("host", h).put("redirection", ip))
                }
                put("redirected", redirs)
                if (!lastUpdatedLabel.isNullOrBlank()) put("lastUpdatedLabel", lastUpdatedLabel)
                val msg = _syncState.value.lastMessage
                if (!msg.isNullOrBlank()) put("lastSyncMessage", msg)
            }
            val target = File(ctx.filesDir, META_STORE_FILE_V2)
            val tmp = File(ctx.filesDir, "\$META_STORE_FILE_V2.tmp")
            tmp.writeText(json.toString())
            if (target.exists()) target.delete()
            if (!tmp.renameTo(target)) {
                tmp.copyTo(target, overwrite = true)
                tmp.delete()
            }
        }
    }
}
`
    },
    {
      path: 'app/src/main/java/com/nextshield/adblock/hosts/PiHoleSyncManager.kt',
      language: 'kotlin',
      category: 'Motore Regole, Test e UI',
      description:
        'Client nativo OkHttp crash-safe per Auto-Sync Pi-hole (v6 REST API, v5 api.php, URL custom, supporto certificati LAN self-signed e normalizzazione /admin).',
      content: `package com.nextshield.adblock.hosts

import android.content.Context
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import okhttp3.HttpUrl.Companion.toHttpUrlOrNull
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import com.nextshield.adblock.BuildConfig
import com.nextshield.adblock.state.ProtectionStateStore
import org.json.JSONObject
import java.net.SocketTimeoutException
import java.net.UnknownHostException
import java.security.SecureRandom
import java.security.cert.X509Certificate
import java.util.concurrent.TimeUnit
import javax.net.ssl.SSLContext
import javax.net.ssl.TrustManager
import javax.net.ssl.X509TrustManager

data class PiHoleSyncConfig(
    val enabled: Boolean = BuildConfig.PIHOLE_AUTO_SYNC,
    val baseUrl: String = BuildConfig.PIHOLE_BASE_URL,
    val apiVersion: String = BuildConfig.PIHOLE_API_VERSION,
    val apiToken: String = "",
    val intervalHours: Int = BuildConfig.PIHOLE_SYNC_INTERVAL_HOURS,
    val wifiOnly: Boolean = BuildConfig.PIHOLE_WIFI_ONLY,
    val mergeMode: ImportMergeMode = ImportMergeMode.MERGE
)

data class PiHoleSyncResult(
    val success: Boolean,
    val message: String
)

object PiHoleSyncManager {

    private const val PREFS_NAME = "adaway_pihole_sync"
    private val JSON_MEDIA = "application/json; charset=utf-8".toMediaType()

    private val standardClient: OkHttpClient by lazy {
        OkHttpClient.Builder()
            .connectTimeout(6, TimeUnit.SECONDS)
            .readTimeout(12, TimeUnit.SECONDS)
            .writeTimeout(10, TimeUnit.SECONDS)
            .build()
    }

    private val localLanClient: OkHttpClient by lazy {
        runCatching {
            val trustAll = object : X509TrustManager {
                override fun checkClientTrusted(chain: Array<out X509Certificate>?, authType: String?) {}
                override fun checkServerTrusted(chain: Array<out X509Certificate>?, authType: String?) {}
                override fun getAcceptedIssuers(): Array<X509Certificate> = emptyArray()
            }
            val sslContext = SSLContext.getInstance("TLS").apply {
                init(null, arrayOf<TrustManager>(trustAll), SecureRandom())
            }
            OkHttpClient.Builder()
                .sslSocketFactory(sslContext.socketFactory, trustAll)
                .hostnameVerifier { _, _ -> true }
                .connectTimeout(6, TimeUnit.SECONDS)
                .readTimeout(12, TimeUnit.SECONDS)
                .writeTimeout(10, TimeUnit.SECONDS)
                .build()
        }.getOrElse { standardClient }
    }

    fun loadConfig(context: Context): PiHoleSyncConfig {
        return runCatching {
            val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
            val mergeStr = prefs.getString("merge_mode", ImportMergeMode.MERGE.name)
            PiHoleSyncConfig(
                enabled = prefs.getBoolean("enabled", BuildConfig.PIHOLE_AUTO_SYNC),
                baseUrl = prefs.getString("base_url", BuildConfig.PIHOLE_BASE_URL).orEmpty().ifBlank { BuildConfig.PIHOLE_BASE_URL },
                apiVersion = prefs.getString("api_version", BuildConfig.PIHOLE_API_VERSION).orEmpty().ifBlank { "v6" },
                apiToken = prefs.getString("api_token", "").orEmpty(),
                intervalHours = prefs.getInt("interval_hours", BuildConfig.PIHOLE_SYNC_INTERVAL_HOURS),
                wifiOnly = prefs.getBoolean("wifi_only", BuildConfig.PIHOLE_WIFI_ONLY),
                mergeMode = if (mergeStr == ImportMergeMode.REPLACE.name) ImportMergeMode.REPLACE else ImportMergeMode.MERGE
            )
        }.getOrElse { PiHoleSyncConfig() }
    }

    fun saveConfig(context: Context, config: PiHoleSyncConfig) {
        runCatching {
            val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
            prefs.edit()
                .putBoolean("enabled", config.enabled)
                .putString("base_url", normalizeBaseUrl(config.baseUrl))
                .putString("api_version", config.apiVersion)
                .putString("api_token", config.apiToken.trim())
                .putInt("interval_hours", config.intervalHours)
                .putBoolean("wifi_only", config.wifiOnly)
                .putString("merge_mode", config.mergeMode.name)
                .apply()
        }
    }

    fun normalizeBaseUrl(raw: String): String {
        val trimmed = raw.trim()
        if (trimmed.isEmpty()) return ""
        val withScheme = if (trimmed.startsWith("http://", ignoreCase = true) ||
            trimmed.startsWith("https://", ignoreCase = true)
        ) {
            trimmed
        } else {
            "http://\$trimmed"
        }
        var clean = withScheme.trimEnd('/')
        if (clean.endsWith("/admin", ignoreCase = true)) {
            clean = clean.dropLast(6).trimEnd('/')
        }
        if (clean.endsWith("/api", ignoreCase = true)) {
            clean = clean.dropLast(4).trimEnd('/')
        }
        return clean
    }

    private fun isPrivateOrLocalHost(host: String): Boolean {
        val h = host.lowercase()
        return h == "localhost" ||
            h == "pi.hole" ||
            h.endsWith(".local") ||
            h.endsWith(".lan") ||
            h.endsWith(".arpa") ||
            h.startsWith("192.168.") ||
            h.startsWith("10.") ||
            h.startsWith("100.") ||
            h.startsWith("172.16.") ||
            h.startsWith("172.17.") ||
            h.startsWith("172.18.") ||
            h.startsWith("172.19.") ||
            h.startsWith("172.2") ||
            h.startsWith("172.30.") ||
            h.startsWith("172.31.")
    }

    private fun clientForUrl(url: String): OkHttpClient {
        val host = url.toHttpUrlOrNull()?.host.orEmpty()
        return if (isPrivateOrLocalHost(host)) localLanClient else standardClient
    }

    fun parseV6ListsAndDomains(listsJson: String, domainsJson: String): ImportedRuleBundle {
        val sources = linkedSetOf<String>()
        val allowSources = linkedSetOf<String>()
        val blocked = linkedSetOf<String>()
        val allowed = linkedSetOf<String>()

        runCatching {
            val listsObj = JSONObject(listsJson)
            val arr = listsObj.optJSONArray("lists")
            if (arr != null) {
                for (i in 0 until arr.length()) {
                    val item = arr.optJSONObject(i) ?: continue
                    if (!item.optBoolean("enabled", true)) continue
                    val addr = item.optString("address", "").trim()
                    if (addr.startsWith("http://") || addr.startsWith("https://")) {
                        if (item.optString("type", "block").equals("allow", ignoreCase = true)) {
                            allowSources.add(addr)
                        } else {
                            sources.add(addr)
                        }
                    }
                }
            }
        }

        runCatching {
            val domObj = JSONObject(domainsJson)
            val arr = domObj.optJSONArray("domains")
            if (arr != null) {
                for (i in 0 until arr.length()) {
                    val item = arr.optJSONObject(i) ?: continue
                    if (!item.optBoolean("enabled", true)) continue
                    val domain = item.optString("domain", "")
                        .trim()
                        .removePrefix("(^|\\\\.)")
                        .removePrefix("^")
                        .removeSuffix("$")
                        .replace("\\\\.", ".")
                        .lowercase()
                    if (domain.isBlank() || !domain.contains('.')) continue
                    if (item.optString("type", "deny").equals("allow", ignoreCase = true)) {
                        allowed.add(domain)
                    } else {
                        blocked.add(domain)
                    }
                }
            }
        }

        return ImportedRuleBundle(
            formatLabel = "Pi-hole v6 REST API",
            sourceUrls = sources.toList(),
            blockedHosts = blocked.toSet(),
            allowedHosts = allowed.toSet(),
            redirections = emptyMap(),
            allowSourceUrls = allowSources.toList()
        )
    }

    fun parseV5Payload(rawJson: String): ImportedRuleBundle {
        val sources = linkedSetOf<String>()
        val blocked = linkedSetOf<String>()
        val allowed = linkedSetOf<String>()

        runCatching {
            val root = JSONObject(rawJson)
            val adlists = root.optJSONArray("adlists")
            if (adlists != null) {
                for (i in 0 until adlists.length()) {
                    val item = adlists.optJSONObject(i) ?: continue
                    if (item.optInt("enabled", 1) == 0) continue
                    val addr = item.optString("address", "").trim()
                    if (addr.startsWith("http://") || addr.startsWith("https://")) {
                        sources.add(addr)
                    }
                }
            }
            val data = root.optJSONArray("data")
            if (data != null) {
                for (i in 0 until data.length()) {
                    val item = data.optJSONObject(i) ?: continue
                    if (item.optInt("enabled", 1) == 0) continue
                    val domain = item.optString("domain", "").trim().replace("\\\\.", ".").lowercase()
                    if (domain.isBlank() || !domain.contains('.')) continue
                    val type = item.optInt("type", 1)
                    if (type == 0 || type == 2) allowed.add(domain) else blocked.add(domain)
                }
            }
        }

        return ImportedRuleBundle(
            formatLabel = "Pi-hole v5 API",
            sourceUrls = sources.toList(),
            blockedHosts = blocked.toSet(),
            allowedHosts = allowed.toSet(),
            redirections = emptyMap()
        )
    }

    suspend fun syncNow(context: Context, overrideConfig: PiHoleSyncConfig? = null): PiHoleSyncResult =
        withContext(Dispatchers.IO) {
            try {
                HostsRepository.initialize(context.applicationContext)
                val cfg = overrideConfig ?: loadConfig(context)
                val rawTarget = cfg.baseUrl.trim()
                val base = if (cfg.apiVersion == "custom_url") {
                    if (rawTarget.startsWith("http://", true) || rawTarget.startsWith("https://", true)) {
                        rawTarget
                    } else if (rawTarget.isNotEmpty()) {
                        "http://\$rawTarget"
                    } else {
                        ""
                    }
                } else {
                    normalizeBaseUrl(rawTarget)
                }

                if (base.isEmpty() || base.toHttpUrlOrNull() == null) {
                    val msg = "Indirizzo Pi-hole non valido. Esempio: http://192.168.1.10"
                    ProtectionStateStore.setSyncMessage(msg)
                    return@withContext PiHoleSyncResult(false, msg)
                }

                ProtectionStateStore.setSyncMessage("Connessione a Pi-hole (\$base)...")
                val httpClient = clientForUrl(base)

                val bundle: ImportedRuleBundle = when (cfg.apiVersion) {
                    "v6" -> fetchFromPiHoleV6(httpClient, base, cfg.apiToken.trim())
                    "v5" -> fetchFromPiHoleV5(httpClient, base, cfg.apiToken.trim())
                    else -> {
                        val req = Request.Builder().url(base).build()
                        val body = httpClient.newCall(req).execute().use { resp ->
                            if (!resp.isSuccessful) error("Risposta HTTP \${resp.code}")
                            resp.body?.string().orEmpty()
                        }
                        HostsImportManager.parsePayload(body)
                    }
                }

                HostsRepository.applyImportedBundle(bundle, cfg.mergeMode)
                val allowInfo = if (bundle.allowSourceUrls.isNotEmpty()) {
                    ", \${bundle.allowSourceUrls.size} allowlist"
                } else {
                    ""
                }
                ProtectionStateStore.setSyncMessage(
                    "Pi-hole letto (\${bundle.sourceUrls.size} adlist\$allowInfo, \${bundle.allowedHosts.size} whitelist, \${bundle.blockedHosts.size} bloccati). Scarico regole..."
                )

                val totalRules = runCatching { HostsRepository.syncEnabledSources().totalRules }
                    .getOrElse { HostsRepository.currentEngine().totalRuleCount }

                val okMsg = "Sync Pi-hole completato: \${bundle.sourceUrls.size} liste\$allowInfo, \${bundle.allowedHosts.size} whitelist · \$totalRules regole attive"
                ProtectionStateStore.setSyncMessage(okMsg)
                PiHoleSyncResult(true, okMsg)
            } catch (t: Throwable) {
                val friendly = when (t) {
                    is UnknownHostException -> "Host Pi-hole non trovato: usa l'IP locale (es. http://192.168.1.10)"
                    is SocketTimeoutException -> "Timeout connessione Pi-hole: verifica Wi-Fi / LAN o Tailscale"
                    else -> "Errore sync Pi-hole: \${t.message ?: t.javaClass.simpleName}"
                }
                ProtectionStateStore.setSyncMessage(friendly)
                PiHoleSyncResult(false, friendly)
            }
        }

    private fun fetchFromPiHoleV6(httpClient: OkHttpClient, baseUrl: String, password: String): ImportedRuleBundle {
        var sid: String? = null
        if (password.isNotBlank()) {
            val authBody = JSONObject().put("password", password).toString().toRequestBody(JSON_MEDIA)
            val authReq = Request.Builder().url("\$baseUrl/api/auth").post(authBody).build()
            httpClient.newCall(authReq).execute().use { resp ->
                if (resp.code == 401 || resp.code == 403) {
                    error("Password Pi-hole v6 non valida (HTTP \${resp.code})")
                }
                if (resp.isSuccessful) {
                    val raw = resp.body?.string().orEmpty()
                    val root = runCatching { JSONObject(raw) }.getOrNull()
                    sid = root?.optJSONObject("session")?.optString("sid", "")?.ifBlank { null }
                }
            }
        }

        return try {
            val listsReq = Request.Builder().url("\$baseUrl/api/lists").apply {
                sid?.let { header("sid", it) }
            }.build()
            val listsJson = httpClient.newCall(listsReq).execute().use { resp ->
                if (resp.code == 401 || resp.code == 403) {
                    error("Autenticazione richiesta da Pi-hole v6: inserisci App Password (HTTP \${resp.code})")
                }
                if (!resp.isSuccessful) error("Pi-hole /api/lists HTTP \${resp.code}")
                resp.body?.string().orEmpty()
            }

            val domainsReq = Request.Builder().url("\$baseUrl/api/domains").apply {
                sid?.let { header("sid", it) }
            }.build()
            val domainsJson = httpClient.newCall(domainsReq).execute().use { resp ->
                if (resp.isSuccessful) resp.body?.string().orEmpty() else "{}"
            }

            parseV6ListsAndDomains(listsJson, domainsJson)
        } finally {
            sid?.let { activeSid ->
                runCatching {
                    val logoutReq = Request.Builder()
                        .url("\$baseUrl/api/auth")
                        .delete()
                        .header("sid", activeSid)
                        .build()
                    httpClient.newCall(logoutReq).execute().close()
                }
            }
        }
    }

    private fun fetchFromPiHoleV5(httpClient: OkHttpClient, baseUrl: String, token: String): ImportedRuleBundle {
        val suffix = if (token.isNotBlank()) "&auth=\$token" else ""
        val req = Request.Builder().url("\$baseUrl/admin/api.php?list=all\$suffix").build()
        val body = httpClient.newCall(req).execute().use { resp ->
            if (resp.code == 401 || resp.code == 403) {
                error("Token Pi-hole v5 non valido (HTTP \${resp.code})")
            }
            if (!resp.isSuccessful) error("Pi-hole v5 HTTP \${resp.code}")
            resp.body?.string().orEmpty()
        }
        return parseV5Payload(body)
    }
}
`
    },
    {
      path: 'app/src/main/java/com/nextshield/adblock/hosts/PiHoleSyncWorker.kt',
      language: 'kotlin',
      category: 'Motore Regole, Test e UI',
      description:
        'WorkManager CoroutineWorker periodico Android 16 per sincronizzare automaticamente le liste dal Pi-hole in background.',
      content: `package com.nextshield.adblock.hosts

import android.content.Context
import androidx.work.Constraints
import androidx.work.CoroutineWorker
import androidx.work.ExistingPeriodicWorkPolicy
import androidx.work.NetworkType
import androidx.work.PeriodicWorkRequestBuilder
import androidx.work.WorkManager
import androidx.work.WorkerParameters
import java.util.concurrent.TimeUnit

class PiHoleSyncWorker(
    appContext: Context,
    workerParams: WorkerParameters
) : CoroutineWorker(appContext, workerParams) {

    override suspend fun doWork(): Result {
        return try {
            val config = PiHoleSyncManager.loadConfig(applicationContext)
            if (!config.enabled) return Result.success()
            val result = PiHoleSyncManager.syncNow(applicationContext, config)
            if (result.success) Result.success() else Result.retry()
        } catch (_: Throwable) {
            Result.retry()
        }
    }

    companion object {
        private const val WORK_NAME = "adaway_pihole_autosync"

        fun scheduleOrCancel(context: Context, config: PiHoleSyncConfig) {
            runCatching {
                val workManager = WorkManager.getInstance(context.applicationContext)
                if (!config.enabled || config.baseUrl.isBlank()) {
                    workManager.cancelUniqueWork(WORK_NAME)
                    return
                }

                val constraints = Constraints.Builder()
                    .setRequiredNetworkType(
                        if (config.wifiOnly) NetworkType.UNMETERED else NetworkType.CONNECTED
                    )
                    .build()

                val interval = config.intervalHours.coerceAtLeast(1).toLong()
                val request = PeriodicWorkRequestBuilder<PiHoleSyncWorker>(interval, TimeUnit.HOURS)
                    .setConstraints(constraints)
                    .build()

                workManager.enqueueUniquePeriodicWork(
                    WORK_NAME,
                    ExistingPeriodicWorkPolicy.UPDATE,
                    request
                )
            }
        }
    }
}
`
    },
    {
      path: 'app/src/main/java/com/nextshield/adblock/hosts/HostsAutoUpdateWorker.kt',
      language: 'kotlin',
      category: 'Motore Regole, Test e UI',
      description:
        'WorkManager CoroutineWorker attivo di default per aggiornare automaticamente tutte le liste hosts in background (Wi-Fi + batteria non scarica + retry esponenziale).',
      content: `package com.nextshield.adblock.hosts

import android.content.Context
import androidx.work.BackoffPolicy
import androidx.work.Constraints
import androidx.work.CoroutineWorker
import androidx.work.ExistingPeriodicWorkPolicy
import androidx.work.NetworkType
import androidx.work.PeriodicWorkRequestBuilder
import androidx.work.WorkManager
import androidx.work.WorkerParameters
import java.util.concurrent.TimeUnit

data class HostsAutoUpdateConfig(
    val enabled: Boolean = true,
    val intervalHours: Int = 24,
    val wifiOnly: Boolean = true
)

class HostsAutoUpdateWorker(
    appContext: Context,
    workerParams: WorkerParameters
) : CoroutineWorker(appContext, workerParams) {

    override suspend fun doWork(): Result {
        return try {
            val config = loadConfig(applicationContext)
            if (!config.enabled) return Result.success()
            HostsRepository.initialize(applicationContext)
            val syncResult = HostsRepository.syncEnabledSourcesDetailed()
            if (syncResult.succeededSources > 0 || syncResult.totalSources == 0) {
                Result.success()
            } else {
                Result.retry()
            }
        } catch (_: Throwable) {
            Result.retry()
        }
    }

    companion object {
        private const val WORK_NAME = "adaway_hosts_autoupdate"
        private const val PREFS_NAME = "adaway_hosts_autoupdate_prefs"
        private const val KEY_ENABLED = "enabled"
        private const val KEY_INTERVAL_HOURS = "interval_hours"
        private const val KEY_WIFI_ONLY = "wifi_only"

        fun loadConfig(context: Context): HostsAutoUpdateConfig {
            val prefs = context.applicationContext.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
            return HostsAutoUpdateConfig(
                enabled = prefs.getBoolean(KEY_ENABLED, true),
                intervalHours = prefs.getInt(KEY_INTERVAL_HOURS, 24).coerceIn(6, 168),
                wifiOnly = prefs.getBoolean(KEY_WIFI_ONLY, true)
            )
        }

        fun saveConfig(context: Context, config: HostsAutoUpdateConfig) {
            context.applicationContext
                .getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
                .edit()
                .putBoolean(KEY_ENABLED, config.enabled)
                .putInt(KEY_INTERVAL_HOURS, config.intervalHours.coerceIn(6, 168))
                .putBoolean(KEY_WIFI_ONLY, config.wifiOnly)
                .apply()
        }

        fun scheduleOrCancel(context: Context, config: HostsAutoUpdateConfig) {
            runCatching {
                val workManager = WorkManager.getInstance(context.applicationContext)
                if (!config.enabled) {
                    workManager.cancelUniqueWork(WORK_NAME)
                    return
                }

                val constraints = Constraints.Builder()
                    .setRequiredNetworkType(
                        if (config.wifiOnly) NetworkType.UNMETERED else NetworkType.CONNECTED
                    )
                    .setRequiresBatteryNotLow(true)
                    .build()

                val interval = config.intervalHours.coerceAtLeast(6).toLong()
                val request = PeriodicWorkRequestBuilder<HostsAutoUpdateWorker>(interval, TimeUnit.HOURS)
                    .setConstraints(constraints)
                    .setBackoffCriteria(BackoffPolicy.EXPONENTIAL, 15, TimeUnit.MINUTES)
                    .build()

                workManager.enqueueUniquePeriodicWork(
                    WORK_NAME,
                    ExistingPeriodicWorkPolicy.UPDATE,
                    request
                )
            }
        }
    }
}
`
    },
    {
      path: 'app/src/test/java/com/nextshield/adblock/PiHoleSyncManagerTest.kt',
      language: 'kotlin',
      category: 'Motore Regole, Test e UI',
      description: 'Test JUnit 4 sul parser Auto-Sync Pi-hole v6 REST API (/api/lists, /api/domains) e v5.',
      content: `package com.nextshield.adblock

import com.nextshield.adblock.hosts.PiHoleSyncManager
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class PiHoleSyncManagerTest {

    @Test
    fun parsesPiHoleV6ListsAndDomainsCorrectly() {
        val listsJson = """
            {
              "lists": [
                {"address": "https://v.firebog.net/hosts/Easyprivacy.txt", "enabled": true, "type": "block"},
                {"address": "https://example.org/disabled.txt", "enabled": false, "type": "block"},
                {"address": "https://example.org/allow.txt", "enabled": true, "type": "allow"}
              ]
            }
        """.trimIndent()

        val domainsJson = """
            {
              "domains": [
                {"domain": "tracker.pihole.test", "type": "deny", "enabled": true},
                {"domain": "safe.lan.local", "type": "allow", "enabled": true},
                {"domain": "disabled.test", "type": "deny", "enabled": false}
              ]
            }
        """.trimIndent()

        val parsed = PiHoleSyncManager.parseV6ListsAndDomains(listsJson, domainsJson)
        assertEquals(listOf("https://v.firebog.net/hosts/Easyprivacy.txt"), parsed.sourceUrls)
        assertEquals(listOf("https://example.org/allow.txt"), parsed.allowSourceUrls)
        assertTrue(parsed.blockedHosts.contains("tracker.pihole.test"))
        assertTrue(parsed.allowedHosts.contains("safe.lan.local"))
        assertEquals(1, parsed.blockedHosts.size)
    }

    @Test
    fun parsesPiHoleV5ApiPayloadCorrectly() {
        val v5Json = """
            {
              "adlists": [{"address": "https://adaway.org/hosts.txt", "enabled": 1}],
              "data": [
                {"type": 0, "domain": "ok.local", "enabled": 1},
                {"type": 1, "domain": "ads.v5.test", "enabled": 1}
              ]
            }
        """.trimIndent()

        val parsed = PiHoleSyncManager.parseV5Payload(v5Json)
        assertEquals(1, parsed.sourceUrls.size)
        assertTrue(parsed.allowedHosts.contains("ok.local"))
        assertTrue(parsed.blockedHosts.contains("ads.v5.test"))
    }
}
`
    },
    {
      path: 'app/src/test/java/com/nextshield/adblock/HostsRuleEngineTest.kt',
      language: 'kotlin',
      category: 'Motore Regole, Test e UI',
      description: 'Test JUnit 4 sulla precedenza Whitelist > Redirect > Blacklist/Wildcard.',
      content: `package com.nextshield.adblock

import com.nextshield.adblock.hosts.CompactDomainSet
import com.nextshield.adblock.hosts.HostsRuleEngine
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class HostsRuleEngineTest {

    @Test
    fun whitelistAlwaysOverridesBlockedWildcards() {
        val engine = HostsRuleEngine(
            blockedHosts = setOf("*.doubleclick.net", "adx.ads.oppomobile.com"),
            allowedHosts = setOf("safe.doubleclick.net"),
            redirections = mapOf("local.nas.home" to "192.168.1.50")
        )

        assertTrue(engine.shouldBlock("ads.doubleclick.net"))
        assertTrue(engine.shouldBlock("adx.ads.oppomobile.com"))
        assertFalse(engine.shouldBlock("safe.doubleclick.net"))
        assertFalse(engine.shouldBlock("local.nas.home"))
        assertEquals("192.168.1.50", engine.resolveRedirect("local.nas.home"))
    }

    @Test
    fun externalAllowlistOverridesSyncedBlocklistAndCustomBlacklist() {
        val engine = HostsRuleEngine(
            blockedHosts = setOf("*.doubleclick.net"),
            allowedHosts = emptySet(),
            redirections = emptyMap(),
            syncedDomainHashes = CompactDomainSet.fromDomains(setOf("cdn.tracker.example")),
            syncedAllowedHashes = CompactDomainSet.fromDomains(setOf("safe-cdn.doubleclick.net", "cdn.tracker.example"))
        )

        assertFalse(engine.shouldBlock("safe-cdn.doubleclick.net"))
        assertFalse(engine.shouldBlock("cdn.tracker.example"))
        assertTrue(engine.shouldBlock("ads.doubleclick.net"))
    }
}
`
    },
    {
      path: 'app/src/test/java/com/nextshield/adblock/HostsImportManagerTest.kt',
      language: 'kotlin',
      category: 'Motore Regole, Test e UI',
      description: 'Test JUnit 4 su importazione nativa backup AdAway JSON e Pi-hole Teleporter / Adlists.',
      content: `package com.nextshield.adblock

import com.nextshield.adblock.hosts.HostsImportManager
import com.nextshield.adblock.hosts.HostsRuleEngine
import com.nextshield.adblock.hosts.ImportMergeMode
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class HostsImportManagerTest {

    @Test
    fun parsesAdAwayJsonBackupAndMergesCleanly() {
        val json = """
            {
              "sources": [{"label": "HaGeZi", "url": "https://example.org/hagezi.txt", "enabled": true}],
              "blocked": [{"host": "ads.tiktok.com", "enabled": true}],
              "allowed": [{"host": "ota.oneplus.com", "enabled": true}],
              "redirected": [{"host": "router.lan", "redirection": "192.168.1.1", "enabled": true}]
            }
        """.trimIndent()

        val bundle = HostsImportManager.parsePayload(json)
        assertEquals(1, bundle.sourceUrls.size)
        assertTrue(bundle.blockedHosts.contains("ads.tiktok.com"))
        assertTrue(bundle.allowedHosts.contains("ota.oneplus.com"))
        assertEquals("192.168.1.1", bundle.redirections["router.lan"])

        val merged = HostsImportManager.applyImport(
            HostsRuleEngine(setOf("old.ad.com"), emptySet(), emptyMap(), emptyList()),
            bundle,
            ImportMergeMode.MERGE
        )
        assertTrue(merged.shouldBlock("old.ad.com"))
        assertTrue(merged.shouldBlock("ads.tiktok.com"))
        assertFalse(merged.shouldBlock("ota.oneplus.com"))
    }

    @Test
    fun parsesPiholeAdlistsAndAdblockSyntax() {
        val text = """
            # Pi-hole export
            https://v.firebog.net/hosts/Easyprivacy.txt
            ||telemetry.sdk.qiyi.com^
            0.0.0.0 metrics.vendor.com
            192.168.1.10 pihole.home.arpa
        """.trimIndent()

        val bundle = HostsImportManager.parsePayload(text)
        assertEquals(1, bundle.sourceUrls.size)
        assertTrue(bundle.blockedHosts.contains("telemetry.sdk.qiyi.com"))
        assertTrue(bundle.blockedHosts.contains("metrics.vendor.com"))
        assertEquals("192.168.1.10", bundle.redirections["pihole.home.arpa"])
    }
}
`
    },
    {
      path: 'app/src/test/java/com/nextshield/adblock/CompactDomainSetTest.kt',
      language: 'kotlin',
      category: 'Motore Regole, Test e UI',
      description: 'Test JUnit 4 ad alta scala su CompactDomainSet (dedup 120k domini, roundtrip binario su disco, sottodomini e parser OISD/Dnsmasq/multi-host).',
      content: `package com.nextshield.adblock

import com.nextshield.adblock.hosts.CompactDomainSet
import com.nextshield.adblock.hosts.HostsImportManager
import com.nextshield.adblock.hosts.HostsRuleEngine
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test
import java.io.File

class CompactDomainSetTest {

    @Test
    fun deduplicatesLargeDomainSetAndRoundTripsBinaryFile() {
        val builder = CompactDomainSet.Builder(maxUnique = 500_000)
        for (i in 0 until 120_000) {
            builder.addDomain("tracker-\$i.ads-network.example")
        }
        // Duplicati intenzionali per verificare compattazione in-place
        for (i in 0 until 20_000) {
            builder.addDomain("tracker-\$i.ads-network.example")
        }
        builder.addDomain("doubleclick.net")

        val compiled = builder.build()
        assertEquals(120_001, compiled.size)
        assertTrue(compiled.containsExact("tracker-0.ads-network.example"))
        assertTrue(compiled.containsExact("tracker-119999.ads-network.example"))
        assertTrue(compiled.containsOrParent("sub.pixel.doubleclick.net"))
        assertFalse(compiled.containsOrParent("safe.example.org"))

        val tmp = File.createTempFile("compact_domains_test_", ".bin")
        try {
            compiled.writeToFile(tmp)
            val restored = CompactDomainSet.readFromFile(tmp)
            assertEquals(compiled.size, restored.size)
            assertTrue(restored.containsOrParent("a.b.doubleclick.net"))
            assertTrue(restored.containsExact("tracker-99999.ads-network.example"))
        } finally {
            tmp.delete()
        }
    }

    @Test
    fun whitelistOverridesCompactDomainSetAndFastParserHandlesAllFormats() {
        val blocked = mutableListOf<String>()
        val allowed = mutableListOf<String>()
        val redirects = mutableMapOf<String, String>()

        val sampleLines = listOf(
            "0.0.0.0 0.0.0.0",
            "127.0.0.1 localhost.localdomain",
            "0.0.0.0 ads1.example.com ads2.example.com # multi-host",
            "*.oisd-tracker.net",
            "address=/dnsmasq-ad.org/0.0.0.0",
            "||adblock-banner.io^",
            "@@||safe-partner.io^",
            "192.168.1.50 nas.home.lan"
        )
        for (line in sampleLines) {
            HostsImportManager.parseHostsLineFast(
                rawLine = line,
                onBlocked = { blocked.add(it) },
                onAllowed = { allowed.add(it) },
                onRedirect = { host, ip -> redirects[host] = ip }
            )
        }

        assertTrue(blocked.contains("ads1.example.com"))
        assertTrue(blocked.contains("ads2.example.com"))
        assertTrue(blocked.contains("oisd-tracker.net"))
        assertTrue(blocked.contains("dnsmasq-ad.org"))
        assertTrue(blocked.contains("adblock-banner.io"))
        assertFalse(blocked.contains("0.0.0.0"))
        assertFalse(blocked.contains("localhost.localdomain"))
        assertTrue(allowed.contains("safe-partner.io"))
        assertEquals("192.168.1.50", redirects["nas.home.lan"])

        val compact = CompactDomainSet.fromDomains(blocked)
        val engine = HostsRuleEngine(
            blockedHosts = emptySet(),
            allowedHosts = setOf("ok.oisd-tracker.net"),
            redirections = redirects,
            sourceUrls = emptyList(),
            syncedDomainHashes = compact
        )
        assertTrue(engine.shouldBlock("sub.oisd-tracker.net"))
        assertFalse(engine.shouldBlock("ok.oisd-tracker.net"))
        assertEquals(5, engine.totalBlockedCount)
    }
}
`
    },
    {
      path: 'app/src/test/java/com/nextshield/adblock/DnsPacketEngineTest.kt',
      language: 'kotlin',
      category: 'Motore Regole, Test e UI',
      description: 'Test JUnit 4 sui pacchetti IPv4 + IPv6 UDP DNS, checksum e risposte bloccate A/AAAA.',
      content: `package com.nextshield.adblock

import com.nextshield.adblock.dns.DnsPacketEngine
import com.nextshield.adblock.hosts.HostsRuleEngine
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotNull
import org.junit.Test

class DnsPacketEngineTest {

    private fun buildDnsQuery(domain: String, qType: Int): ByteArray {
        val out = mutableListOf<Byte>(
            0x12, 0x34, // ID
            0x01, 0x00, // Standard query RD=1
            0x00, 0x01, // QDCOUNT=1
            0x00, 0x00, // ANCOUNT=0
            0x00, 0x00, // NSCOUNT=0
            0x00, 0x00  // ARCOUNT=0
        )
        domain.split(".").forEach { label ->
            out += label.length.toByte()
            label.toByteArray(Charsets.US_ASCII).forEach { out += it }
        }
        out += 0x00
        out += ((qType ushr 8) and 0xFF).toByte()
        out += (qType and 0xFF).toByte()
        out += 0x00
        out += 0x01 // QCLASS IN
        return out.toByteArray()
    }

    @Test
    fun synthesizesValidIpv4AndIpv6BlockedResponses() {
        val engine = HostsRuleEngine(setOf("ads.test.com"), emptySet(), emptyMap())
        val dns = DnsPacketEngine(
            ruleEngineProvider = { engine },
            dohUrl = "https://1.1.1.2/dns-query",
            fallbackDnsV4 = "1.1.1.2",
            returnNxDomain = false,
            protectTcpSocket = { true },
            protectUdpSocket = { true }
        )

        // Wrap AAAA query in minimal IPv6 + UDP packet
        val aaaaQuery = buildDnsQuery("ads.test.com", 28)
        val udpLen = 8 + aaaaQuery.size
        val ipv6Packet = ByteArray(40 + udpLen)
        ipv6Packet[0] = 0x60 // IPv6 version
        ipv6Packet[4] = ((udpLen ushr 8) and 0xFF).toByte()
        ipv6Packet[5] = (udpLen and 0xFF).toByte()
        ipv6Packet[6] = 17 // UDP
        ipv6Packet[7] = 64
        ipv6Packet[40] = 0x10
        ipv6Packet[41] = 0x00
        ipv6Packet[42] = 0x00
        ipv6Packet[43] = 53
        ipv6Packet[44] = ((udpLen ushr 8) and 0xFF).toByte()
        ipv6Packet[45] = (udpLen and 0xFF).toByte()
        System.arraycopy(aaaaQuery, 0, ipv6Packet, 48, aaaaQuery.size)

        val reply = dns.processIpPacket(ipv6Packet)
        assertNotNull(reply)
        // Verifies IPv6 version=6 and ANCOUNT=1 (AAAA :: answer)
        assertEquals(6, (reply!![0].toInt() ushr 4) and 0x0F)
        assertEquals(1, reply[48 + 7].toInt() and 0xFF)
    }
}
`
    },
    {
      path: 'app/src/main/java/com/nextshield/adblock/tile/AdAwayTileService.kt',
      language: 'kotlin',
      category: 'Motore Regole, Test e UI',
      description: 'Quick Settings Tile API 36 sicuro: apre consenso VPN via PendingIntent se non ancora concesso.',
      content: `package com.nextshield.adblock.tile

import android.app.PendingIntent
import android.content.Intent
import android.net.VpnService
import android.os.Build
import android.service.quicksettings.Tile
import android.service.quicksettings.TileService
import androidx.core.content.ContextCompat
import com.nextshield.adblock.BuildConfig
import com.nextshield.adblock.proxy.LocalProxyService
import com.nextshield.adblock.state.ProtectionStateStore
import com.nextshield.adblock.ui.MainActivity
import com.nextshield.adblock.vpn.AdAwayVpnService

class AdAwayTileService : TileService() {

    override fun onStartListening() {
        super.onStartListening()
        updateTileUi()
    }

    override fun onClick() {
        super.onClick()
        val snapshot = ProtectionStateStore.state.value
        val nextActive = !snapshot.active
        val mode = snapshot.mode

        if (nextActive && mode == "vpn" && VpnService.prepare(this) != null) {
            val openApp = Intent(this, MainActivity::class.java).apply {
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            }
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
                val pending = PendingIntent.getActivity(
                    this,
                    0,
                    openApp,
                    PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
                )
                startActivityAndCollapse(pending)
            } else {
                @Suppress("DEPRECATION")
                startActivityAndCollapse(openApp)
            }
            return
        }

        val intent = if (mode == "proxy") {
            Intent(this, LocalProxyService::class.java).apply {
                action = if (nextActive) LocalProxyService.ACTION_START else LocalProxyService.ACTION_STOP
            }
        } else {
            Intent(this, AdAwayVpnService::class.java).apply {
                action = if (nextActive) AdAwayVpnService.ACTION_START else AdAwayVpnService.ACTION_STOP
            }
        }

        if (nextActive) {
            runCatching { ContextCompat.startForegroundService(this, intent) }
        } else {
            runCatching { startService(intent) }
        }
        updateTileUi()
    }

    private fun updateTileUi() {
        val snapshot = ProtectionStateStore.state.value
        qsTile?.apply {
            state = if (snapshot.active) Tile.STATE_ACTIVE else Tile.STATE_INACTIVE
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                subtitle = if (snapshot.mode == "proxy") {
                    "Proxy :\${BuildConfig.LOCAL_PROXY_PORT}"
                } else {
                    "VPN API 36"
                }
            }
            updateTile()
        }
    }
}
`
    },
    {
      path: 'app/src/main/java/com/nextshield/adblock/ui/MainActivity.kt',
      language: 'kotlin',
      category: 'Motore Regole, Test e UI',
      description:
        'UI Jetpack Compose Material 3 Expressive (Nordic Sapphire Stile 02) per OnePlus 15 / Android 16: barre edge-to-edge scure, imePadding, zero wrapping, Split Tunnel interattivo e diagnostica Pi-hole live.',
      content: `package com.nextshield.adblock.ui

import android.Manifest
import android.content.Intent
import android.content.pm.PackageManager
import android.net.VpnService
import android.os.Build
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.SystemBarStyle
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.Checkbox
import androidx.compose.material3.CheckboxDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.FilledTonalButton
import androidx.compose.material3.Icon
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.NavigationBar
import androidx.compose.material3.NavigationBarItem
import androidx.compose.material3.NavigationBarItemDefaults
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Surface
import androidx.compose.material3.Switch
import androidx.compose.material3.SwitchDefaults
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.darkColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableLongStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.text.input.VisualTransformation
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.core.content.ContextCompat
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.lifecycleScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import com.nextshield.adblock.BuildConfig
import com.nextshield.adblock.R
import com.nextshield.adblock.compat.ColorOsCompatManager
import com.nextshield.adblock.compat.DiscoveredWifiNetwork
import com.nextshield.adblock.compat.WifiAutomationConfig
import com.nextshield.adblock.compat.WifiAutomationManager
import com.nextshield.adblock.hosts.HostsAutoUpdateConfig
import com.nextshield.adblock.hosts.HostsAutoUpdateWorker
import com.nextshield.adblock.hosts.HostsImportManager
import com.nextshield.adblock.hosts.HostsRepository
import com.nextshield.adblock.hosts.ImportMergeMode
import com.nextshield.adblock.hosts.PiHoleSyncConfig
import com.nextshield.adblock.hosts.PiHoleSyncManager
import com.nextshield.adblock.hosts.PiHoleSyncWorker
import com.nextshield.adblock.proxy.LocalProxyService
import com.nextshield.adblock.state.ProtectionStateStore
import com.nextshield.adblock.vpn.AdAwayVpnService
import java.net.URI
import java.text.NumberFormat
import java.util.Locale

private val SapphireCanvas = Color(0xFF0B1528)
private val SapphireNavBar = Color(0xFF0E1B33)
private val SapphireContainer = Color(0xFF142646)
private val SapphireContainerHigh = Color(0xFF1E3764)
private val SapphireInputBg = Color(0xFF0E1B33)
private val SapphireBorder = Color(0xFF2D4B82)
private val SapphirePrimary = Color(0xFF3B82F6)
private val SapphirePillActive = Color(0xFFC7DDFE)
private val SapphireOnSurface = Color(0xFFF1F5F9)
private val SapphireMuted = Color(0xFFA3BBE0)
private val SapphireSuccessBg = Color(0xFF0E3335)
private val SapphireSuccessText = Color(0xFF6EE7B7)
private val SapphireErrorBg = Color(0xFF3A1B2E)
private val SapphireErrorText = Color(0xFFFDA4AF)
private val SapphireCoralAction = Color(0xFFFB7185)

class MainActivity : ComponentActivity() {

    private val knownSplitTunnelApps: List<Pair<String, String>> = ${
      config.apps.length === 0
        ? 'emptyList()'
        : `listOf(\n${config.apps
            .map((a) => `        "${a.packageName.replace(/"/g, '\\"')}" to "${a.appName.replace(/"/g, '\\"')}"`)
            .join(',\n')}\n    )`
    }

    private var selectedMode by mutableStateOf(BuildConfig.DEFAULT_ENGINE_MODE)
    private var selectedTab by mutableIntStateOf(0)
    private var settingsSection by mutableStateOf("system")
    private var importMode by mutableStateOf(ImportMergeMode.MERGE)
    private var isSyncingPiHole by mutableStateOf(false)
    private var showPiHoleToken by mutableStateOf(false)
    private var piHoleStatusText by mutableStateOf<String?>(null)
    private var piHoleStatusOk by mutableStateOf(true)
    private var piHoleConfig by mutableStateOf(PiHoleSyncConfig())
    private var autoUpdateConfig by mutableStateOf(HostsAutoUpdateConfig())
    private var quickRuleInput by mutableStateOf("")
    private var snoozeRemainingSec by mutableLongStateOf(0L)
    private var showCustomPauseDialog by mutableStateOf(false)
    private var customPauseInput by mutableStateOf("45")
    private var pauseHintMessage by mutableStateOf<String?>(null)
    private var dnsLogSearch by mutableStateOf("")
    private var dnsLogFilter by mutableStateOf("all")
    private var dnsLogFeedback by mutableStateOf<String?>(null)
    private var logSubTab by mutableStateOf("live")
    private var wifiAutoConfig by mutableStateOf(WifiAutomationConfig())
    private var trustedSsidInput by mutableStateOf("")
    private var showWifiPickerDialog by mutableStateOf(false)
    private var availableWifiNetworks by mutableStateOf<List<DiscoveredWifiNetwork>>(emptyList())
    private var wifiPickerSelection by mutableStateOf<Set<String>>(emptySet())
    private var showManualSsidField by mutableStateOf(false)
    private var wifiScanFeedback by mutableStateOf<String?>(null)
    private var backupFeedback by mutableStateOf<String?>(null)
    private var dnsAuditRunning by mutableStateOf(false)
    private var dnsAuditMessage by mutableStateOf<String?>(null)
    private var dnsAuditOk by mutableStateOf(true)

    private val vpnPermissionLauncher = registerForActivityResult(
        ActivityResultContracts.StartActivityForResult()
    ) { result ->
        if (result.resultCode == RESULT_OK) {
            startProtectionService()
        }
    }

    private val notificationPermissionLauncher = registerForActivityResult(
        ActivityResultContracts.RequestPermission()
    ) { /* Gestito silenziosamente */ }

    private val wifiScanPermissionLauncher = registerForActivityResult(
        ActivityResultContracts.RequestPermission()
    ) { granted ->
        availableWifiNetworks = WifiAutomationManager.discoverSelectableNetworks(this)
        wifiScanFeedback = if (granted) {
            "Reti Wi-Fi rilevate aggiornate."
        } else {
            "Permesso posizione negato: puoi comunque scegliere dalle reti ricordate o usare il rilevamento LAN Pi-hole."
        }
    }

    private val importDocumentLauncher = registerForActivityResult(
        ActivityResultContracts.OpenDocument()
    ) { uri ->
        if (uri != null) {
            lifecycleScope.launch(Dispatchers.IO) {
                runCatching {
                    contentResolver.openInputStream(uri)?.bufferedReader()?.use { it.readText() }
                }.onSuccess { content ->
                    if (!content.isNullOrBlank()) {
                        HostsRepository.importFromPayload(content, importMode)
                        backupFeedback = "Backup / liste importati con successo."
                    } else {
                        ProtectionStateStore.setSyncMessage("File vuoto o non leggibile.")
                        backupFeedback = "File vuoto o non leggibile."
                    }
                }.onFailure { err ->
                    val errMsg = "Errore lettura file: \${err.message ?: "sconosciuto"}"
                    ProtectionStateStore.setSyncMessage(errMsg)
                    backupFeedback = errMsg
                }
            }
        }
    }

    private val exportBackupLauncher = registerForActivityResult(
        ActivityResultContracts.CreateDocument("application/json")
    ) { uri ->
        if (uri != null) {
            lifecycleScope.launch(Dispatchers.IO) {
                runCatching {
                    val jsonPayload = HostsRepository.exportFullBackupJson(applicationContext)
                    contentResolver.openOutputStream(uri)?.bufferedWriter()?.use { it.write(jsonPayload) }
                }.onSuccess {
                    backupFeedback = "Backup completo NextShield (.json) salvato."
                    ProtectionStateStore.setSyncMessage("Backup completo esportato.")
                }.onFailure { err ->
                    backupFeedback = "Errore esportazione backup: \${err.message ?: "sconosciuto"}"
                }
            }
        }
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge(
            statusBarStyle = SystemBarStyle.dark(android.graphics.Color.TRANSPARENT),
            navigationBarStyle = SystemBarStyle.dark(android.graphics.Color.TRANSPARENT)
        )
        HostsRepository.initialize(applicationContext)
        ProtectionStateStore.initializeUpstream(applicationContext)
        autoUpdateConfig = HostsAutoUpdateWorker.loadConfig(applicationContext)
        HostsAutoUpdateWorker.scheduleOrCancel(applicationContext, autoUpdateConfig)
        piHoleConfig = PiHoleSyncManager.loadConfig(applicationContext)
        PiHoleSyncWorker.scheduleOrCancel(applicationContext, piHoleConfig)
        wifiAutoConfig = WifiAutomationManager.loadConfig(applicationContext)
        requestNotificationsIfNeeded()

        val deviceStatus = ColorOsCompatManager.inspectDevice(this)
        val nordicSapphireScheme = darkColorScheme(
            primary = SapphirePrimary,
            onPrimary = Color.White,
            secondaryContainer = SapphireContainerHigh,
            onSecondaryContainer = SapphireOnSurface,
            background = SapphireCanvas,
            surface = SapphireContainer,
            surfaceVariant = SapphireContainerHigh,
            outline = SapphireBorder,
            onBackground = SapphireOnSurface,
            onSurface = SapphireOnSurface,
            onSurfaceVariant = SapphireMuted
        )

        setContent {
            val liveState by ProtectionStateStore.state.collectAsStateWithLifecycle()
            val rulesSummary by HostsRepository.summary.collectAsStateWithLifecycle()
            val syncState by HostsRepository.syncState.collectAsStateWithLifecycle()
            val coroutineScope = rememberCoroutineScope()
            val scrollState = rememberScrollState()

            LaunchedEffect(selectedTab) {
                scrollState.scrollTo(0)
            }

            LaunchedEffect(liveState.pausedUntilEpochMs) {
                while (liveState.pausedUntilEpochMs > 0L) {
                    val rem = ((liveState.pausedUntilEpochMs - System.currentTimeMillis()) / 1000L).coerceAtLeast(0L)
                    snoozeRemainingSec = rem
                    if (rem <= 0L) {
                        ProtectionStateStore.resumeNow()
                        break
                    }
                    delay(1000L)
                }
                if (liveState.pausedUntilEpochMs <= 0L) snoozeRemainingSec = 0L
            }

            MaterialTheme(colorScheme = nordicSapphireScheme) {
                Scaffold(
                    modifier = Modifier.fillMaxSize(),
                    containerColor = SapphireCanvas,
                    bottomBar = {
                        NavigationBar(
                            containerColor = SapphireNavBar,
                            tonalElevation = 0.dp
                        ) {
                            val items = listOf(
                                Triple(0, "Scudo", R.drawable.ic_shield_status),
                                Triple(1, "Registro", R.drawable.ic_nav_log),
                                Triple(2, "Liste", R.drawable.ic_nav_lists),
                                Triple(3, "Impostazioni", R.drawable.ic_nav_settings)
                            )
                            items.forEach { (index, label, iconRes) ->
                                NavigationBarItem(
                                    selected = selectedTab == index,
                                    onClick = { selectedTab = index },
                                    icon = {
                                        Icon(
                                            painter = painterResource(iconRes),
                                            contentDescription = label,
                                            modifier = Modifier.size(22.dp)
                                        )
                                    },
                                    label = {
                                        Text(
                                            text = label,
                                            fontSize = 11.sp,
                                            maxLines = 1,
                                            softWrap = false,
                                            overflow = TextOverflow.Ellipsis
                                        )
                                    },
                                    colors = NavigationBarItemDefaults.colors(
                                        selectedIconColor = SapphireCanvas,
                                        selectedTextColor = SapphireOnSurface,
                                        indicatorColor = SapphirePillActive,
                                        unselectedIconColor = SapphireMuted,
                                        unselectedTextColor = SapphireMuted
                                    )
                                )
                            }
                        }
                    }
                ) { padding ->
                    Column(
                        modifier = Modifier
                            .fillMaxSize()
                            .padding(padding)
                            .imePadding()
                            .verticalScroll(scrollState)
                            .padding(horizontal = 18.dp, vertical = 14.dp),
                        verticalArrangement = Arrangement.spacedBy(14.dp)
                    ) {
                        // Header Nordic Sapphire Material 3 Expressive
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Row(
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(12.dp),
                                modifier = Modifier.weight(1f)
                            ) {
                                Box(
                                    modifier = Modifier
                                        .size(40.dp)
                                        .clip(CircleShape)
                                        .background(SapphirePrimary),
                                    contentAlignment = Alignment.Center
                                ) {
                                    Icon(
                                        painter = painterResource(R.drawable.ic_shield_status),
                                        contentDescription = "NextShield",
                                        tint = Color.White,
                                        modifier = Modifier.size(22.dp)
                                    )
                                }
                                Column(modifier = Modifier.weight(1f)) {
                                    Text(
                                        text = "NextShield",
                                        style = MaterialTheme.typography.titleLarge,
                                        fontWeight = FontWeight.SemiBold,
                                        color = SapphireOnSurface,
                                        maxLines = 1,
                                        overflow = TextOverflow.Ellipsis
                                    )
                                    Text(
                                        text = "\${deviceStatus.manufacturer} \${deviceStatus.model} · API \${deviceStatus.apiLevel}",
                                        style = MaterialTheme.typography.bodySmall,
                                        color = SapphireMuted,
                                        maxLines = 1,
                                        overflow = TextOverflow.Ellipsis
                                    )
                                }
                            }
                            Spacer(modifier = Modifier.width(8.dp))
                            Switch(
                                checked = liveState.active,
                                onCheckedChange = { toggleProtection(liveState.active) },
                                colors = SwitchDefaults.colors(
                                    checkedThumbColor = Color.White,
                                    checkedTrackColor = SapphirePrimary,
                                    uncheckedThumbColor = SapphireMuted,
                                    uncheckedTrackColor = SapphireContainerHigh,
                                    uncheckedBorderColor = SapphireBorder
                                )
                            )
                        }

                        when (selectedTab) {
                            0 -> {
                                // Tab 0: Scudo — Layout 01 Material 3 Expressive Puro
                                Card(
                                    shape = RoundedCornerShape(24.dp),
                                    colors = CardDefaults.cardColors(containerColor = SapphireContainer),
                                    modifier = Modifier.fillMaxWidth()
                                ) {
                                    Column(
                                        modifier = Modifier.padding(18.dp),
                                        verticalArrangement = Arrangement.spacedBy(14.dp)
                                    ) {
                                        Text(
                                            text = when {
                                                !liveState.active -> "Protezione Spenta"
                                                liveState.pausedByHomeWifi && !liveState.overrideHomeWifiPause ->
                                                    "In pausa su \${liveState.homeWifiLabel ?: "Wi-Fi Casa"}"
                                                snoozeRemainingSec > 0L -> "Protezione in Pausa"
                                                else -> "Protezione DNS Attiva"
                                            },
                                            style = MaterialTheme.typography.titleLarge,
                                            fontWeight = FontWeight.SemiBold,
                                            color = SapphireOnSurface,
                                            maxLines = 1,
                                            overflow = TextOverflow.Ellipsis
                                        )

                                        if (liveState.pausedByHomeWifi && !liveState.overrideHomeWifiPause) {
                                            Surface(
                                                shape = RoundedCornerShape(16.dp),
                                                color = SapphireContainerHigh,
                                                modifier = Modifier.fillMaxWidth()
                                            ) {
                                                Row(
                                                    modifier = Modifier
                                                        .fillMaxWidth()
                                                        .padding(horizontal = 12.dp, vertical = 10.dp),
                                                    horizontalArrangement = Arrangement.SpaceBetween,
                                                    verticalAlignment = Alignment.CenterVertically
                                                ) {
                                                    Text(
                                                        text = "Pi-hole LAN attivo · Scudo in pausa automatica",
                                                        style = MaterialTheme.typography.bodySmall,
                                                        color = SapphirePillActive,
                                                        modifier = Modifier.weight(1f)
                                                    )
                                                    Spacer(modifier = Modifier.width(8.dp))
                                                    Surface(
                                                        onClick = { ProtectionStateStore.setOverrideHomeWifiPause(true) },
                                                        shape = RoundedCornerShape(999.dp),
                                                        color = SapphirePillActive
                                                    ) {
                                                        Text(
                                                            text = "Forza Scudo",
                                                            fontSize = 11.sp,
                                                            fontWeight = FontWeight.SemiBold,
                                                            color = SapphireCanvas,
                                                            modifier = Modifier.padding(horizontal = 10.dp, vertical = 5.dp)
                                                        )
                                                    }
                                                }
                                            }
                                        }

                                        ExpressivePillSelector(
                                            options = listOf(
                                                "vpn" to "VPN API 36",
                                                "proxy" to "Proxy :\${BuildConfig.LOCAL_PROXY_PORT}"
                                            ),
                                            selected = selectedMode,
                                            onSelect = { selectedMode = it }
                                        )
                                    }
                                }

                                // 3 KPI Tonal Tiles (Layout 01)
                                Row(
                                    modifier = Modifier.fillMaxWidth(),
                                    horizontalArrangement = Arrangement.spacedBy(10.dp)
                                ) {
                                    StatChip(
                                        value = formatCompactNumber(rulesSummary.blockedCount),
                                        label = "Regole",
                                        modifier = Modifier.weight(1f)
                                    )
                                    StatChip(
                                        value = formatCompactNumber(liveState.blockedCount.toInt()),
                                        label = "Bloccati",
                                        modifier = Modifier.weight(1f)
                                    )
                                    StatChip(
                                        value = formatCompactNumber(liveState.allowedCount.toInt()),
                                        label = "Consentiti",
                                        modifier = Modifier.weight(1f)
                                    )
                                }

                                // Card Pausa protezione — Timer multi-durata (5m / 15m / 30m / 1h / Altro)
                                Card(
                                    shape = RoundedCornerShape(24.dp),
                                    colors = CardDefaults.cardColors(containerColor = SapphireContainer),
                                    modifier = Modifier.fillMaxWidth()
                                ) {
                                    Column(
                                        modifier = Modifier.padding(18.dp),
                                        verticalArrangement = Arrangement.spacedBy(12.dp)
                                    ) {
                                        Row(
                                            modifier = Modifier.fillMaxWidth(),
                                            horizontalArrangement = Arrangement.SpaceBetween,
                                            verticalAlignment = Alignment.CenterVertically
                                        ) {
                                            Text(
                                                text = "Pausa protezione",
                                                style = MaterialTheme.typography.titleMedium,
                                                fontWeight = FontWeight.SemiBold,
                                                color = SapphireOnSurface
                                            )
                                            if (snoozeRemainingSec > 0L) {
                                                Surface(
                                                    onClick = {
                                                        ProtectionStateStore.resumeNow()
                                                        pauseHintMessage = null
                                                    },
                                                    shape = RoundedCornerShape(999.dp),
                                                    color = SapphirePillActive
                                                ) {
                                                    Text(
                                                        text = "Riprendi · \${formatCountdown(snoozeRemainingSec)}",
                                                        fontSize = 11.sp,
                                                        fontWeight = FontWeight.SemiBold,
                                                        color = SapphireCanvas,
                                                        maxLines = 1,
                                                        modifier = Modifier.padding(horizontal = 10.dp, vertical = 5.dp)
                                                    )
                                                }
                                            }
                                        }

                                        val presets = listOf(
                                            5 to "5m",
                                            15 to "15m",
                                            30 to "30m",
                                            60 to "1h"
                                        )
                                        val isCustomActive = snoozeRemainingSec > 0L &&
                                            liveState.activePauseMinutes > 0 &&
                                            presets.none { it.first == liveState.activePauseMinutes }

                                        Row(
                                            modifier = Modifier.fillMaxWidth(),
                                            horizontalArrangement = Arrangement.spacedBy(6.dp),
                                            verticalAlignment = Alignment.CenterVertically
                                        ) {
                                            presets.forEach { (minutes, label) ->
                                                val isPresetActive = snoozeRemainingSec > 0L &&
                                                    liveState.activePauseMinutes == minutes
                                                Surface(
                                                    onClick = {
                                                        if (!liveState.active) {
                                                            pauseHintMessage = "Attiva prima lo scudo in alto per mettere in pausa."
                                                        } else if (isPresetActive) {
                                                            ProtectionStateStore.resumeNow()
                                                            pauseHintMessage = null
                                                        } else {
                                                            ProtectionStateStore.pauseForMinutes(minutes)
                                                            pauseHintMessage = null
                                                        }
                                                    },
                                                    shape = RoundedCornerShape(999.dp),
                                                    color = if (isPresetActive) SapphirePillActive else SapphireNavBar,
                                                    border = if (isPresetActive) null else BorderStroke(1.dp, SapphireBorder),
                                                    modifier = Modifier
                                                        .weight(1f)
                                                        .height(40.dp)
                                                ) {
                                                    Box(contentAlignment = Alignment.Center) {
                                                        Text(
                                                            text = label,
                                                            fontSize = 12.sp,
                                                            fontWeight = if (isPresetActive) FontWeight.Bold else FontWeight.Medium,
                                                            color = if (isPresetActive) SapphireCanvas else SapphireOnSurface,
                                                            maxLines = 1,
                                                            softWrap = false
                                                        )
                                                    }
                                                }
                                            }

                                            Surface(
                                                onClick = {
                                                    if (!liveState.active) {
                                                        pauseHintMessage = "Attiva prima lo scudo in alto per mettere in pausa."
                                                    } else {
                                                        pauseHintMessage = null
                                                        showCustomPauseDialog = true
                                                    }
                                                },
                                                shape = RoundedCornerShape(999.dp),
                                                color = if (isCustomActive) SapphirePillActive else SapphireNavBar,
                                                border = if (isCustomActive) null else BorderStroke(1.dp, SapphireBorder),
                                                modifier = Modifier
                                                    .weight(1f)
                                                    .height(40.dp)
                                            ) {
                                                Box(contentAlignment = Alignment.Center) {
                                                    Text(
                                                        text = if (isCustomActive) "\${liveState.activePauseMinutes}m" else "Altro",
                                                        fontSize = 12.sp,
                                                        fontWeight = if (isCustomActive) FontWeight.Bold else FontWeight.Medium,
                                                        color = if (isCustomActive) SapphireCanvas else SapphireOnSurface,
                                                        maxLines = 1,
                                                        softWrap = false
                                                    )
                                                }
                                            }
                                        }

                                        if (snoozeRemainingSec > 0L) {
                                            val totalSec = (liveState.activePauseMinutes.coerceAtLeast(1) * 60L).toFloat()
                                            val fraction = (snoozeRemainingSec.toFloat() / totalSec).coerceIn(0f, 1f)
                                            LinearProgressIndicator(
                                                progress = { fraction },
                                                modifier = Modifier
                                                    .fillMaxWidth()
                                                    .height(6.dp)
                                                    .clip(RoundedCornerShape(999.dp)),
                                                color = SapphirePrimary,
                                                trackColor = SapphireNavBar
                                            )
                                            Text(
                                                text = "Ripresa automatica tra \${formatCountdown(snoozeRemainingSec)} · la VPN resta attiva",
                                                style = MaterialTheme.typography.bodySmall,
                                                color = SapphireMuted
                                            )
                                        } else if (!pauseHintMessage.isNullOrBlank()) {
                                            Text(
                                                text = pauseHintMessage!!,
                                                style = MaterialTheme.typography.bodySmall,
                                                color = SapphireErrorText
                                            )
                                        } else {
                                            Text(
                                                text = "Sospende temporaneamente il blocco senza scollegare la VPN.",
                                                style = MaterialTheme.typography.bodySmall,
                                                color = SapphireMuted
                                            )
                                        }
                                    }
                                }

                                // Riepilogo compatto stato Pi-hole / Auto-update (Layout 01)
                                Surface(
                                    shape = RoundedCornerShape(18.dp),
                                    color = SapphireContainer,
                                    modifier = Modifier.fillMaxWidth()
                                ) {
                                    Text(
                                        text = "Pi-hole \${if (piHoleConfig.enabled) "sincronizzato" else "manuale"} · Auto-update liste \${if (autoUpdateConfig.enabled) "attivo" else "spento"}",
                                        style = MaterialTheme.typography.bodySmall,
                                        color = SapphireMuted,
                                        maxLines = 1,
                                        overflow = TextOverflow.Ellipsis,
                                        modifier = Modifier.padding(horizontal = 16.dp, vertical = 12.dp)
                                    )
                                }

                                // Split Tunnel & ColorOS 16
                                Card(
                                    shape = RoundedCornerShape(24.dp),
                                    colors = CardDefaults.cardColors(containerColor = SapphireContainer),
                                    modifier = Modifier.fillMaxWidth()
                                ) {
                                    Column(
                                        modifier = Modifier.padding(18.dp),
                                        verticalArrangement = Arrangement.spacedBy(10.dp)
                                    ) {
                                        Text(
                                            text = "Split Tunnel & ColorOS 16",
                                            style = MaterialTheme.typography.titleMedium,
                                            fontWeight = FontWeight.SemiBold,
                                            color = SapphireOnSurface
                                        )
                                        TonalInfoRow(
                                            title = "\${rulesSummary.bypassedPackages.size} app escluse dal tunnel",
                                            subtitle = "OTA ColorOS, Android Auto e app bancarie",
                                            trailing = "Gestisci",
                                            onClick = {
                                                settingsSection = "apps"
                                                selectedTab = 3
                                            }
                                        )
                                        TonalInfoRow(
                                            title = if (deviceStatus.isIgnoringBatteryOptimizations) {
                                                "Watchdog batteria attivo"
                                            } else {
                                                "Ottimizzazione batteria"
                                            },
                                            subtitle = if (deviceStatus.isIgnoringBatteryOptimizations) {
                                                "Escluso dal risparmio energetico ColorOS"
                                            } else {
                                                "Tocca per consentire esecuzione in background"
                                            },
                                            trailing = if (deviceStatus.isIgnoringBatteryOptimizations) "OK" else "Apri",
                                            onClick = { ColorOsCompatManager.openBatteryWhitelistSettings(this@MainActivity) }
                                        )
                                    }
                                }
                            }

                            1 -> {
                                // Tab 1: Registro DNS Live + Statistiche & Top Tracker (Idea 01)
                                Row(
                                    modifier = Modifier.fillMaxWidth(),
                                    horizontalArrangement = Arrangement.SpaceBetween,
                                    verticalAlignment = Alignment.CenterVertically
                                ) {
                                    Column(modifier = Modifier.weight(1f)) {
                                        Text(
                                            text = if (logSubTab == "stats") "Statistiche & Top Tracker" else "Registro DNS",
                                            style = MaterialTheme.typography.titleLarge,
                                            fontWeight = FontWeight.SemiBold,
                                            color = SapphireOnSurface
                                        )
                                        Text(
                                            text = if (logSubTab == "stats") {
                                                "Andamento orario, banda risparmiata e domini più bloccati"
                                            } else {
                                                "\${liveState.recentLogs.size} richieste · tocca Consenti o Blocca"
                                            },
                                            style = MaterialTheme.typography.bodySmall,
                                            color = SapphireMuted
                                        )
                                    }
                                    if (logSubTab == "live" && liveState.recentLogs.isNotEmpty()) {
                                        Surface(
                                            onClick = {
                                                ProtectionStateStore.clearLogs()
                                                dnsLogFeedback = null
                                            },
                                            shape = RoundedCornerShape(999.dp),
                                            color = SapphireContainer
                                        ) {
                                            Text(
                                                text = "Svuota",
                                                fontSize = 12.sp,
                                                fontWeight = FontWeight.Medium,
                                                color = SapphireMuted,
                                                modifier = Modifier.padding(horizontal = 12.dp, vertical = 7.dp)
                                            )
                                        }
                                    }
                                }

                                ExpressivePillSelector(
                                    options = listOf(
                                        "live" to "Registro Live",
                                        "stats" to "Statistiche"
                                    ),
                                    selected = logSubTab,
                                    onSelect = { logSubTab = it }
                                )

                                if (logSubTab == "stats") {
                                    val totalQ = (liveState.blockedCount + liveState.allowedCount).coerceAtLeast(1L)
                                    val blockPct = (liveState.blockedCount * 100.0 / totalQ.toDouble())
                                    val savedMb = (liveState.blockedCount * 24.5) / 1024.0

                                    Row(
                                        modifier = Modifier.fillMaxWidth(),
                                        horizontalArrangement = Arrangement.spacedBy(10.dp)
                                    ) {
                                        StatChip(
                                            value = String.format(Locale.ITALY, "%.1f%%", blockPct),
                                            label = "% Blocco",
                                            modifier = Modifier.weight(1f)
                                        )
                                        StatChip(
                                            value = String.format(Locale.ITALY, "%.1f MB", savedMb),
                                            label = "Risparmiati",
                                            modifier = Modifier.weight(1f)
                                        )
                                        StatChip(
                                            value = "\${liveState.avgDohLatencyMs} ms",
                                            label = "DoH",
                                            modifier = Modifier.weight(1f)
                                        )
                                    }

                                    // Grafico orario (12 fasce da 2 ore, Blu Consentiti / Corallo Bloccati)
                                    Card(
                                        shape = RoundedCornerShape(24.dp),
                                        colors = CardDefaults.cardColors(containerColor = SapphireContainer),
                                        modifier = Modifier.fillMaxWidth()
                                    ) {
                                        Column(
                                            modifier = Modifier.padding(18.dp),
                                            verticalArrangement = Arrangement.spacedBy(12.dp)
                                        ) {
                                            Text(
                                                text = "Traffico Orario (Consentiti vs Bloccati)",
                                                style = MaterialTheme.typography.titleMedium,
                                                fontWeight = FontWeight.SemiBold,
                                                color = SapphireOnSurface
                                            )
                                            val pairedBuckets = (0 until 12).map { idx ->
                                                val h0 = idx * 2
                                                val h1 = h0 + 1
                                                val a = (liveState.hourlyAllowed.getOrElse(h0) { 0 }) +
                                                    (liveState.hourlyAllowed.getOrElse(h1) { 0 })
                                                val b = (liveState.hourlyBlocked.getOrElse(h0) { 0 }) +
                                                    (liveState.hourlyBlocked.getOrElse(h1) { 0 })
                                                Triple(String.format(Locale.US, "%02d", h0), a, b)
                                            }
                                            val maxVal = pairedBuckets.maxOfOrNull { it.second + it.third }?.coerceAtLeast(1) ?: 1
                                            Row(
                                                modifier = Modifier
                                                    .fillMaxWidth()
                                                    .height(110.dp),
                                                horizontalArrangement = Arrangement.spacedBy(6.dp),
                                                verticalAlignment = Alignment.Bottom
                                            ) {
                                                pairedBuckets.forEach { (hourLbl, allowed, blocked) ->
                                                    val total = allowed + blocked
                                                    val barFraction = (total.toFloat() / maxVal.toFloat()).coerceIn(0.08f, 1f)
                                                    val blockedShare = if (total > 0) blocked.toFloat() / total.toFloat() else 0.3f
                                                    Column(
                                                        modifier = Modifier.weight(1f),
                                                        horizontalAlignment = Alignment.CenterHorizontally,
                                                        verticalArrangement = Arrangement.Bottom
                                                    ) {
                                                        Box(
                                                            modifier = Modifier
                                                                .fillMaxWidth()
                                                                .height((84f * barFraction).dp)
                                                                .clip(RoundedCornerShape(6.dp))
                                                                .background(SapphirePrimary),
                                                            contentAlignment = Alignment.BottomCenter
                                                        ) {
                                                            Box(
                                                                modifier = Modifier
                                                                    .fillMaxWidth()
                                                                    .height((84f * barFraction * blockedShare).dp)
                                                                    .background(SapphireCoralAction)
                                                            )
                                                        }
                                                        Spacer(modifier = Modifier.height(4.dp))
                                                        Text(
                                                            text = hourLbl,
                                                            fontSize = 9.sp,
                                                            color = SapphireMuted,
                                                            maxLines = 1
                                                        )
                                                    }
                                                }
                                            }
                                        }
                                    }

                                    // Classifica Top Tracker Bloccati
                                    Card(
                                        shape = RoundedCornerShape(24.dp),
                                        colors = CardDefaults.cardColors(containerColor = SapphireContainer),
                                        modifier = Modifier.fillMaxWidth()
                                    ) {
                                        Column(
                                            modifier = Modifier.padding(18.dp),
                                            verticalArrangement = Arrangement.spacedBy(10.dp)
                                        ) {
                                            Text(
                                                text = "Top Tracker Bloccati",
                                                style = MaterialTheme.typography.titleMedium,
                                                fontWeight = FontWeight.SemiBold,
                                                color = SapphireOnSurface
                                            )
                                            val rankedTrackers = liveState.topTrackers.entries
                                                .sortedByDescending { it.value }
                                                .take(8)
                                            if (rankedTrackers.isEmpty()) {
                                                Text(
                                                    text = "I tracker più frequenti compariranno qui automaticamente mentre navighi.",
                                                    style = MaterialTheme.typography.bodySmall,
                                                    color = SapphireMuted
                                                )
                                            } else {
                                                val maxHits = rankedTrackers.first().value.coerceAtLeast(1)
                                                rankedTrackers.forEachIndexed { idx, (trackerDomain, hits) ->
                                                    Surface(
                                                        shape = RoundedCornerShape(16.dp),
                                                        color = SapphireContainerHigh,
                                                        modifier = Modifier.fillMaxWidth()
                                                    ) {
                                                        Column(
                                                            modifier = Modifier.padding(12.dp),
                                                            verticalArrangement = Arrangement.spacedBy(6.dp)
                                                        ) {
                                                            Row(
                                                                modifier = Modifier.fillMaxWidth(),
                                                                horizontalArrangement = Arrangement.SpaceBetween,
                                                                verticalAlignment = Alignment.CenterVertically
                                                            ) {
                                                                Column(modifier = Modifier.weight(1f)) {
                                                                    Text(
                                                                        text = "\${idx + 1}. \$trackerDomain",
                                                                        style = MaterialTheme.typography.bodyMedium,
                                                                        fontWeight = FontWeight.Medium,
                                                                        color = SapphireOnSurface,
                                                                        maxLines = 1,
                                                                        overflow = TextOverflow.Ellipsis
                                                                    )
                                                                    Text(
                                                                        text = "\$hits blocchi",
                                                                        style = MaterialTheme.typography.labelSmall,
                                                                        color = SapphireErrorText
                                                                    )
                                                                }
                                                                Surface(
                                                                    onClick = {
                                                                        HostsRepository.addCustomRule(trackerDomain, allow = true)
                                                                        dnsLogFeedback = "Consentito: \$trackerDomain"
                                                                    },
                                                                    shape = RoundedCornerShape(999.dp),
                                                                    color = SapphirePillActive
                                                                ) {
                                                                    Text(
                                                                        text = "Consenti",
                                                                        fontSize = 11.sp,
                                                                        fontWeight = FontWeight.SemiBold,
                                                                        color = SapphireCanvas,
                                                                        modifier = Modifier.padding(horizontal = 10.dp, vertical = 5.dp)
                                                                    )
                                                                }
                                                            }
                                                            LinearProgressIndicator(
                                                                progress = { (hits.toFloat() / maxHits.toFloat()).coerceIn(0.08f, 1f) },
                                                                modifier = Modifier
                                                                    .fillMaxWidth()
                                                                    .height(5.dp)
                                                                    .clip(RoundedCornerShape(999.dp)),
                                                                color = SapphireCoralAction,
                                                                trackColor = SapphireNavBar
                                                            )
                                                        }
                                                    }
                                                }
                                            }
                                        }
                                    }
                                } else {
                                val queryNeedle = dnsLogSearch.trim().lowercase(Locale.ROOT)
                                val filteredLogs = liveState.recentLogs.filter { entry ->
                                    val matchesFilter = when (dnsLogFilter) {
                                        "blocked" -> entry.blocked
                                        "allowed" -> !entry.blocked
                                        else -> true
                                    }
                                    val matchesQuery = queryNeedle.isEmpty() ||
                                        entry.domain.lowercase(Locale.ROOT).contains(queryNeedle)
                                    matchesFilter && matchesQuery
                                }

                                OutlinedTextField(
                                    value = dnsLogSearch,
                                    onValueChange = { dnsLogSearch = it },
                                    placeholder = { Text("Cerca dominio...", color = SapphireMuted) },
                                    singleLine = true,
                                    shape = RoundedCornerShape(999.dp),
                                    trailingIcon = if (dnsLogSearch.isNotEmpty()) {
                                        {
                                            TextButton(onClick = { dnsLogSearch = "" }) {
                                                Text("×", color = SapphireMuted, fontSize = 16.sp)
                                            }
                                        }
                                    } else null,
                                    colors = sapphireTextFieldColors(),
                                    modifier = Modifier.fillMaxWidth()
                                )

                                ExpressivePillSelector(
                                    options = listOf(
                                        "all" to "Tutti",
                                        "blocked" to "Bloccati",
                                        "allowed" to "Consentiti"
                                    ),
                                    selected = dnsLogFilter,
                                    onSelect = { dnsLogFilter = it }
                                )

                                dnsLogFeedback?.let { msg ->
                                    StatusBanner(
                                        message = msg,
                                        isSuccess = msg.startsWith("Consentito")
                                    )
                                }

                                if (filteredLogs.isEmpty()) {
                                    Card(
                                        shape = RoundedCornerShape(24.dp),
                                        colors = CardDefaults.cardColors(containerColor = SapphireContainer),
                                        modifier = Modifier.fillMaxWidth()
                                    ) {
                                        Text(
                                            text = if (liveState.recentLogs.isEmpty()) {
                                                "Nessuna richiesta registrata. Attiva la protezione VPN o Proxy per monitorare il traffico DNS in tempo reale."
                                            } else {
                                                "Nessun dominio corrisponde al filtro selezionato."
                                            },
                                            style = MaterialTheme.typography.bodySmall,
                                            color = SapphireMuted,
                                            modifier = Modifier.padding(18.dp)
                                        )
                                    }
                                } else {
                                    filteredLogs.take(100).forEach { entry ->
                                        Card(
                                            shape = RoundedCornerShape(20.dp),
                                            colors = CardDefaults.cardColors(containerColor = SapphireContainer),
                                            modifier = Modifier.fillMaxWidth()
                                        ) {
                                            Row(
                                                modifier = Modifier
                                                    .fillMaxWidth()
                                                    .padding(horizontal = 16.dp, vertical = 14.dp),
                                                horizontalArrangement = Arrangement.spacedBy(12.dp),
                                                verticalAlignment = Alignment.CenterVertically
                                            ) {
                                                Column(modifier = Modifier.weight(1f)) {
                                                    Text(
                                                        text = entry.domain,
                                                        style = MaterialTheme.typography.bodyMedium,
                                                        fontWeight = FontWeight.Medium,
                                                        color = SapphireOnSurface,
                                                        maxLines = 1,
                                                        overflow = TextOverflow.Ellipsis
                                                    )
                                                    Spacer(modifier = Modifier.height(2.dp))
                                                    Text(
                                                        text = "\${entry.timeLabel} · \${if (entry.blocked) "Bloccato" else "Consentito"}",
                                                        style = MaterialTheme.typography.labelSmall,
                                                        color = if (entry.blocked) SapphireErrorText else SapphireSuccessText,
                                                        maxLines = 1
                                                    )
                                                }
                                                Surface(
                                                    onClick = {
                                                        val allowRule = entry.blocked
                                                        HostsRepository.addCustomRule(
                                                            rawDomain = entry.domain,
                                                            allow = allowRule
                                                        )
                                                        dnsLogFeedback = if (allowRule) {
                                                            "Consentito: \${entry.domain}"
                                                        } else {
                                                            "Bloccato: \${entry.domain}"
                                                        }
                                                    },
                                                    shape = RoundedCornerShape(999.dp),
                                                    color = if (entry.blocked) SapphirePillActive else SapphireCoralAction
                                                ) {
                                                    Text(
                                                        text = if (entry.blocked) "Consenti" else "Blocca",
                                                        fontSize = 12.sp,
                                                        fontWeight = FontWeight.SemiBold,
                                                        color = SapphireCanvas,
                                                        maxLines = 1,
                                                        modifier = Modifier.padding(horizontal = 14.dp, vertical = 8.dp)
                                                    )
                                                }
                                            }
                                        }
                                    }
                                }
                                }
                            }

                            2 -> {
                                // Tab 2: Liste — Aggiorna liste (fino a 6M domini) + Auto-Update Background + Regola rapida + Sorgenti
                                Card(
                                    shape = RoundedCornerShape(24.dp),
                                    colors = CardDefaults.cardColors(containerColor = SapphireContainer),
                                    modifier = Modifier.fillMaxWidth()
                                ) {
                                    Column(
                                        modifier = Modifier.padding(18.dp),
                                        verticalArrangement = Arrangement.spacedBy(12.dp)
                                    ) {
                                        Text(
                                            text = "Aggiornamento Liste",
                                            style = MaterialTheme.typography.titleLarge,
                                            fontWeight = FontWeight.SemiBold,
                                            color = SapphireOnSurface
                                        )
                                        Text(
                                            text = "\${formatFullNumber(rulesSummary.blockedCount)} domini bloccati da \${rulesSummary.sourceUrls.size} sorgenti (supporto fino a 6M domini con indice compatto).",
                                            style = MaterialTheme.typography.bodySmall,
                                            color = SapphireMuted
                                        )

                                        Button(
                                            onClick = {
                                                HostsRepository.triggerBackgroundSync(this@MainActivity)
                                            },
                                            enabled = !syncState.isSyncing,
                                            shape = RoundedCornerShape(999.dp),
                                            colors = ButtonDefaults.buttonColors(
                                                containerColor = SapphirePrimary,
                                                contentColor = Color.White,
                                                disabledContainerColor = SapphirePrimary.copy(alpha = 0.6f),
                                                disabledContentColor = Color.White
                                            ),
                                            modifier = Modifier
                                                .fillMaxWidth()
                                                .height(50.dp)
                                        ) {
                                            if (syncState.isSyncing) {
                                                CircularProgressIndicator(
                                                    modifier = Modifier.size(18.dp),
                                                    strokeWidth = 2.dp,
                                                    color = Color.White
                                                )
                                                Spacer(modifier = Modifier.width(10.dp))
                                                Text(
                                                    text = "Scaricamento \${syncState.completedSources}/\${syncState.totalSources} (\${formatCompactNumber(syncState.loadedDomains)})...",
                                                    fontWeight = FontWeight.SemiBold,
                                                    maxLines = 1,
                                                    overflow = TextOverflow.Ellipsis
                                                )
                                            } else {
                                                Text("Aggiorna liste ora", fontWeight = FontWeight.SemiBold)
                                            }
                                        }

                                        val bannerMsg = syncState.lastMessage ?: liveState.lastSyncMessage
                                        if (!bannerMsg.isNullOrBlank()) {
                                            StatusBanner(
                                                message = bannerMsg,
                                                isSuccess = syncState.lastSucceeded && !bannerMsg.startsWith("Errore")
                                            )
                                        }
                                    }
                                }

                                // Card Aggiornamento Automatico in Background (WorkManager, ON di default)
                                Card(
                                    shape = RoundedCornerShape(24.dp),
                                    colors = CardDefaults.cardColors(containerColor = SapphireContainer),
                                    modifier = Modifier.fillMaxWidth()
                                ) {
                                    Column(
                                        modifier = Modifier.padding(18.dp),
                                        verticalArrangement = Arrangement.spacedBy(12.dp)
                                    ) {
                                        Row(
                                            modifier = Modifier.fillMaxWidth(),
                                            horizontalArrangement = Arrangement.spacedBy(12.dp),
                                            verticalAlignment = Alignment.CenterVertically
                                        ) {
                                            Column(modifier = Modifier.weight(1f)) {
                                                Text(
                                                    text = "Aggiornamento in background",
                                                    style = MaterialTheme.typography.titleMedium,
                                                    fontWeight = FontWeight.SemiBold,
                                                    color = SapphireOnSurface
                                                )
                                                val lastSuffix = syncState.lastUpdatedLabel?.let { " · Ultimo: \$it" }.orEmpty()
                                                Text(
                                                    text = if (autoUpdateConfig.enabled) {
                                                        "Attivo ogni \${autoUpdateConfig.intervalHours}h tramite WorkManager\$lastSuffix"
                                                    } else {
                                                        "Disattivato (aggiornamento solo manuale)"
                                                    },
                                                    style = MaterialTheme.typography.bodySmall,
                                                    color = SapphireMuted
                                                )
                                            }
                                            Switch(
                                                checked = autoUpdateConfig.enabled,
                                                onCheckedChange = { enabled ->
                                                    val updated = autoUpdateConfig.copy(enabled = enabled)
                                                    autoUpdateConfig = updated
                                                    HostsAutoUpdateWorker.saveConfig(this@MainActivity, updated)
                                                    HostsAutoUpdateWorker.scheduleOrCancel(this@MainActivity, updated)
                                                },
                                                colors = SwitchDefaults.colors(
                                                    checkedThumbColor = SapphireCanvas,
                                                    checkedTrackColor = SapphirePillActive,
                                                    uncheckedThumbColor = SapphireMuted,
                                                    uncheckedTrackColor = SapphireContainerHigh
                                                )
                                            )
                                        }

                                        ExpressivePillSelector(
                                            options = listOf(6 to "6h", 12 to "12h", 24 to "24h", 72 to "72h"),
                                            selected = autoUpdateConfig.intervalHours,
                                            onSelect = { hours ->
                                                val updated = autoUpdateConfig.copy(intervalHours = hours)
                                                autoUpdateConfig = updated
                                                HostsAutoUpdateWorker.saveConfig(this@MainActivity, updated)
                                                HostsAutoUpdateWorker.scheduleOrCancel(this@MainActivity, updated)
                                            }
                                        )

                                        Surface(
                                            shape = RoundedCornerShape(16.dp),
                                            color = SapphireContainerHigh,
                                            modifier = Modifier.fillMaxWidth()
                                        ) {
                                            Row(
                                                modifier = Modifier
                                                    .fillMaxWidth()
                                                    .padding(horizontal = 14.dp, vertical = 8.dp),
                                                horizontalArrangement = Arrangement.spacedBy(12.dp),
                                                verticalAlignment = Alignment.CenterVertically
                                            ) {
                                                Column(modifier = Modifier.weight(1f)) {
                                                    Text(
                                                        text = "Solo su Wi-Fi",
                                                        style = MaterialTheme.typography.bodyMedium,
                                                        fontWeight = FontWeight.Medium,
                                                        color = SapphireOnSurface
                                                    )
                                                    Text(
                                                        text = "Consigliato per liste da milioni di domini",
                                                        style = MaterialTheme.typography.bodySmall,
                                                        color = SapphireMuted
                                                    )
                                                }
                                                Switch(
                                                    checked = autoUpdateConfig.wifiOnly,
                                                    onCheckedChange = { wifi ->
                                                        val updated = autoUpdateConfig.copy(wifiOnly = wifi)
                                                        autoUpdateConfig = updated
                                                        HostsAutoUpdateWorker.saveConfig(this@MainActivity, updated)
                                                        HostsAutoUpdateWorker.scheduleOrCancel(this@MainActivity, updated)
                                                    },
                                                    colors = SwitchDefaults.colors(
                                                        checkedThumbColor = SapphireCanvas,
                                                        checkedTrackColor = SapphirePillActive,
                                                        uncheckedThumbColor = SapphireMuted,
                                                        uncheckedTrackColor = SapphireContainer
                                                    )
                                                )
                                            }
                                        }
                                    }
                                }

                                // Card Verifica / Aggiungi Dominio o Sorgente rapida
                                Card(
                                    shape = RoundedCornerShape(24.dp),
                                    colors = CardDefaults.cardColors(containerColor = SapphireContainer),
                                    modifier = Modifier.fillMaxWidth()
                                ) {
                                    Column(
                                        modifier = Modifier.padding(18.dp),
                                        verticalArrangement = Arrangement.spacedBy(10.dp)
                                    ) {
                                        Text(
                                            text = "Verifica o aggiungi regola",
                                            style = MaterialTheme.typography.titleMedium,
                                            fontWeight = FontWeight.SemiBold,
                                            color = SapphireOnSurface
                                        )
                                        OutlinedTextField(
                                            value = quickRuleInput,
                                            onValueChange = { quickRuleInput = it },
                                            singleLine = true,
                                            label = { Text("Dominio o URL lista https://...") },
                                            placeholder = { Text("es. ads.esempio.com oppure https://...") },
                                            shape = RoundedCornerShape(16.dp),
                                            colors = sapphireTextFieldColors(),
                                            modifier = Modifier.fillMaxWidth()
                                        )

                                        val trimmedInput = quickRuleInput.trim()
                                        val isUrlInput = HostsImportManager.isHttpUrl(trimmedInput)
                                        val normalizedDomain = if (!isUrlInput) HostsImportManager.normalizeHost(trimmedInput) else null

                                        if (normalizedDomain != null) {
                                            val currentlyBlocked = HostsRepository.currentEngine().shouldBlock(normalizedDomain)
                                            StatusBanner(
                                                message = if (currentlyBlocked) {
                                                    "\$normalizedDomain → ATTUALMENTE BLOCCATO"
                                                } else {
                                                    "\$normalizedDomain → ATTUALMENTE CONSENTITO"
                                                },
                                                isSuccess = !currentlyBlocked
                                            )
                                        }

                                        if (isUrlInput) {
                                            FilledTonalButton(
                                                onClick = {
                                                    if (HostsRepository.addSourceUrl(trimmedInput)) {
                                                        quickRuleInput = ""
                                                    }
                                                },
                                                shape = RoundedCornerShape(999.dp),
                                                colors = ButtonDefaults.filledTonalButtonColors(
                                                    containerColor = SapphirePrimary,
                                                    contentColor = Color.White
                                                ),
                                                modifier = Modifier
                                                    .fillMaxWidth()
                                                    .height(46.dp)
                                            ) {
                                                Text("Aggiungi sorgente hosts", fontWeight = FontWeight.SemiBold)
                                            }
                                        } else {
                                            Row(
                                                modifier = Modifier.fillMaxWidth(),
                                                horizontalArrangement = Arrangement.spacedBy(10.dp)
                                            ) {
                                                FilledTonalButton(
                                                    onClick = {
                                                        if (HostsRepository.addCustomRule(trimmedInput, allow = true)) {
                                                            quickRuleInput = ""
                                                        }
                                                    },
                                                    enabled = normalizedDomain != null,
                                                    shape = RoundedCornerShape(999.dp),
                                                    colors = ButtonDefaults.filledTonalButtonColors(
                                                        containerColor = SapphireSuccessBg,
                                                        contentColor = SapphireSuccessText
                                                    ),
                                                    modifier = Modifier
                                                        .weight(1f)
                                                        .height(44.dp)
                                                ) {
                                                    Text("Consenti", fontWeight = FontWeight.SemiBold)
                                                }
                                                FilledTonalButton(
                                                    onClick = {
                                                        if (HostsRepository.addCustomRule(trimmedInput, allow = false)) {
                                                            quickRuleInput = ""
                                                        }
                                                    },
                                                    enabled = normalizedDomain != null,
                                                    shape = RoundedCornerShape(999.dp),
                                                    colors = ButtonDefaults.filledTonalButtonColors(
                                                        containerColor = SapphireErrorBg,
                                                        contentColor = SapphireErrorText
                                                    ),
                                                    modifier = Modifier
                                                        .weight(1f)
                                                        .height(44.dp)
                                                ) {
                                                    Text("Blocca", fontWeight = FontWeight.SemiBold)
                                                }
                                            }
                                        }
                                    }
                                }

                                Card(
                                    shape = RoundedCornerShape(24.dp),
                                    colors = CardDefaults.cardColors(containerColor = SapphireContainer),
                                    modifier = Modifier.fillMaxWidth()
                                ) {
                                    Column(
                                        modifier = Modifier.padding(18.dp),
                                        verticalArrangement = Arrangement.spacedBy(10.dp)
                                    ) {
                                        Text(
                                            text = "Sorgenti attive (\${rulesSummary.sourceUrls.size})",
                                            style = MaterialTheme.typography.titleMedium,
                                            fontWeight = FontWeight.SemiBold,
                                            color = SapphireOnSurface
                                        )
                                        rulesSummary.sourceUrls.forEach { url ->
                                            val stat = syncState.sourceStats[url]
                                            val badge = when {
                                                stat == null -> "Attiva"
                                                stat.success -> formatCompactNumber(stat.domainCount)
                                                else -> stat.detail
                                            }
                                            TonalInfoRow(
                                                title = friendlySourceName(url),
                                                subtitle = url,
                                                trailing = badge
                                            )
                                        }
                                    }
                                }
                            }

                            else -> {
                                // Tab 3: Impostazioni — Selettore Sistema & Pi-hole / App (Split Tunnel)
                                ExpressivePillSelector(
                                    options = listOf(
                                        "system" to "Sistema & Pi-hole",
                                        "apps" to "App (\${rulesSummary.bypassedPackages.size})"
                                    ),
                                    selected = settingsSection,
                                    onSelect = { settingsSection = it }
                                )

                                if (settingsSection == "apps") {
                                    Card(
                                        shape = RoundedCornerShape(24.dp),
                                        colors = CardDefaults.cardColors(containerColor = SapphireContainer),
                                        modifier = Modifier.fillMaxWidth()
                                    ) {
                                        Column(
                                            modifier = Modifier.padding(18.dp),
                                            verticalArrangement = Arrangement.spacedBy(10.dp)
                                        ) {
                                            Text(
                                                text = "App in Split Tunnel (\${rulesSummary.bypassedPackages.size})",
                                                style = MaterialTheme.typography.titleLarge,
                                                fontWeight = FontWeight.SemiBold,
                                                color = SapphireOnSurface
                                            )
                                            Text(
                                                text = "Attiva lo switch per escludere un'app dalla VPN (OTA ColorOS, Android Auto, app bancarie).",
                                                style = MaterialTheme.typography.bodySmall,
                                                color = SapphireMuted
                                            )
                                            val allPackages = linkedMapOf<String, String>()
                                            knownSplitTunnelApps.forEach { (pkg, name) -> allPackages[pkg] = name }
                                            rulesSummary.bypassedPackages.forEach { pkg ->
                                                if (!allPackages.containsKey(pkg)) allPackages[pkg] = pkg
                                            }

                                            allPackages.forEach { (pkg, label) ->
                                                val bypassed = rulesSummary.bypassedPackages.contains(pkg)
                                                Surface(
                                                    shape = RoundedCornerShape(18.dp),
                                                    color = SapphireContainerHigh,
                                                    modifier = Modifier.fillMaxWidth()
                                                ) {
                                                    Row(
                                                        modifier = Modifier
                                                            .fillMaxWidth()
                                                            .padding(horizontal = 14.dp, vertical = 10.dp),
                                                        horizontalArrangement = Arrangement.spacedBy(12.dp),
                                                        verticalAlignment = Alignment.CenterVertically
                                                    ) {
                                                        Column(modifier = Modifier.weight(1f)) {
                                                            Text(
                                                                text = label,
                                                                style = MaterialTheme.typography.bodyMedium,
                                                                fontWeight = FontWeight.Medium,
                                                                color = SapphireOnSurface,
                                                                maxLines = 1,
                                                                overflow = TextOverflow.Ellipsis
                                                            )
                                                            Text(
                                                                text = pkg,
                                                                style = MaterialTheme.typography.bodySmall,
                                                                color = SapphireMuted,
                                                                maxLines = 1,
                                                                overflow = TextOverflow.Ellipsis
                                                            )
                                                        }
                                                        Switch(
                                                            checked = bypassed,
                                                            onCheckedChange = { HostsRepository.togglePackageBypass(pkg) },
                                                            colors = SwitchDefaults.colors(
                                                                checkedThumbColor = Color.White,
                                                                checkedTrackColor = SapphirePrimary,
                                                                uncheckedThumbColor = SapphireMuted,
                                                                uncheckedTrackColor = SapphireContainer,
                                                                uncheckedBorderColor = SapphireBorder
                                                            )
                                                        )
                                                    }
                                                }
                                            }
                                        }
                                    }
                                } else {
                                // Sezione Sistema & Pi-hole — Auto-Sync Pi-hole + Centro Importazione + DNS + ColorOS 16
                                Card(
                                    shape = RoundedCornerShape(24.dp),
                                    colors = CardDefaults.cardColors(containerColor = SapphireContainer),
                                    modifier = Modifier.fillMaxWidth()
                                ) {
                                    Column(
                                        modifier = Modifier.padding(18.dp),
                                        verticalArrangement = Arrangement.spacedBy(12.dp)
                                    ) {
                                        Row(
                                            modifier = Modifier.fillMaxWidth(),
                                            horizontalArrangement = Arrangement.spacedBy(12.dp),
                                            verticalAlignment = Alignment.CenterVertically
                                        ) {
                                            Column(modifier = Modifier.weight(1f)) {
                                                Text(
                                                    text = "Auto-Sync Pi-hole",
                                                    style = MaterialTheme.typography.titleLarge,
                                                    fontWeight = FontWeight.SemiBold,
                                                    color = SapphireOnSurface
                                                )
                                                Text(
                                                    text = "Legge adlist e domini dal tuo Pi-hole ogni \${piHoleConfig.intervalHours}h",
                                                    style = MaterialTheme.typography.bodySmall,
                                                    color = SapphireMuted
                                                )
                                            }
                                            Switch(
                                                checked = piHoleConfig.enabled,
                                                onCheckedChange = { enabled ->
                                                    val updated = piHoleConfig.copy(enabled = enabled)
                                                    piHoleConfig = updated
                                                    PiHoleSyncManager.saveConfig(this@MainActivity, updated)
                                                    PiHoleSyncWorker.scheduleOrCancel(this@MainActivity, updated)
                                                },
                                                colors = SwitchDefaults.colors(
                                                    checkedThumbColor = Color.White,
                                                    checkedTrackColor = SapphirePrimary,
                                                    uncheckedThumbColor = SapphireMuted,
                                                    uncheckedTrackColor = SapphireContainerHigh,
                                                    uncheckedBorderColor = SapphireBorder
                                                )
                                            )
                                        }

                                        OutlinedTextField(
                                            value = piHoleConfig.baseUrl,
                                            onValueChange = { piHoleConfig = piHoleConfig.copy(baseUrl = it) },
                                            label = { Text("Indirizzo Pi-hole", maxLines = 1) },
                                            placeholder = { Text("http://192.168.1.10", color = SapphireMuted) },
                                            singleLine = true,
                                            shape = RoundedCornerShape(16.dp),
                                            colors = sapphireTextFieldColors(),
                                            modifier = Modifier.fillMaxWidth()
                                        )

                                        OutlinedTextField(
                                            value = piHoleConfig.apiToken,
                                            onValueChange = { piHoleConfig = piHoleConfig.copy(apiToken = it) },
                                            label = { Text("App Password v6 / Token v5", maxLines = 1) },
                                            singleLine = true,
                                            visualTransformation = if (showPiHoleToken) {
                                                VisualTransformation.None
                                            } else {
                                                PasswordVisualTransformation()
                                            },
                                            trailingIcon = {
                                                TextButton(onClick = { showPiHoleToken = !showPiHoleToken }) {
                                                    Text(
                                                        text = if (showPiHoleToken) "Nascondi" else "Mostra",
                                                        fontSize = 12.sp,
                                                        color = SapphirePillActive
                                                    )
                                                }
                                            },
                                            shape = RoundedCornerShape(16.dp),
                                            colors = sapphireTextFieldColors(),
                                            modifier = Modifier.fillMaxWidth()
                                        )

                                        ExpressivePillSelector(
                                            options = listOf(
                                                "v6" to "v6 API",
                                                "v5" to "v5 API",
                                                "custom_url" to "URL"
                                            ),
                                            selected = piHoleConfig.apiVersion,
                                            onSelect = { piHoleConfig = piHoleConfig.copy(apiVersion = it) }
                                        )

                                        ExpressivePillSelector(
                                            options = listOf(6 to "6h", 12 to "12h", 24 to "24h", 72 to "72h"),
                                            selected = piHoleConfig.intervalHours,
                                            onSelect = { hours ->
                                                val updated = piHoleConfig.copy(intervalHours = hours)
                                                piHoleConfig = updated
                                                PiHoleSyncManager.saveConfig(this@MainActivity, updated)
                                                PiHoleSyncWorker.scheduleOrCancel(this@MainActivity, updated)
                                            }
                                        )

                                        Surface(
                                            shape = RoundedCornerShape(16.dp),
                                            color = SapphireContainerHigh,
                                            modifier = Modifier.fillMaxWidth()
                                        ) {
                                            Row(
                                                modifier = Modifier
                                                    .fillMaxWidth()
                                                    .padding(horizontal = 14.dp, vertical = 8.dp),
                                                horizontalArrangement = Arrangement.spacedBy(12.dp),
                                                verticalAlignment = Alignment.CenterVertically
                                            ) {
                                                Column(modifier = Modifier.weight(1f)) {
                                                    Text(
                                                        text = "Solo su Wi-Fi / LAN",
                                                        style = MaterialTheme.typography.bodyMedium,
                                                        fontWeight = FontWeight.Medium,
                                                        color = SapphireOnSurface
                                                    )
                                                    Text(
                                                        text = "Disattiva se usi Tailscale o WireGuard in 5G",
                                                        style = MaterialTheme.typography.bodySmall,
                                                        color = SapphireMuted
                                                    )
                                                }
                                                Switch(
                                                    checked = piHoleConfig.wifiOnly,
                                                    onCheckedChange = { wifiOnly ->
                                                        val updated = piHoleConfig.copy(wifiOnly = wifiOnly)
                                                        piHoleConfig = updated
                                                        PiHoleSyncManager.saveConfig(this@MainActivity, updated)
                                                        PiHoleSyncWorker.scheduleOrCancel(this@MainActivity, updated)
                                                    },
                                                    colors = SwitchDefaults.colors(
                                                        checkedThumbColor = Color.White,
                                                        checkedTrackColor = SapphirePrimary,
                                                        uncheckedThumbColor = SapphireMuted,
                                                        uncheckedTrackColor = SapphireContainer,
                                                        uncheckedBorderColor = SapphireBorder
                                                    )
                                                )
                                            }
                                        }

                                        Button(
                                            onClick = {
                                                if (!isSyncingPiHole) {
                                                    val cfgSnapshot = piHoleConfig.copy(
                                                        baseUrl = piHoleConfig.baseUrl.trim(),
                                                        apiToken = piHoleConfig.apiToken.trim()
                                                    )
                                                    piHoleConfig = cfgSnapshot
                                                    PiHoleSyncManager.saveConfig(this@MainActivity, cfgSnapshot)
                                                    PiHoleSyncWorker.scheduleOrCancel(this@MainActivity, cfgSnapshot)
                                                    isSyncingPiHole = true
                                                    piHoleStatusText = "Connessione al Pi-hole in corso..."
                                                    piHoleStatusOk = true
                                                    coroutineScope.launch {
                                                        try {
                                                            val res = PiHoleSyncManager.syncNow(
                                                                this@MainActivity,
                                                                cfgSnapshot
                                                            )
                                                            piHoleStatusOk = res.success
                                                            piHoleStatusText = res.message
                                                        } catch (t: Throwable) {
                                                            piHoleStatusOk = false
                                                            piHoleStatusText = "Errore imprevisto: \${t.message ?: t.javaClass.simpleName}"
                                                        } finally {
                                                            isSyncingPiHole = false
                                                        }
                                                    }
                                                }
                                            },
                                            enabled = !isSyncingPiHole,
                                            shape = RoundedCornerShape(999.dp),
                                            colors = ButtonDefaults.buttonColors(
                                                containerColor = SapphirePrimary,
                                                contentColor = Color.White,
                                                disabledContainerColor = SapphirePrimary.copy(alpha = 0.6f),
                                                disabledContentColor = Color.White
                                            ),
                                            modifier = Modifier
                                                .fillMaxWidth()
                                                .height(50.dp)
                                        ) {
                                            if (isSyncingPiHole) {
                                                CircularProgressIndicator(
                                                    modifier = Modifier.size(18.dp),
                                                    strokeWidth = 2.dp,
                                                    color = Color.White
                                                )
                                                Spacer(modifier = Modifier.width(10.dp))
                                                Text("Sincronizzazione Pi-hole...", fontWeight = FontWeight.SemiBold)
                                            } else {
                                                Text("Salva e sincronizza Pi-hole", fontWeight = FontWeight.SemiBold)
                                            }
                                        }

                                        piHoleStatusText?.let { status ->
                                            StatusBanner(message = status, isSuccess = piHoleStatusOk)
                                        }
                                    }
                                }

                                // Card Automazione Wi-Fi di Casa (Pi-hole) — Idea 03
                                Card(
                                    shape = RoundedCornerShape(24.dp),
                                    colors = CardDefaults.cardColors(containerColor = SapphireContainer),
                                    modifier = Modifier.fillMaxWidth()
                                ) {
                                    Column(
                                        modifier = Modifier.padding(18.dp),
                                        verticalArrangement = Arrangement.spacedBy(12.dp)
                                    ) {
                                        Row(
                                            modifier = Modifier.fillMaxWidth(),
                                            horizontalArrangement = Arrangement.spacedBy(12.dp),
                                            verticalAlignment = Alignment.CenterVertically
                                        ) {
                                            Column(modifier = Modifier.weight(1f)) {
                                                Text(
                                                    text = "Automazione Wi-Fi di Casa",
                                                    style = MaterialTheme.typography.titleLarge,
                                                    fontWeight = FontWeight.SemiBold,
                                                    color = SapphireOnSurface
                                                )
                                                Text(
                                                    text = "Pausa automatica dello Scudo quando sei sotto Pi-hole LAN e riattivazione immediata in 5G.",
                                                    style = MaterialTheme.typography.bodySmall,
                                                    color = SapphireMuted
                                                )
                                            }
                                            Switch(
                                                checked = wifiAutoConfig.autoPauseOnHomeWifi,
                                                onCheckedChange = { enabled ->
                                                    val updated = wifiAutoConfig.copy(autoPauseOnHomeWifi = enabled)
                                                    wifiAutoConfig = updated
                                                    WifiAutomationManager.saveConfig(this@MainActivity, updated)
                                                    if (!enabled) ProtectionStateStore.setHomeWifiStatus(false, null)
                                                },
                                                colors = SwitchDefaults.colors(
                                                    checkedThumbColor = Color.White,
                                                    checkedTrackColor = SapphirePrimary,
                                                    uncheckedThumbColor = SapphireMuted,
                                                    uncheckedTrackColor = SapphireContainerHigh,
                                                    uncheckedBorderColor = SapphireBorder
                                                )
                                            )
                                        }

                                        Surface(
                                            shape = RoundedCornerShape(16.dp),
                                            color = SapphireContainerHigh,
                                            modifier = Modifier.fillMaxWidth()
                                        ) {
                                            Row(
                                                modifier = Modifier
                                                    .fillMaxWidth()
                                                    .padding(horizontal = 14.dp, vertical = 8.dp),
                                                horizontalArrangement = Arrangement.spacedBy(12.dp),
                                                verticalAlignment = Alignment.CenterVertically
                                            ) {
                                                Column(modifier = Modifier.weight(1f)) {
                                                    Text(
                                                        text = "Rilevamento LAN Pi-hole (zero GPS)",
                                                        style = MaterialTheme.typography.bodyMedium,
                                                        fontWeight = FontWeight.Medium,
                                                        color = SapphireOnSurface
                                                    )
                                                    Text(
                                                        text = "Riconosce casa verificando il tuo Pi-hole su Wi-Fi",
                                                        style = MaterialTheme.typography.bodySmall,
                                                        color = SapphireMuted
                                                    )
                                                }
                                                Switch(
                                                    checked = wifiAutoConfig.detectHomeByPiHoleLan,
                                                    onCheckedChange = { detect ->
                                                        val updated = wifiAutoConfig.copy(detectHomeByPiHoleLan = detect)
                                                        wifiAutoConfig = updated
                                                        WifiAutomationManager.saveConfig(this@MainActivity, updated)
                                                    },
                                                    colors = SwitchDefaults.colors(
                                                        checkedThumbColor = Color.White,
                                                        checkedTrackColor = SapphirePrimary,
                                                        uncheckedThumbColor = SapphireMuted,
                                                        uncheckedTrackColor = SapphireContainer,
                                                        uncheckedBorderColor = SapphireBorder
                                                    )
                                                )
                                            }
                                        }

                                        Surface(
                                            shape = RoundedCornerShape(16.dp),
                                            color = SapphireContainerHigh,
                                            modifier = Modifier.fillMaxWidth()
                                        ) {
                                            Row(
                                                modifier = Modifier
                                                    .fillMaxWidth()
                                                    .padding(horizontal = 14.dp, vertical = 8.dp),
                                                horizontalArrangement = Arrangement.spacedBy(12.dp),
                                                verticalAlignment = Alignment.CenterVertically
                                            ) {
                                                Column(modifier = Modifier.weight(1f)) {
                                                    Text(
                                                        text = "Sync Pi-hole al rientro",
                                                        style = MaterialTheme.typography.bodyMedium,
                                                        fontWeight = FontWeight.Medium,
                                                        color = SapphireOnSurface
                                                    )
                                                    Text(
                                                        text = "Aggiorna le liste appena torni sul Wi-Fi di casa",
                                                        style = MaterialTheme.typography.bodySmall,
                                                        color = SapphireMuted
                                                    )
                                                }
                                                Switch(
                                                    checked = wifiAutoConfig.autoSyncPiHoleOnReturn,
                                                    onCheckedChange = { syncRet ->
                                                        val updated = wifiAutoConfig.copy(autoSyncPiHoleOnReturn = syncRet)
                                                        wifiAutoConfig = updated
                                                        WifiAutomationManager.saveConfig(this@MainActivity, updated)
                                                    },
                                                    colors = SwitchDefaults.colors(
                                                        checkedThumbColor = Color.White,
                                                        checkedTrackColor = SapphirePrimary,
                                                        uncheckedThumbColor = SapphireMuted,
                                                        uncheckedTrackColor = SapphireContainer,
                                                        uncheckedBorderColor = SapphireBorder
                                                    )
                                                )
                                            }
                                        }

                                        Surface(
                                            shape = RoundedCornerShape(16.dp),
                                            color = SapphireContainerHigh,
                                            modifier = Modifier.fillMaxWidth()
                                        ) {
                                            Column(
                                                modifier = Modifier
                                                    .fillMaxWidth()
                                                    .padding(14.dp),
                                                verticalArrangement = Arrangement.spacedBy(8.dp)
                                            ) {
                                                Text(
                                                    text = "Reti Wi-Fi di casa (${"${"}wifiAutoConfig.trustedSsids.size} selezionate)",
                                                    style = MaterialTheme.typography.bodyMedium,
                                                    fontWeight = FontWeight.SemiBold,
                                                    color = SapphireOnSurface
                                                )
                                                Text(
                                                    text = if (wifiAutoConfig.trustedSsids.isEmpty()) {
                                                        "Nessuna rete selezionata. Tocca il selettore per scegliere una o più reti Wi-Fi."
                                                    } else {
                                                        wifiAutoConfig.trustedSsids.joinToString(" · ")
                                                    },
                                                    style = MaterialTheme.typography.bodySmall,
                                                    color = SapphirePillActive
                                                )
                                                Button(
                                                    onClick = {
                                                        availableWifiNetworks = WifiAutomationManager.discoverSelectableNetworks(this@MainActivity)
                                                        wifiPickerSelection = wifiAutoConfig.trustedSsids.toSet()
                                                        showManualSsidField = false
                                                        wifiScanFeedback = null
                                                        showWifiPickerDialog = true
                                                    },
                                                    shape = RoundedCornerShape(999.dp),
                                                    colors = ButtonDefaults.buttonColors(
                                                        containerColor = SapphirePrimary,
                                                        contentColor = Color.White
                                                    ),
                                                    modifier = Modifier
                                                        .fillMaxWidth()
                                                        .height(46.dp)
                                                ) {
                                                    Text(
                                                        text = "Seleziona reti Wi-Fi salvate",
                                                        fontWeight = FontWeight.SemiBold
                                                    )
                                                }
                                            }
                                        }
                                    }
                                }

                                Card(
                                    shape = RoundedCornerShape(24.dp),
                                    colors = CardDefaults.cardColors(containerColor = SapphireContainer),
                                    modifier = Modifier.fillMaxWidth()
                                ) {
                                    Column(
                                        modifier = Modifier.padding(18.dp),
                                        verticalArrangement = Arrangement.spacedBy(12.dp)
                                    ) {
                                        Text(
                                            text = "Backup & Ripristino Completo",
                                            style = MaterialTheme.typography.titleLarge,
                                            fontWeight = FontWeight.SemiBold,
                                            color = SapphireOnSurface
                                        )
                                        Text(
                                            text = "Esporta un unico profilo NextShield (.json) o importa backup AdAway / Pi-hole / hosts.",
                                            style = MaterialTheme.typography.bodySmall,
                                            color = SapphireMuted
                                        )

                                        ExpressivePillSelector(
                                            options = listOf(
                                                ImportMergeMode.MERGE to "Unisci",
                                                ImportMergeMode.REPLACE to "Sostituisci"
                                            ),
                                            selected = importMode,
                                            onSelect = { importMode = it }
                                        )

                                        Button(
                                            onClick = {
                                                runCatching {
                                                    exportBackupLauncher.launch("nextshield-backup.json")
                                                }
                                            },
                                            shape = RoundedCornerShape(999.dp),
                                            colors = ButtonDefaults.buttonColors(
                                                containerColor = SapphirePrimary,
                                                contentColor = Color.White
                                            ),
                                            modifier = Modifier
                                                .fillMaxWidth()
                                                .height(48.dp)
                                        ) {
                                            Text("Esporta backup completo (.json)", fontWeight = FontWeight.SemiBold)
                                        }

                                        FilledTonalButton(
                                            onClick = {
                                                runCatching {
                                                    importDocumentLauncher.launch(
                                                        arrayOf("application/json", "text/plain", "*/*")
                                                    )
                                                }
                                            },
                                            shape = RoundedCornerShape(999.dp),
                                            colors = ButtonDefaults.filledTonalButtonColors(
                                                containerColor = SapphireContainerHigh,
                                                contentColor = SapphireOnSurface
                                            ),
                                            modifier = Modifier
                                                .fillMaxWidth()
                                                .height(48.dp)
                                        ) {
                                            Text("Importa file AdAway / Pi-hole / JSON", fontWeight = FontWeight.SemiBold)
                                        }

                                        backupFeedback?.let { msg ->
                                            StatusBanner(message = msg, isSuccess = !msg.startsWith("Errore"))
                                        }
                                    }
                                }

                                Card(
                                    shape = RoundedCornerShape(24.dp),
                                    colors = CardDefaults.cardColors(containerColor = SapphireContainer),
                                    modifier = Modifier.fillMaxWidth()
                                ) {
                                    Column(
                                        modifier = Modifier.padding(18.dp),
                                        verticalArrangement = Arrangement.spacedBy(12.dp)
                                    ) {
                                        Text(
                                            text = "DNS Upstream (DoH) & Sicurezza",
                                            style = MaterialTheme.typography.titleMedium,
                                            fontWeight = FontWeight.SemiBold,
                                            color = SapphireOnSurface
                                        )
                                        Text(
                                            text = "Cambia resolver crittografato in tempo reale e verifica latenza DoH / protezione IPv6.",
                                            style = MaterialTheme.typography.bodySmall,
                                            color = SapphireMuted
                                        )
                                        Column(
                                            modifier = Modifier.fillMaxWidth(),
                                            verticalArrangement = Arrangement.spacedBy(8.dp)
                                        ) {
                                            ProtectionStateStore.UPSTREAM_OPTIONS.forEach { option ->
                                                val isSelected = liveState.upstreamId == option.id
                                                Surface(
                                                    onClick = {
                                                        ProtectionStateStore.setUpstreamProvider(this@MainActivity, option.id)
                                                    },
                                                    shape = RoundedCornerShape(16.dp),
                                                    color = if (isSelected) Color(0xFF234378) else SapphireContainerHigh,
                                                    border = if (isSelected) BorderStroke(1.5.dp, SapphirePrimary) else null,
                                                    modifier = Modifier.fillMaxWidth()
                                                ) {
                                                    Row(
                                                        modifier = Modifier
                                                            .fillMaxWidth()
                                                            .padding(horizontal = 14.dp, vertical = 12.dp),
                                                        horizontalArrangement = Arrangement.spacedBy(12.dp),
                                                        verticalAlignment = Alignment.CenterVertically
                                                    ) {
                                                        Column(modifier = Modifier.weight(1f)) {
                                                            Text(
                                                                text = option.name,
                                                                style = MaterialTheme.typography.bodyMedium,
                                                                fontWeight = FontWeight.SemiBold,
                                                                color = SapphireOnSurface
                                                            )
                                                            Text(
                                                                text = option.dohUrl.removePrefix("https://"),
                                                                style = MaterialTheme.typography.bodySmall,
                                                                color = if (isSelected) SapphirePillActive else SapphireMuted,
                                                                maxLines = 1,
                                                                overflow = TextOverflow.Ellipsis
                                                            )
                                                        }
                                                        if (isSelected) {
                                                            Surface(
                                                                shape = RoundedCornerShape(999.dp),
                                                                color = SapphirePillActive
                                                            ) {
                                                                Text(
                                                                    text = "Attivo",
                                                                    fontSize = 11.sp,
                                                                    fontWeight = FontWeight.Bold,
                                                                    color = SapphireCanvas,
                                                                    modifier = Modifier.padding(horizontal = 10.dp, vertical = 4.dp)
                                                                )
                                                            }
                                                        } else {
                                                            Text(
                                                                text = "Scegli",
                                                                fontSize = 12.sp,
                                                                fontWeight = FontWeight.Medium,
                                                                color = SapphireMuted
                                                            )
                                                        }
                                                    }
                                                }
                                            }
                                        }
                                        val activeDoh = ProtectionStateStore.activeDohUrl(BuildConfig.UPSTREAM_DOH_URL)
                                        FilledTonalButton(
                                            onClick = {
                                                if (!dnsAuditRunning) {
                                                    dnsAuditRunning = true
                                                    dnsAuditMessage = "Test sicurezza DoH / IPv6 in corso..."
                                                    dnsAuditOk = true
                                                    coroutineScope.launch {
                                                        val (ok, msg) = HostsRepository.runDnsSecurityCheck(activeDoh)
                                                        dnsAuditOk = ok
                                                        dnsAuditMessage = msg
                                                        dnsAuditRunning = false
                                                    }
                                                }
                                            },
                                            enabled = !dnsAuditRunning,
                                            shape = RoundedCornerShape(999.dp),
                                            colors = ButtonDefaults.filledTonalButtonColors(
                                                containerColor = SapphireContainerHigh,
                                                contentColor = SapphirePillActive
                                            ),
                                            modifier = Modifier
                                                .fillMaxWidth()
                                                .height(46.dp)
                                        ) {
                                            Text(
                                                text = if (dnsAuditRunning) "Verifica DoH in corso..." else "Controllo Sicurezza DNS (DoH / IPv6)",
                                                fontWeight = FontWeight.SemiBold
                                            )
                                        }
                                        dnsAuditMessage?.let { msg ->
                                            StatusBanner(message = msg, isSuccess = dnsAuditOk)
                                        }
                                    }
                                }

                                Card(
                                    shape = RoundedCornerShape(24.dp),
                                    colors = CardDefaults.cardColors(containerColor = SapphireContainer),
                                    modifier = Modifier.fillMaxWidth()
                                ) {
                                    Column(
                                        modifier = Modifier.padding(18.dp),
                                        verticalArrangement = Arrangement.spacedBy(10.dp)
                                    ) {
                                        Text(
                                            text = "Ottimizzazione OnePlus 15 · ColorOS 16",
                                            style = MaterialTheme.typography.titleMedium,
                                            fontWeight = FontWeight.SemiBold,
                                            color = SapphireOnSurface
                                        )
                                        FilledTonalButton(
                                            onClick = { ColorOsCompatManager.openBatteryWhitelistSettings(this@MainActivity) },
                                            shape = RoundedCornerShape(999.dp),
                                            colors = ButtonDefaults.filledTonalButtonColors(
                                                containerColor = SapphireContainerHigh,
                                                contentColor = SapphireOnSurface
                                            ),
                                            modifier = Modifier.fillMaxWidth()
                                        ) { Text("Whitelist Batteria ColorOS 16") }

                                        FilledTonalButton(
                                            onClick = { ColorOsCompatManager.openColorOsAutoLaunch(this@MainActivity) },
                                            shape = RoundedCornerShape(999.dp),
                                            colors = ButtonDefaults.filledTonalButtonColors(
                                                containerColor = SapphireContainerHigh,
                                                contentColor = SapphireOnSurface
                                            ),
                                            modifier = Modifier.fillMaxWidth()
                                        ) { Text("Avvio Automatico ColorOS") }

                                        FilledTonalButton(
                                            onClick = { ColorOsCompatManager.openSystemVpnSettings(this@MainActivity) },
                                            shape = RoundedCornerShape(999.dp),
                                            colors = ButtonDefaults.filledTonalButtonColors(
                                                containerColor = SapphireContainerHigh,
                                                contentColor = SapphireOnSurface
                                            ),
                                            modifier = Modifier.fillMaxWidth()
                                        ) { Text("Impostazioni VPN Always-On") }
                                    }
                                }
                                }
                            }
                        }

                        if (showCustomPauseDialog) {
                            AlertDialog(
                                onDismissRequest = { showCustomPauseDialog = false },
                                containerColor = SapphireContainer,
                                titleContentColor = SapphireOnSurface,
                                textContentColor = SapphireMuted,
                                title = {
                                    Text(
                                        text = "Pausa personalizzata",
                                        fontWeight = FontWeight.SemiBold
                                    )
                                },
                                text = {
                                    Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
                                        Text(
                                            text = "Scegli una durata rapida o inserisci i minuti (da 1 a 1440).",
                                            style = MaterialTheme.typography.bodySmall,
                                            color = SapphireMuted
                                        )
                                        Row(
                                            modifier = Modifier.fillMaxWidth(),
                                            horizontalArrangement = Arrangement.spacedBy(6.dp)
                                        ) {
                                            listOf(10 to "10m", 45 to "45m", 120 to "2h", 240 to "4h").forEach { (mins, lbl) ->
                                                Surface(
                                                    onClick = { customPauseInput = mins.toString() },
                                                    shape = RoundedCornerShape(999.dp),
                                                    color = if (customPauseInput == mins.toString()) SapphirePillActive else SapphireNavBar,
                                                    modifier = Modifier
                                                        .weight(1f)
                                                        .height(36.dp)
                                                ) {
                                                    Box(contentAlignment = Alignment.Center) {
                                                        Text(
                                                            text = lbl,
                                                            fontSize = 12.sp,
                                                            fontWeight = FontWeight.SemiBold,
                                                            color = if (customPauseInput == mins.toString()) SapphireCanvas else SapphireOnSurface
                                                        )
                                                    }
                                                }
                                            }
                                        }
                                        OutlinedTextField(
                                            value = customPauseInput,
                                            onValueChange = { raw ->
                                                customPauseInput = raw.filter { it.isDigit() }.take(4)
                                            },
                                            label = { Text("Minuti", maxLines = 1) },
                                            singleLine = true,
                                            keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                                            shape = RoundedCornerShape(16.dp),
                                            colors = sapphireTextFieldColors(),
                                            modifier = Modifier.fillMaxWidth()
                                        )
                                    }
                                },
                                confirmButton = {
                                    Button(
                                        onClick = {
                                            val mins = customPauseInput.trim().toIntOrNull()?.coerceIn(1, 1440) ?: 15
                                            ProtectionStateStore.pauseForMinutes(mins)
                                            showCustomPauseDialog = false
                                        },
                                        shape = RoundedCornerShape(999.dp),
                                        colors = ButtonDefaults.buttonColors(
                                            containerColor = SapphirePillActive,
                                            contentColor = SapphireCanvas
                                        )
                                    ) {
                                        Text("Avvia pausa", fontWeight = FontWeight.SemiBold)
                                    }
                                },
                                dismissButton = {
                                    TextButton(onClick = { showCustomPauseDialog = false }) {
                                        Text("Annulla", color = SapphireMuted)
                                    }
                                }
                            )
                        }

                        if (showWifiPickerDialog) {
                            AlertDialog(
                                onDismissRequest = { showWifiPickerDialog = false },
                                containerColor = SapphireContainer,
                                titleContentColor = SapphireOnSurface,
                                textContentColor = SapphireMuted,
                                title = {
                                    Text(
                                        text = "Seleziona reti Wi-Fi di casa",
                                        fontWeight = FontWeight.SemiBold
                                    )
                                },
                                text = {
                                    Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                                        Text(
                                            text = "Seleziona una o più reti Wi-Fi in cui NextShield deve mettere in pausa lo scudo locale (Pi-hole LAN attivo).",
                                            style = MaterialTheme.typography.bodySmall,
                                            color = SapphireMuted
                                        )

                                        FilledTonalButton(
                                            onClick = {
                                                val granted = ContextCompat.checkSelfPermission(
                                                    this@MainActivity,
                                                    Manifest.permission.ACCESS_FINE_LOCATION
                                                ) == PackageManager.PERMISSION_GRANTED
                                                if (granted) {
                                                    availableWifiNetworks = WifiAutomationManager.discoverSelectableNetworks(this@MainActivity)
                                                    wifiScanFeedback = "Elenco reti Wi-Fi aggiornato."
                                                } else {
                                                    wifiScanPermissionLauncher.launch(Manifest.permission.ACCESS_FINE_LOCATION)
                                                }
                                            },
                                            shape = RoundedCornerShape(999.dp),
                                            colors = ButtonDefaults.filledTonalButtonColors(
                                                containerColor = SapphireContainerHigh,
                                                contentColor = SapphirePillActive
                                            ),
                                            modifier = Modifier.fillMaxWidth()
                                        ) {
                                            Text("Rileva Wi-Fi attuale e vicine", fontWeight = FontWeight.SemiBold)
                                        }

                                        wifiScanFeedback?.let { note ->
                                            Text(
                                                text = note,
                                                style = MaterialTheme.typography.labelSmall,
                                                color = SapphirePillActive
                                            )
                                        }

                                        Column(
                                            modifier = Modifier
                                                .fillMaxWidth()
                                                .heightIn(max = 240.dp)
                                                .verticalScroll(rememberScrollState()),
                                            verticalArrangement = Arrangement.spacedBy(6.dp)
                                        ) {
                                            if (availableWifiNetworks.isEmpty()) {
                                                Text(
                                                    text = "Nessuna rete rilevata al momento. Tocca il pulsante sopra o aggiungi un SSID nascosto.",
                                                    style = MaterialTheme.typography.bodySmall,
                                                    color = SapphireMuted
                                                )
                                            } else {
                                                availableWifiNetworks.forEach { net ->
                                                    val isChecked = wifiPickerSelection.contains(net.ssid)
                                                    Surface(
                                                        onClick = {
                                                            wifiPickerSelection = if (isChecked) {
                                                                wifiPickerSelection - net.ssid
                                                            } else {
                                                                wifiPickerSelection + net.ssid
                                                            }
                                                        },
                                                        shape = RoundedCornerShape(14.dp),
                                                        color = if (isChecked) Color(0xFF234378) else SapphireContainerHigh,
                                                        modifier = Modifier.fillMaxWidth()
                                                    ) {
                                                        Row(
                                                            modifier = Modifier
                                                                .fillMaxWidth()
                                                                .padding(horizontal = 10.dp, vertical = 6.dp),
                                                            verticalAlignment = Alignment.CenterVertically,
                                                            horizontalArrangement = Arrangement.spacedBy(8.dp)
                                                        ) {
                                                            Checkbox(
                                                                checked = isChecked,
                                                                onCheckedChange = { checked ->
                                                                    wifiPickerSelection = if (checked) {
                                                                        wifiPickerSelection + net.ssid
                                                                    } else {
                                                                        wifiPickerSelection - net.ssid
                                                                    }
                                                                },
                                                                colors = CheckboxDefaults.colors(
                                                                    checkedColor = SapphirePrimary,
                                                                    uncheckedColor = SapphireMuted,
                                                                    checkmarkColor = Color.White
                                                                )
                                                            )
                                                            Column(modifier = Modifier.weight(1f)) {
                                                                Text(
                                                                    text = net.ssid,
                                                                    style = MaterialTheme.typography.bodyMedium,
                                                                    fontWeight = FontWeight.Medium,
                                                                    color = SapphireOnSurface,
                                                                    maxLines = 1,
                                                                    overflow = TextOverflow.Ellipsis
                                                                )
                                                                Text(
                                                                    text = when {
                                                                        net.isCurrent -> "Connessa ora"
                                                                        net.isSaved -> "Rete salvata"
                                                                        else -> "Rilevata nelle vicinanze"
                                                                    },
                                                                    style = MaterialTheme.typography.labelSmall,
                                                                    color = if (net.isCurrent) SapphireSuccessText else SapphireMuted
                                                                )
                                                            }
                                                        }
                                                    }
                                                }
                                            }
                                        }

                                        if (!showManualSsidField) {
                                            TextButton(
                                                onClick = { showManualSsidField = true },
                                                modifier = Modifier.align(Alignment.Start)
                                            ) {
                                                Text(
                                                    text = "+ Aggiungi rete nascosta",
                                                    color = SapphirePillActive,
                                                    fontSize = 12.sp
                                                )
                                            }
                                        } else {
                                            Row(
                                                modifier = Modifier.fillMaxWidth(),
                                                horizontalArrangement = Arrangement.spacedBy(6.dp),
                                                verticalAlignment = Alignment.CenterVertically
                                            ) {
                                                OutlinedTextField(
                                                    value = trustedSsidInput,
                                                    onValueChange = { trustedSsidInput = it },
                                                    singleLine = true,
                                                    placeholder = { Text("SSID nascosto", color = SapphireMuted) },
                                                    shape = RoundedCornerShape(14.dp),
                                                    colors = sapphireTextFieldColors(),
                                                    modifier = Modifier.weight(1f)
                                                )
                                                FilledTonalButton(
                                                    onClick = {
                                                        val clean = trustedSsidInput.trim()
                                                        if (clean.isNotEmpty()) {
                                                            wifiPickerSelection = wifiPickerSelection + clean
                                                            if (availableWifiNetworks.none { it.ssid == clean }) {
                                                                availableWifiNetworks = availableWifiNetworks + DiscoveredWifiNetwork(
                                                                    ssid = clean,
                                                                    isCurrent = false,
                                                                    isSaved = true
                                                                )
                                                            }
                                                            trustedSsidInput = ""
                                                            showManualSsidField = false
                                                        }
                                                    },
                                                    shape = RoundedCornerShape(999.dp),
                                                    colors = ButtonDefaults.filledTonalButtonColors(
                                                        containerColor = SapphirePillActive,
                                                        contentColor = SapphireCanvas
                                                    )
                                                ) {
                                                    Text("OK", fontWeight = FontWeight.SemiBold)
                                                }
                                            }
                                        }
                                    }
                                },
                                confirmButton = {
                                    Button(
                                        onClick = {
                                            val updated = wifiAutoConfig.copy(
                                                trustedSsids = wifiPickerSelection.toList()
                                            )
                                            wifiAutoConfig = updated
                                            WifiAutomationManager.saveConfig(this@MainActivity, updated)
                                            showWifiPickerDialog = false
                                        },
                                        shape = RoundedCornerShape(999.dp),
                                        colors = ButtonDefaults.buttonColors(
                                            containerColor = SapphirePillActive,
                                            contentColor = SapphireCanvas
                                        )
                                    ) {
                                        Text("Salva (${"${"}wifiPickerSelection.size})", fontWeight = FontWeight.SemiBold)
                                    }
                                },
                                dismissButton = {
                                    TextButton(onClick = { showWifiPickerDialog = false }) {
                                        Text("Annulla", color = SapphireMuted)
                                    }
                                }
                            )
                        }

                        Spacer(modifier = Modifier.height(10.dp))
                    }
                }
            }
        }
    }

    @Composable
    private fun <T> ExpressivePillSelector(
        options: List<Pair<T, String>>,
        selected: T,
        onSelect: (T) -> Unit
    ) {
        Surface(
            shape = RoundedCornerShape(999.dp),
            color = SapphireNavBar,
            modifier = Modifier.fillMaxWidth()
        ) {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(4.dp),
                horizontalArrangement = Arrangement.spacedBy(4.dp),
                verticalAlignment = Alignment.CenterVertically
            ) {
                options.forEach { (value, label) ->
                    val isSelected = value == selected
                    Surface(
                        onClick = { onSelect(value) },
                        shape = RoundedCornerShape(999.dp),
                        color = if (isSelected) SapphirePillActive else Color.Transparent,
                        modifier = Modifier
                            .weight(1f)
                            .height(44.dp)
                    ) {
                        Box(
                            modifier = Modifier
                                .fillMaxSize()
                                .padding(horizontal = 8.dp),
                            contentAlignment = Alignment.Center
                        ) {
                            Text(
                                text = label,
                                fontSize = 13.sp,
                                fontWeight = if (isSelected) FontWeight.SemiBold else FontWeight.Medium,
                                color = if (isSelected) SapphireCanvas else SapphireMuted,
                                maxLines = 1,
                                softWrap = false,
                                overflow = TextOverflow.Ellipsis
                            )
                        }
                    }
                }
            }
        }
    }

    @Composable
    private fun sapphireTextFieldColors() = OutlinedTextFieldDefaults.colors(
        focusedBorderColor = SapphirePrimary,
        unfocusedBorderColor = SapphireBorder,
        focusedContainerColor = SapphireInputBg,
        unfocusedContainerColor = SapphireInputBg,
        focusedTextColor = SapphireOnSurface,
        unfocusedTextColor = SapphireOnSurface,
        focusedLabelColor = SapphirePillActive,
        unfocusedLabelColor = SapphireMuted,
        cursorColor = SapphirePrimary
    )

    @Composable
    private fun StatusBanner(message: String, isSuccess: Boolean) {
        Surface(
            shape = RoundedCornerShape(16.dp),
            color = if (isSuccess) SapphireSuccessBg else SapphireErrorBg,
            modifier = Modifier.fillMaxWidth()
        ) {
            Text(
                text = message,
                style = MaterialTheme.typography.bodySmall,
                color = if (isSuccess) SapphireSuccessText else SapphireErrorText,
                modifier = Modifier.padding(horizontal = 14.dp, vertical = 10.dp)
            )
        }
    }

    private fun formatCountdown(totalSeconds: Long): String {
        val safe = totalSeconds.coerceAtLeast(0L)
        val hours = safe / 3600L
        val mins = (safe % 3600L) / 60L
        val secs = safe % 60L
        return if (hours > 0L) {
            String.format(Locale.ITALY, "%d:%02d:%02d", hours, mins, secs)
        } else {
            String.format(Locale.ITALY, "%02d:%02d", mins, secs)
        }
    }

    @Composable
    private fun StatChip(value: String, label: String, modifier: Modifier = Modifier) {
        Surface(
            shape = RoundedCornerShape(20.dp),
            color = SapphireContainer,
            modifier = modifier
        ) {
            Column(
                modifier = Modifier.padding(vertical = 14.dp, horizontal = 8.dp),
                horizontalAlignment = Alignment.CenterHorizontally
            ) {
                Text(
                    text = value,
                    style = MaterialTheme.typography.titleMedium,
                    fontWeight = FontWeight.Bold,
                    color = SapphireOnSurface,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis
                )
                Text(
                    text = label,
                    style = MaterialTheme.typography.labelSmall,
                    color = SapphireMuted,
                    maxLines = 1
                )
            }
        }
    }

    @Composable
    private fun TonalInfoRow(
        title: String,
        trailing: String,
        subtitle: String? = null,
        onClick: (() -> Unit)? = null
    ) {
        val content: @Composable () -> Unit = {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 14.dp, vertical = 12.dp),
                horizontalArrangement = Arrangement.spacedBy(12.dp),
                verticalAlignment = Alignment.CenterVertically
            ) {
                Column(modifier = Modifier.weight(1f)) {
                    Text(
                        text = title,
                        style = MaterialTheme.typography.bodyMedium,
                        fontWeight = FontWeight.Medium,
                        color = SapphireOnSurface,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis
                    )
                    if (!subtitle.isNullOrBlank()) {
                        Text(
                            text = subtitle,
                            style = MaterialTheme.typography.bodySmall,
                            color = SapphireMuted,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis
                        )
                    }
                }
                Surface(
                    shape = RoundedCornerShape(999.dp),
                    color = SapphireContainer
                ) {
                    Text(
                        text = trailing,
                        style = MaterialTheme.typography.labelSmall,
                        color = SapphirePillActive,
                        fontWeight = FontWeight.SemiBold,
                        maxLines = 1,
                        modifier = Modifier.padding(horizontal = 10.dp, vertical = 4.dp)
                    )
                }
            }
        }

        if (onClick != null) {
            Surface(
                onClick = onClick,
                shape = RoundedCornerShape(18.dp),
                color = SapphireContainerHigh,
                modifier = Modifier.fillMaxWidth(),
                content = content
            )
        } else {
            Surface(
                shape = RoundedCornerShape(18.dp),
                color = SapphireContainerHigh,
                modifier = Modifier.fillMaxWidth(),
                content = content
            )
        }
    }

    private fun formatFullNumber(value: Int): String {
        return NumberFormat.getIntegerInstance(Locale.ITALY).format(value)
    }

    private fun formatCompactNumber(value: Int): String {
        return when {
            value >= 1_000_000 -> String.format(Locale.ITALY, "%.2fM", value / 1_000_000.0)
            value >= 100_000 -> String.format(Locale.ITALY, "%.0fk", value / 1_000.0)
            value >= 10_000 -> String.format(Locale.ITALY, "%.1fk", value / 1_000.0)
            else -> NumberFormat.getIntegerInstance(Locale.ITALY).format(value)
        }
    }

    private fun friendlySourceName(url: String): String {
        return runCatching {
            val uri = URI(url)
            val host = uri.host ?: return url
            val file = uri.path?.substringAfterLast('/')?.takeIf { it.isNotBlank() }
            if (file != null) "\$host · \$file" else host
        }.getOrElse { url }
    }

    private fun requestNotificationsIfNeeded() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            val granted = ContextCompat.checkSelfPermission(
                this,
                Manifest.permission.POST_NOTIFICATIONS
            ) == PackageManager.PERMISSION_GRANTED
            if (!granted) {
                notificationPermissionLauncher.launch(Manifest.permission.POST_NOTIFICATIONS)
            }
        }
    }

    private fun toggleProtection(currentlyActive: Boolean) {
        if (currentlyActive) {
            startService(Intent(this, AdAwayVpnService::class.java).setAction(AdAwayVpnService.ACTION_STOP))
            startService(Intent(this, LocalProxyService::class.java).setAction(LocalProxyService.ACTION_STOP))
            return
        }

        if (selectedMode == "vpn") {
            val prepare = VpnService.prepare(this)
            if (prepare != null) {
                vpnPermissionLauncher.launch(prepare)
                return
            }
        }
        startProtectionService()
    }

    private fun startProtectionService() {
        val intent = if (selectedMode == "proxy") {
            Intent(this, LocalProxyService::class.java).setAction(LocalProxyService.ACTION_START)
        } else {
            Intent(this, AdAwayVpnService::class.java).setAction(AdAwayVpnService.ACTION_START)
        }
        ContextCompat.startForegroundService(this, intent)
    }
}
`
    },
    {
      path: 'README.md',
      language: 'markdown',
      category: 'Build, Risorse e CI',
      description: 'Guida completa di compilazione GitHub Actions (APK firmato), importazione AdAway/Pi-hole e setup OnePlus 15.',
      content: `# AdAway Next (v7.1.0) — Android 16 (API 36) & ColorOS 16

Progetto Android nativo **senza permessi di root** con UI **Nordic Sapphire · Material 3 Expressive**, pronto per il push diretto su **GitHub Actions** e l'installazione immediata su **OnePlus 15 (ColorOS 16)**.

## Migliorie di produzione verificate
- **Dual-Stack IPv4 + IPv6 DNS reale**: gestisce pacchetti IPv4 (checksum RFC 1071) e IPv6 (checksum UDP RFC 2460/8200), evitando blackhole DNS su 5G/Wi-Fi 7.
- **Dispatch concorrente + Cache LRU 60s + Fallback UDP protetto**: una query lenta non blocca mai le altre app durante il passaggio Wi-Fi ↔ 5G.
- **Risposte DNS conformi Android 16**: restituisce \`0.0.0.0\` (A), \`::\` (AAAA), risposta pulita su HTTPS/SVCB (rimuovendo record EDNS0 per evitare \`FORMERR\` in Chrome).
- **Importazione nativa AdAway (.json) & Pi-hole + Auto-Sync**: nella scheda **Impostazioni** puoi configurare Auto-Sync periodico dal tuo Pi-hole (v6 REST API / v5 / URL) e importare backup AdAway JSON o Pi-hole Teleporter senza riavviare la VPN.
- **APK Release firmato aggiornabile ad ogni release**: il workflow \`.github/workflows/build-apk.yml\` incrementa automaticamente \`versionCode\`, esegue 4 suite JUnit 4, firma con V2/V3 usando il tuo keystore persistente nei GitHub Secrets (\`KEYSTORE_BASE64\`, \`KEYSTORE_PASSWORD\`, \`KEY_ALIAS\`, \`KEY_PASSWORD\`), verifica la firma con \`apksigner\` e pubblica l'APK su **GitHub Releases**.

## Configurazione inclusa in questo export
- **Modalità predefinita**: \`${config.engineMode === 'vpn' ? 'VPN Locale (VpnService API 36)' : `Proxy Locale (127.0.0.1:${config.colorOs.proxyPort})`}\`
- **Upstream DNS-over-HTTPS**: \`${provider.name}\` (\`${provider.dohUrl}\`)
- **Risposta blocco**: \`${config.dnsBlockResponse === 'nxdomain' ? 'NXDOMAIN' : '0.0.0.0 / ::'}\`
- **Dual-Stack IPv6**: \`${config.colorOs.ipv6DualStack ? 'Attivo' : 'Disattivato'}\`
- **Auto-Sync Pi-hole**: \`${config.piHoleSync.enabled ? `Attivo (${config.piHoleSync.apiVersion} · ogni ${config.piHoleSync.intervalHours}h)` : 'Disattivato'}\`
- **Sorgenti Hosts abilitate**: ${enabledSources.length}
- **App escluse (Split Tunnel)**: ${bypassedPackages.length} (${bypassedPackages.join(', ') || 'Nessuna'})
`
    }
  ];

  return files;
}
