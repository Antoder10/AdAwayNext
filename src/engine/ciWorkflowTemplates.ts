export const EXPORTED_BUILD_APK_YML = `name: Android 16 CI & Signed Release APK

on:
  push:
    branches: [ main, master ]
    tags: [ 'v*' ]
  pull_request:
    branches: [ main, master ]
  workflow_dispatch:
    inputs:
      version_name:
        description: 'Nome versione (es. 7.3.42 — lascia vuoto per auto-incremento v7.3.<patch>)'
        required: false
        default: ''
      publish_release:
        description: 'Pubblica su GitHub Releases con APK firmato pronto al download'
        type: boolean
        default: true

permissions:
  contents: write
  pull-requests: write

concurrency:
  group: nextshield-build-apk-\${{ github.ref }}
  cancel-in-progress: true

jobs:
  build:
    name: Self-Healing Build, Sign & Publish APK Release (API 36)
    runs-on: ubuntu-latest

    steps:
      - name: Checkout repository
        uses: actions/checkout@v4
        with:
          fetch-depth: 0

      - name: Set up Node.js 22
        uses: actions/setup-node@v4
        with:
          node-version: '22'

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

      - name: Compute Auto-Incrementing Version Code & Release Tag
        env:
          INPUT_VERSION_NAME: \${{ inputs.version_name }}
          RUN_NUMBER: \${{ github.run_number }}
          RUN_ATTEMPT: \${{ github.run_attempt }}
          REF_NAME: \${{ github.ref_name }}
          GITHUB_REF_FULL: \${{ github.ref }}
          GH_TOKEN: \${{ secrets.GITHUB_TOKEN }}
          REPO_FULL_NAME: \${{ github.repository }}
        run: |
          EXISTING_TAGS="$(git tag -l 'v*' 2>/dev/null || true)"
          RELEASE_TAGS="$(gh release list --repo "$REPO_FULL_NAME" --limit 100 --json tagName --jq '.[].tagName' 2>/dev/null || true)"
          ALL_TAGS="$(printf '%s\\n%s\\n' "$EXISTING_TAGS" "$RELEASE_TAGS")"
          export ALL_TAGS

          node -e '
            const fs = require("node:fs");
            const rawInput = (process.env.INPUT_VERSION_NAME || "").trim();
            const runNumber = Math.max(1, parseInt(process.env.RUN_NUMBER || "1", 10) || 1);
            const runAttempt = Math.max(1, parseInt(process.env.RUN_ATTEMPT || "1", 10) || 1);
            const fullRef = (process.env.GITHUB_REF_FULL || "").trim();
            const refName = (process.env.REF_NAME || "").trim();
            const runnerTemp = process.env.RUNNER_TEMP || "/tmp";
            const githubEnv = process.env.GITHUB_ENV;
            const allTags = (process.env.ALL_TAGS || "")
              .split(/\\r?\\n/)
              .map((t) => t.trim())
              .filter(Boolean);

            const parseSemver = (raw) => {
              const clean = raw.replace(/^[vV]/, "");
              const m = clean.match(/^(\\d+)\\.(\\d+)\\.(\\d+)$/);
              if (!m) return null;
              const major = Number(m[1]);
              const minor = Number(m[2]);
              const patch = Number(m[3]);
              if (major >= 100 || minor >= 100 || patch >= 10000) return null;
              return { major, minor, patch };
            };
            const toCode = (v) => v.major * 100000 + v.minor * 10000 + v.patch;
            const cmpSemver = (a, b) =>
              a.major !== b.major ? a.major - b.major : a.minor !== b.minor ? a.minor - b.minor : a.patch - b.patch;

            const tagSet = new Set(allTags.map((t) => t.toLowerCase()));
            let highest = { major: 7, minor: 3, patch: 0 };
            let maxExistingCode = 730000;
            for (const tag of allTags) {
              const sv = parseSemver(tag);
              if (!sv) continue;
              if (cmpSemver(sv, highest) > 0) highest = sv;
              const code = toCode(sv);
              if (code > maxExistingCode) maxExistingCode = code;
            }

            let versionName = "";
            let versionCode = 0;

            if (rawInput) {
              if (!/^[vV]?[0-9A-Za-z._-]{1,32}$/.test(rawInput)) {
                console.error("::error::Invalid version_name format: only alphanumerics, dots, dashes and underscores allowed.");
                process.exit(1);
              }
              versionName = rawInput.replace(/^[vV]/, "");
              const parsed = parseSemver(versionName);
              const candidate = parsed ? toCode(parsed) : 730000 + runNumber * 10 + (runAttempt - 1);
              versionCode = Math.max(candidate, maxExistingCode + 1, 730000 + runNumber);
            } else if (fullRef.startsWith("refs/tags/v") || fullRef.startsWith("refs/tags/V")) {
              versionName = fullRef.replace(/^refs\\/tags\\/[vV]/, "");
              if (!/^[0-9A-Za-z._-]{1,32}$/.test(versionName)) {
                console.error("::error::Invalid tag version format.");
                process.exit(1);
              }
              const parsed = parseSemver(versionName);
              const candidate = parsed ? toCode(parsed) : 730000 + runNumber * 10 + (runAttempt - 1);
              versionCode = Math.max(candidate, 730000 + runNumber);
            } else {
              const major = highest.major;
              const minor = highest.minor;
              let patch = Math.max(runNumber, highest.patch + 1);
              while (tagSet.has("v" + major + "." + minor + "." + patch)) {
                patch += 1;
              }
              versionName = major + "." + minor + "." + patch;
              versionCode = Math.max(toCode({ major, minor, patch }), maxExistingCode + 1, 730000 + runNumber);
            }

            const releaseTag = "v" + versionName;
            const apkTitle = "NextShield-" + releaseTag + ".apk";
            console.log("Resolved release version -> versionName=" + versionName + " | versionCode=" + versionCode + " | tag=" + releaseTag);
            const lines = [
              "APP_VERSION_CODE=" + versionCode,
              "APP_VERSION_NAME=" + versionName,
              "RELEASE_TAG=" + releaseTag,
              "APK_TITLE=" + apkTitle,
              "EFFECTIVE_BRANCH=" + refName,
              "FAILED_LOG_PATH=" + runnerTemp + "/gradle-build.log"
            ];
            if (githubEnv) {
              fs.appendFileSync(githubEnv, lines.join("\\n") + "\\n", "utf8");
            }
          '

      - name: Restore Stable Fallback Signing Cache
        uses: actions/cache@v4
        with:
          path: .ci-signing
          key: nextshield-ci-fallback-keystore-v1

      - name: Prepare Persistent Release Keystore & Optional google-services.json
        env:
          KEYSTORE_BASE64: \${{ secrets.KEYSTORE_BASE64 }}
          KEYSTORE_PASSWORD: \${{ secrets.KEYSTORE_PASSWORD }}
          KEY_ALIAS: \${{ secrets.KEY_ALIAS }}
          KEY_PASSWORD: \${{ secrets.KEY_PASSWORD }}
          GOOGLE_SERVICES_JSON_BASE64: \${{ secrets.GOOGLE_SERVICES_JSON_BASE64 }}
        run: |
          mkdir -p .ci-signing
          CLEAN_STORE_PASS=$(printf '%s' "$KEYSTORE_PASSWORD" | tr -d '\\r\\n')
          CLEAN_KEY_ALIAS=$(printf '%s' "$KEY_ALIAS" | tr -d '\\r\\n' | xargs)
          CLEAN_KEY_PASS=$(printf '%s' "\${KEY_PASSWORD:-$KEYSTORE_PASSWORD}" | tr -d '\\r\\n')

          echo "Secret check -> KEYSTORE_BASE64:$([ -n "$KEYSTORE_BASE64" ] && echo OK || echo MANCANTE) | KEYSTORE_PASSWORD:$([ -n "$CLEAN_STORE_PASS" ] && echo OK || echo MANCANTE) | KEY_ALIAS:$([ -n "$CLEAN_KEY_ALIAS" ] && echo OK || echo MANCANTE) | KEY_PASSWORD:$([ -n "$KEY_PASSWORD" ] && echo OK || echo fallback-storepass)"

          if [ -n "$KEYSTORE_BASE64" ] && [ -n "$CLEAN_STORE_PASS" ] && [ -n "$CLEAN_KEY_ALIAS" ] && [ -n "$CLEAN_KEY_PASS" ]; then
            printf '%s' "$KEYSTORE_BASE64" | tr -d '\\r\\n ' | base64 --decode > .ci-signing/release.keystore
            keytool -list -keystore .ci-signing/release.keystore -storepass "$CLEAN_STORE_PASS" -alias "$CLEAN_KEY_ALIAS" > /dev/null
            STORE_VAL="$CLEAN_STORE_PASS"
            ALIAS_VAL="$CLEAN_KEY_ALIAS"
            KEY_VAL="$CLEAN_KEY_PASS"
            MODE_VAL="persistent"
          elif [ -f .ci-signing/release.keystore ] && [ -f .ci-signing/fallback.pass ]; then
            echo "::warning::Secret GitHub mancanti: riutilizzo keystore fallback stabile da cache (.ci-signing)."
            STORE_VAL=$(cat .ci-signing/fallback.pass)
            echo "::add-mask::\${STORE_VAL}"
            ALIAS_VAL="nextshield"
            KEY_VAL="$STORE_VAL"
            MODE_VAL="cached-fallback"
          else
            echo "::warning::Secret GitHub mancanti: genero keystore fallback stabile in cache (.ci-signing)."
            EPHEMERAL_PASS=$(openssl rand -hex 24)
            echo "::add-mask::\${EPHEMERAL_PASS}"
            printf '%s' "$EPHEMERAL_PASS" > .ci-signing/fallback.pass
            keytool -genkeypair -v -keystore .ci-signing/release.keystore -alias nextshield \\
              -keyalg RSA -keysize 2048 -validity 10000 \\
              -storepass "$EPHEMERAL_PASS" -keypass "$EPHEMERAL_PASS" \\
              -dname "CN=NextShield, OU=Mobile, O=NextShield, L=Milan, C=IT"
            STORE_VAL="$EPHEMERAL_PASS"
            ALIAS_VAL="nextshield"
            KEY_VAL="$EPHEMERAL_PASS"
            MODE_VAL="ephemeral"
          fi

          KEYSTORE_FILE_PATH="$PWD/.ci-signing/release.keystore"
          {
            echo "KEYSTORE_PATH=\${KEYSTORE_FILE_PATH}"
            echo "STORE_PASS<<EOF_STORE_PASS"
            echo "$STORE_VAL"
            echo "EOF_STORE_PASS"
            echo "KEY_ALIAS_VALUE=\${ALIAS_VAL}"
            echo "KEY_PASS<<EOF_KEY_PASS"
            echo "$KEY_VAL"
            echo "EOF_KEY_PASS"
            echo "SIGNING_MODE=\${MODE_VAL}"
          } >> "$GITHUB_ENV"

          if [ -n "$GOOGLE_SERVICES_JSON_BASE64" ]; then
            printf '%s' "$GOOGLE_SERVICES_JSON_BASE64" | tr -d '\\r\\n ' | base64 --decode > app/google-services.json
          fi

      - name: Run All 5 Unit Test Suites & Build Official Signed Release APK (API 36 + R8)
        id: initial_build
        run: |
          set +e
          set -o pipefail
          gradle testDebugUnitTest assembleRelease --stacktrace \\
            -PappVersionCode="$APP_VERSION_CODE" \\
            -PappVersionName="$APP_VERSION_NAME" \\
            -PreleaseStoreFile="$KEYSTORE_PATH" \\
            -PreleaseStorePassword="$STORE_PASS" \\
            -PreleaseKeyAlias="$KEY_ALIAS_VALUE" \\
            -PreleaseKeyPassword="$KEY_PASS" 2>&1 | tee "$FAILED_LOG_PATH"
          BUILD_STATUS=$?
          set -e

          if [ "$BUILD_STATUS" -eq 0 ]; then
            echo "build_ok=true" >> "$GITHUB_OUTPUT"
          else
            echo "build_ok=false" >> "$GITHUB_OUTPUT"
          fi

      - name: Self-Healing Inline Auto-Fix (Gemini REST + Iterative Gradle Verification)
        id: autofix
        if: steps.initial_build.outputs.build_ok != 'true'
        env:
          GH_TOKEN: \${{ secrets.GITHUB_TOKEN }}
          GEMINI_API_KEY: \${{ secrets.GEMINI_API_KEY }}
          GEMINI_MODEL: \${{ vars.GEMINI_MODEL }}
          BASE_BRANCH: \${{ github.ref_name }}
          RUN_NUMBER: \${{ github.run_number }}
          REPO_FULL_NAME: \${{ github.repository }}
          GRADLE_PROJECT_DIR: .
          GRADLE_TASKS: testDebugUnitTest assembleRelease
          AUTOFIX_REPORT_PATH: \${{ runner.temp }}/autofix-report.md
        run: |
          if [ -z "\${GEMINI_API_KEY:-}" ]; then
            echo "## ❌ Build Fallita (imposta GEMINI_API_KEY per abilitare Self-Healing inline)" >> "$GITHUB_STEP_SUMMARY"
            echo "::error::Build fallita e secret GEMINI_API_KEY non configurato."
            exit 1
          fi

          export GRADLE_EXTRA_ARGS="-PappVersionCode=\${APP_VERSION_CODE} -PappVersionName=\${APP_VERSION_NAME} -PreleaseStoreFile=\${KEYSTORE_PATH} -PreleaseStorePassword=\${STORE_PASS} -PreleaseKeyAlias=\${KEY_ALIAS_VALUE} -PreleaseKeyPassword=\${KEY_PASS}"

          set +e
          node .github/scripts/auto-fix-build.mjs
          AUTOFIX_EXIT=$?
          set -e

          # Protezione rigorosa file sensibili prima di qualsiasi git add / commit
          git checkout -- .github/workflows/ .github/scripts/ 2>/dev/null || true
          git checkout -- '*.keystore' '*.jks' '.env' '.env.*' '.ci-signing*' 'google-services.json' 'local.properties' 2>/dev/null || true
          git clean -fd -- '*.keystore' '*.jks' '.env' '.env.*' '.github/workflows/' '.github/scripts/' 'google-services.json' 'local.properties' 2>/dev/null || true

          git config user.name "github-actions[bot]"
          git config user.email "41898282+github-actions[bot]@users.noreply.github.com"

          git add app/ wear/ build.gradle.kts settings.gradle.kts gradle.properties 2>/dev/null || true

          while IFS= read -r staged_file; do
            if printf '%s' "$staged_file" | grep -Eq '(^\\.github/(workflows|scripts)/|\\.keystore$|\\.jks$|(^|/)\\.env|(^|/)google-services\\.json$|(^|/)local\\.properties$|(^|/)\\.ci-signing)'; then
              git reset HEAD -- "$staged_file"
            fi
          done < <(git diff --cached --name-only)

          if [ "$AUTOFIX_EXIT" -eq 0 ]; then
            if ! git diff --cached --quiet; then
              git commit -m "fix(ci): auto-fix build #\${RUN_NUMBER}"
              if git push origin "HEAD:refs/heads/\${BASE_BRANCH}"; then
                echo "EFFECTIVE_BRANCH=\${BASE_BRANCH}" >> "$GITHUB_ENV"
                echo "✅ Auto-Fix applicato e pushato direttamente su \${BASE_BRANCH}. Proseguo nello stesso job verso verifica firma e GitHub Release." >> "$GITHUB_STEP_SUMMARY"
              else
                FIX_BRANCH="autofix/build-\${RUN_NUMBER}"
                git checkout -B "$FIX_BRANCH"
                git push --force-with-lease -u origin "$FIX_BRANCH"
                echo "EFFECTIVE_BRANCH=\${FIX_BRANCH}" >> "$GITHUB_ENV"
                if gh pr view "$FIX_BRANCH" --repo "$REPO_FULL_NAME" >/dev/null 2>&1; then
                  gh pr edit "$FIX_BRANCH" --repo "$REPO_FULL_NAME" \\
                    --title "fix(ci): auto-fix build #\${RUN_NUMBER}" \\
                    --body "Auto-Fix completato con BUILD SUCCESSFUL nello stesso job CI. Branch protetto: PR aggiornata e APK pubblicato come pre-release."
                else
                  gh pr create --repo "$REPO_FULL_NAME" \\
                    --base "$BASE_BRANCH" \\
                    --head "$FIX_BRANCH" \\
                    --title "fix(ci): auto-fix build #\${RUN_NUMBER}" \\
                    --body "Auto-Fix completato con BUILD SUCCESSFUL nello stesso job CI. Branch protetto: PR aperta e APK pubblicato come pre-release."
                fi
              fi
            fi
            exit 0
          fi

          if ! git diff --cached --quiet; then
            FIX_BRANCH="autofix/build-\${RUN_NUMBER}"
            git checkout -B "$FIX_BRANCH"
            git commit -m "fix(ci): auto-fix draft build #\${RUN_NUMBER} (manual review)"
            git push --force-with-lease -u origin "$FIX_BRANCH"
            if gh pr view "$FIX_BRANCH" --repo "$REPO_FULL_NAME" >/dev/null 2>&1; then
              gh pr edit "$FIX_BRANCH" --repo "$REPO_FULL_NAME" \\
                --title "fix(ci): auto-fix draft build #\${RUN_NUMBER} (manual review)" \\
                --body "Auto-Fix non riuscito (exit code \${AUTOFIX_EXIT}). Bozze salvate solo su \${FIX_BRANCH}; \${BASE_BRANCH} intatto."
            else
              gh pr create --repo "$REPO_FULL_NAME" \\
                --base "$BASE_BRANCH" \\
                --head "$FIX_BRANCH" \\
                --title "fix(ci): auto-fix draft build #\${RUN_NUMBER} (manual review)" \\
                --body "Auto-Fix non riuscito (exit code \${AUTOFIX_EXIT}). Bozze salvate solo su \${FIX_BRANCH}; \${BASE_BRANCH} intatto."
            fi
          fi
          echo "::error::Self-Healing Auto-Fix fallito (exit code \${AUTOFIX_EXIT}). Consulta la Job Summary."
          exit 1

      - name: Verify Official Release APK (Package ID, Non-Debuggable & V2/V3 Signature)
        run: |
          rm -rf release-assets
          mkdir -p release-assets
          RELEASE_APK=$(ls app/build/outputs/apk/release/*.apk | head -n 1)
          FINAL_APK="release-assets/\${APK_TITLE}"
          cp "$RELEASE_APK" "$FINAL_APK"
          echo "FINAL_APK=\${FINAL_APK}" >> "$GITHUB_ENV"

          # Se presente anche un modulo Wear OS compilato, include 'wear' nel nome per GithubDock
          WEAR_APK=$(find . -path "*/build/outputs/apk/release/*wear*.apk" -o -path "*/wear/build/outputs/apk/release/*.apk" 2>/dev/null | head -n 1 || true)
          if [ -n "$WEAR_APK" ] && [ -f "$WEAR_APK" ]; then
            cp "$WEAR_APK" "release-assets/NextShield-\${RELEASE_TAG}-wear.apk"
          fi

          AAPT2="$ANDROID_HOME/build-tools/36.0.0/aapt2"
          BADGING=$("$AAPT2" dump badging "$FINAL_APK")
          echo "$BADGING" | head -n 5

          echo "$BADGING" | grep -q "package: name='com.nextshield.adblock'" || {
            echo "::error::Package ID errato! Deve essere com.nextshield.adblock (mai org.adaway o .debug)."
            exit 1
          }
          echo "$BADGING" | grep -q "versionCode='\${APP_VERSION_CODE}'" || {
            echo "::error::versionCode APK non allineato! Atteso versionCode='\${APP_VERSION_CODE}'."
            exit 1
          }
          echo "$BADGING" | grep -q "versionName='\${APP_VERSION_NAME}'" || {
            echo "::error::versionName APK non allineato! Atteso versionName='\${APP_VERSION_NAME}'."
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
            echo "- **Package ID**: \\\`com.nextshield.adblock\\\` (indipendente da \\\`org.adaway\\\`)"
            echo "- **Release Tag**: \\\`\${RELEASE_TAG}\\\` (\\\`versionName: \${APP_VERSION_NAME}\\\`, \\\`versionCode: \${APP_VERSION_CODE}\\\`)"
            echo "- **File APK**: \\\`\${APK_TITLE}\\\`"
            echo "- **Firma**: \\\`\${SIGNING_MODE}\\\` · SHA-256: \\\`\${SHA256}\\\`"
          } >> "$GITHUB_STEP_SUMMARY"

      - name: Publish Signed APK Directly to GitHub Releases (Zero Artifact Quota)
        if: github.event_name != 'pull_request' && (github.event_name != 'workflow_dispatch' || inputs.publish_release != false)
        env:
          GH_TOKEN: \${{ secrets.GITHUB_TOKEN }}
          RUN_NUMBER: \${{ github.run_number }}
          REPO_FULL_NAME: \${{ github.repository }}
        run: |
          TAG="\${RELEASE_TAG}"
          COMMIT_SHA="$(git rev-parse HEAD)"
          shopt -s nullglob
          ASSETS=(release-assets/*.apk)
          if [ \${#ASSETS[@]} -eq 0 ]; then
            echo "::error::Nessun APK Release trovato in release-assets/ da pubblicare."
            exit 1
          fi

          if gh release view "$TAG" --repo "$REPO_FULL_NAME" >/dev/null 2>&1; then
            gh release upload "$TAG" "\${ASSETS[@]}" --repo "$REPO_FULL_NAME" --clobber
            if [[ "$EFFECTIVE_BRANCH" != autofix/* ]]; then
              gh release edit "$TAG" --repo "$REPO_FULL_NAME" --latest --title "NextShield \${TAG}" || true
            fi
            echo "✅ GitHub Release \${TAG} aggiornata con \${APK_TITLE} (--clobber)." >> "$GITHUB_STEP_SUMMARY"
          else
            RELEASE_FLAGS=(--latest)
            if [[ "$EFFECTIVE_BRANCH" == autofix/* ]]; then
              RELEASE_FLAGS=(--prerelease)
            fi
            gh release create "$TAG" "\${ASSETS[@]}" \\
              --repo "$REPO_FULL_NAME" \\
              --target "$COMMIT_SHA" \\
              --title "NextShield \${TAG}" \\
              --generate-notes \\
              "\${RELEASE_FLAGS[@]}"
            echo "✅ GitHub Release \${TAG} pubblicata con \${APK_TITLE} (\${RELEASE_FLAGS[*]})." >> "$GITHUB_STEP_SUMMARY"
          fi
`;

export const EXPORTED_AUTOFIX_YML = `name: AutoFix CI (Manual Dispatch → Self-Healing Build)

on:
  workflow_dispatch:

permissions:
  actions: write

jobs:
  dispatch-build:
    name: Avvia Self-Healing Build APK (Zero Runner Duplicati)
    runs-on: ubuntu-latest
    steps:
      - name: Trigger Self-Healing build-apk.yml
        env:
          GH_TOKEN: \${{ secrets.GITHUB_TOKEN }}
          REPO_FULL_NAME: \${{ github.repository }}
          REF_NAME: \${{ github.ref_name }}
        run: |
          gh workflow run build-apk.yml --repo "$REPO_FULL_NAME" --ref "$REF_NAME"
          echo "🚀 Avviato il workflow unificato Self-Healing build-apk.yml su \${REF_NAME}." >> "$GITHUB_STEP_SUMMARY"
`;
