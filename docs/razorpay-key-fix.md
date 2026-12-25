# Fix: "Razorpay Key ID is missing" in preview APK

## Why it happens
`app/checkout/index.tsx` reads `process.env.EXPO_PUBLIC_RAZORPAY_KEY_ID`.
Expo bakes `EXPO_PUBLIC_*` values into the JS bundle at build time.
Phase 1 deleted the committed `.env`, and `.github/workflows/android-apk.yml`
never set these variables, so every preview APK since then was built with an
empty Razorpay key and online payment fails. COD is unaffected.

## Step 1 - Add the secret (repo owner, in GitHub web UI)
Repo > Settings > Secrets and variables > Actions > New repository secret:
- Name: `EXPO_PUBLIC_RAZORPAY_KEY_ID`
- Value: Razorpay Key ID (test mode `rzp_test_...` for preview builds;
  live `rzp_live_...` only for a production build). Never share the Key Secret
  with the app - only the Key ID goes here.

Optional (same screen, only if available):
- `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID` (app has a hardcoded fallback)
- `EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID` (iOS Google sign-in)
- `EXPO_PUBLIC_EAS_PROJECT_ID` (push notifications)

## Step 2 - Update the workflow file (repo owner, in GitHub web UI)
The Muse GitHub App has no `workflows` permission (403), so this file must be
edited by the owner: open `.github/workflows/android-apk.yml` on GitHub,
click the pencil (Edit), replace the whole file with the content below,
commit to `main`. The new version passes the secrets into the build and
fails fast with a clear error if the Razorpay key id is missing.

```yaml
name: Android preview APK
on:
  workflow_dispatch:

permissions:
  contents: read

concurrency:
  group: apk-${{ github.ref }}
  cancel-in-progress: true

jobs:
  preview:
    runs-on: ubuntu-24.04
    timeout-minutes: 60
    env:
      CI: '1'
      EXPO_NO_TELEMETRY: '1'
      # Public app config baked into the JS bundle at build time.
      # Values come from GitHub Settings > Secrets and variables > Actions.
      # Without these the APK ships with empty config (e.g. Razorpay
      # checkout fails with "Razorpay Key ID is missing.").
      EXPO_PUBLIC_RAZORPAY_KEY_ID: ${{ secrets.EXPO_PUBLIC_RAZORPAY_KEY_ID }}
      EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID: ${{ secrets.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID }}
      EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID: ${{ secrets.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID }}
      EXPO_PUBLIC_EAS_PROJECT_ID: ${{ secrets.EXPO_PUBLIC_EAS_PROJECT_ID }}
    steps:
      - uses: actions/checkout@v4
        with:
          persist-credentials: false
      - name: Check required public config is set
        run: |
          if [ -z "$EXPO_PUBLIC_RAZORPAY_KEY_ID" ]; then
            echo "::error::EXPO_PUBLIC_RAZORPAY_KEY_ID is missing. Add it in GitHub Settings > Secrets and variables > Actions (value: Razorpay Key ID, test mode rzp_test_... for preview), then run this workflow again. Building without it ships an APK where online payment fails."
            exit 1
          fi
          for name in EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID EXPO_PUBLIC_EAS_PROJECT_ID; do
            if [ -z "${!name}" ]; then
              echo "::warning::$name is not set; related feature (Google sign-in / push) may not work in this APK."
            fi
          done
      - uses: actions/setup-node@v4
        with:
          node-version: '22'
          cache: npm
      - uses: actions/setup-java@v4
        with:
          distribution: temurin
          java-version: '17'
      - run: npm ci --legacy-peer-deps
      - name: Generate a separate preview app
        run: |
          node <<'JS'
          const config = require('./app.json')
          config.expo.android.package += '.preview'
          config.expo.android.versionCode = Number(process.env.GITHUB_RUN_NUMBER)
          config.expo.name += ' Preview'
          config.expo.scheme = 'dnatshirt-preview'
          require('fs').writeFileSync('app.json', JSON.stringify(config))
          JS
          npx --no-install expo prebuild --platform android --no-install
      - name: Bundle JavaScript and assemble standalone test APK
        working-directory: android
        run: |
          chmod +x gradlew
          ./gradlew :app:assembleRelease --no-daemon --max-workers=2 -PreactNativeArchitectures=arm64-v8a
      - name: Verify APK signature and package
        run: |
          tools=$(find "$ANDROID_HOME/build-tools" -mindepth 1 -maxdepth 1 -type d | sort -V | tail -1)
          cp android/app/build/outputs/apk/release/app-release.apk G-Boss-Preview.apk
          "$tools/apksigner" verify G-Boss-Preview.apk
          "$tools/aapt" dump badging G-Boss-Preview.apk > "$RUNNER_TEMP/badging"
          grep -F "package: name='com.anburuzzo.Dnatshirt.preview'" "$RUNNER_TEMP/badging"
      - uses: actions/upload-artifact@v4
        with:
          name: G-Boss-Preview-${{ github.run_number }}
          path: G-Boss-Preview.apk
          if-no-files-found: error
          compression-level: 0
          retention-days: 14
```

## Step 3 - Rebuild
Actions > Android preview APK > Run workflow. Install the new APK; the old
APK cannot be fixed because the key is baked in at build time.
