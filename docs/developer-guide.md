# Developer Guide & Local Build Commands

## 1. Environment Setup (Android SDK & ADB)
Ensure `ANDROID_HOME` and platform tools are in your path:
```bash
export ANDROID_HOME=$HOME/Library/Android/sdk
export PATH=$PATH:$ANDROID_HOME/platform-tools:$ANDROID_HOME/emulator
```

Verify setup:
```bash
adb devices
```

---

## 2. Local Development & Verification

From project root (`sanatan.cc.react.native`):
```bash
# Start development server
npm start

# Run directly on Android device/emulator
npx expo run:android

# Run verification checks
npm run typecheck      # tsc --noEmit
npm run lint:strict    # eslint . --max-warnings=0
npm run check:quality  # version parity, tour integrity & secret-leak gate
npm run audit:prod     # production npm vulnerability audit
npm test               # Run all 47 Jest test suites (399 tests)
npm run test:ci        # Jest + coverage thresholds
npm run build:validate # Validate config & export Android + iOS JS bundles
npx expo-doctor        # Verify dependencies and SDK compatibility (20/20)
```

---

## 3. Release Signing & Keystore Preservation

> **CRITICAL:** The active Google Play closed-testing upload keystore lives inside the gitignored `android/` folder:
> - `android/keystore/sanatan-upload-key.jks`
> - `android/keystore/sanatan-upload-certificate.pem`
> - `android/keystore.properties` (points `storeFile=keystore/sanatan-upload-key.jks`)
>
> **Never run `npx expo prebuild --clean`** without an encrypted off-repo backup of these files — `--clean` deletes the entire `android/` directory and custom `signingConfigs.release` in `android/app/build.gradle`.
> If migrating to EAS Build, import `android/keystore/sanatan-upload-key.jks` into EAS credentials first so Google Play accepts updates.

---

## 4. Local Release APK Build

To build a signed standalone APK locally without cloud:
```bash
cd android
./gradlew :app:assembleRelease
```
Output APK: `android/app/build/outputs/apk/release/app-release.apk`

Install and launch on connected device:
```bash
adb install -r android/app/build/outputs/apk/release/app-release.apk
adb shell monkey -p cc.sanatan.app -c android.intent.category.LAUNCHER 1
```

---

## 5. Google Play Android App Bundle (.AAB)

Before building, keep version numbers in sync across all three files:
1. `package.json` -> `version`
2. `app.json` -> `expo.version` and `expo.android.versionCode`
3. `android/app/build.gradle` -> `defaultConfig.versionName` and `defaultConfig.versionCode`

Then run:
```bash
cd android
./gradlew :app:bundleRelease
```
Output Bundle: `android/app/build/outputs/bundle/release/app-release.aab`

---

## 6. iOS Build & Known Limitations

- **CNG (Continuous Native Generation):** There is no checked-in `ios/` directory. iOS native settings live in `app.json` (`bundleIdentifier: cc.sanatan.app`, `buildNumber: "13"`, `ITSAppUsesNonExemptEncryption: false`).
- **JS Bundle Verification:** `npm run build:validate` exports both Android and iOS Hermes JS bundles locally.
- **Native Archive:** Building/signing an `.ipa` requires Apple Developer credentials via `npx eas-cli build --platform ios --profile production` (or `npx expo prebuild --platform ios` + Xcode archive).
- **Android Native Image + Caption Sharing:** Implemented via `SanatanShareModule.kt`, `SanatanSharePackage.kt`, and `SanatanShareFileProvider.kt` (registered in `MainApplication.kt` and `AndroidManifest.xml`, kept in `proguard-rules.pro`) so WhatsApp shares receive both the rendered PNG card and formatted caption with canonical cache/files path validation.
- **Troubleshooting:** If Metro/Jest shows stale Watchman warnings, run `watchman watch-del . && watchman watch-project .`. Copy `.env.example` to `.env` only when overriding `EXPO_PUBLIC_SANATAN_PROJECT_KEY`.
