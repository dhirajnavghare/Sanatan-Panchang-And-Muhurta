# Google Play Non-Trader & Privacy Compliance Audit

A complete forensic audit of the codebase, dependencies, permissions, and URLs confirms that Sanatan is **100% compliant** with Google Play's **Non-Trader** status under the EU Digital Services Act (DSA).

---

## Forensic Audit Checklist

| Category | Forensic Check in Codebase | Policy Status |
| :--- | :--- | :---: |
| **In-App Purchases & Billing** | Searched all dependencies and source code. **Zero** billing SDKs (`com.android.vending.BILLING`, Stripe, RevenueCat, or Google Play Billing). | **Clean** (No commercial sales) |
| **In-App Advertising** | **Zero** ad SDKs (No Google Mobile Ads, AdMob, Unity Ads, AppLovin, or Facebook Audience). | **Clean** (No ad revenue) |
| **Donation / External Payment Links** | Searched all `Linking.openURL` calls. **Zero** donation buttons, PayPal, UPI, "Buy Me a Coffee", Patreon, or crypto addresses. | **Clean** (No external transactions) |
| **Advertising ID (`AD_ID`)** | `app.json` does **not** request `com.google.android.gms.permission.AD_ID`. | **Clean** (No ad tracking) |
| **Data Commercialization** | Core Panchang, Muhurta, Festival, and Prayer features run **100% on-device** with zero analytics brokers, zero ad trackers, and zero user data sold. The optional **Project / Updates & Feedback** screen (`src/services/projectApi.ts`) uses HTTPS `fetch` calls to `https://dhirajnavghare.com/api/v1/public/{changelog,contributors,feedback,issues}` only when a user opens that tab or voluntarily submits feedback/issues. | **Clean** (No commercial data usage) |
| **External URLs Linked** | Static public destinations in the app: [github.com/dhirajnavghare/sanatan.cc](https://github.com/dhirajnavghare/sanatan.cc), [sanatan.cc](https://sanatan.cc) (`/contact`, `/privacy`, `/community`, `/panchang`), [dhirajnavghare.com/contact](https://dhirajnavghare.com/contact), Google Play store listing (`play.google.com/store/apps/details?id=cc.sanatan.app`), and Google Calendar export (`calendar.google.com/calendar/render`). | **Clean** (Zero commercial redirects) |
| **Android Permissions** | `INTERNET` (optional Project tab), `ACCESS_COARSE_LOCATION` / `ACCESS_FINE_LOCATION` (foreground-only on-device astronomy), `POST_NOTIFICATIONS` and `RECEIVE_BOOT_COMPLETED` (local offline reminders from `expo-notifications`), `VIBRATE`, `MODIFY_AUDIO_SETTINGS` (from `expo-audio`), and legacy `READ_EXTERNAL_STORAGE` / `WRITE_EXTERNAL_STORAGE` (`maxSdkVersion="32"`). `<application>` explicitly sets `android:allowBackup="false"`. | **Clean** (No `FOREGROUND_SERVICE` or `AD_ID` permissions) |

---

## Google Play Console Form Declarations

When submitting your app to Google Play Console, use these declarations:

1. **Digital Services Act (DSA) / Trader Status**:
   - Select: **"I am not a trader"**
   - Reason: The app is free, open source, non-commercial, and does not offer goods, services, subscriptions, or advertising.
2. **Ads Declaration**:
   - Select: **"No, my app does not contain ads"**.
3. **App Access / Paywalls**:
   - Select: **"All functionality is available without restrictions"**.
4. **Financial Features**:
   - Select: **"My app does not provide any financial features"**.
5. **Data Safety Form**:
   - **Location**: Used exclusively on-device in the foreground for astronomical sunrise/sunset calculations. **Not shared with any third party** and **not transmitted to any external server**.
   - **Optional Feedback & Bug Reports**: If a user voluntarily submits the Feedback or Report Issue form in the Project tab, the submitted name, optional/required email address, message/description, and platform page URL are sent over HTTPS to `https://dhirajnavghare.com/api/v1/public/{feedback,issues}` solely to respond to and resolve user feedback.
   - **No Analytics / No Ads / No Account Creation**: Zero ad SDKs, zero behavioral tracking, and zero mandatory sign-in.
