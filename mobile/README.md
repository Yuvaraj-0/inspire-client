# TechVStore Seller

This is the seller app for Android and iOS. The app uses the existing React seller screens, account roles and store permissions. The mobile package has its own dependencies and does not replace the Vite website. Only the seller routes are mounted. Public storefronts open outside the app.

## Try the Android test build

1. Transfer **TechVStore-Seller-1.4.apk** to your Android phone and open the file. This is a locally signed test build, for private testing only.
2. Sign in with a TechVStore seller account. A new account will see the usual store setup.
3. Use Home, Products, Orders and Website in the bottom bar. More opens Customers, Payments, Marketing, Reviews, Analytics, AI Studio, Settings and Billing. Support and the public store link remain above the page.
4. With the app open and connected, place a test order in a disposable store. Tap the banner to see the matching order. Tap the bell to review the last 15 orders, mark them read or go to all orders. Test payments have a test label.
5. Return to the app after a pause to retrieve missed orders. No Firebase, Apple push, background service or lock-screen alerts are enabled.

The app connects to [the existing Render staging API](https://inspire-server-staging-hjn5.onrender.com/health/ready). Saving changes affects the actual connected store. Never use real charges for testing. Razorpay account setup for customer payments still uses the website. iOS continues to use its existing browser billing flow.

## Android subscription checkout

- Open **More → Billing** or tap **Manage billing** on the overview. Choose **Upgrade to Basic** or **Upgrade to Premium** on an eligible Free account. Check the plan and monthly amount before continuing.
- Android opens Razorpay test checkout for the selected subscription in the app. The seller stays signed in to TechVStore. A checkout callback only starts a status check. The billing server confirms activation.
- If you close checkout, use **Resume checkout** on that plan. After submitting a payment, wait for confirmation or tap **Refresh billing** to check its status. Do not pay again while confirmation is pending.
- Stores on development plans use the existing free switcher. Platform-managed accounts still require support for plan changes.

## Seller assistant and website preview

- Tap the robot to ask a question or pick a task. Choose **Show me where** for a guided step. Close the chat to clear the conversation.
- In **More → Settings → Seller assistant**, turn the bot on or off. This applies to your seller account across devices. You can always open **Guide me** yourself.
- In **Website**, tap **Preview** while editing. Pick a page and a device size or switch products. Tap the banner or product to edit it. **Back to editing** returns to your previous position. **Save draft** stores your changes privately, and **Publish** makes them visible to customers.

## Build from source

The supplied 1.4 archive builds on the 1.3 seller app and uses the same API as server commit edfdca6. The working tree also includes separate unreleased seller changes. Build that version with its matching API when testing those features.

Start in the client directory. Use Node 22 or later, JDK 21 and Android SDK 36 for Android. The project uses Swift Package Manager on iOS.

```sh
npm ci
cd mobile
npm ci
npm run sync
```

Run `npm run android` with ANDROID_HOME set to your SDK directory. The test APK is created under `android/app/build/outputs/apk/debug/`. The bundled icons are ready. The shared original is in `../branding/techvstore.png`. To regenerate the website and native icons, run `node ../branding/build.mjs` and `node assets.mjs` here with Sharp installed in the sibling server checkout.

For iPhone, install [the required Xcode tools](https://capacitorjs.com/docs/v8/getting-started/environment-setup) on a Mac. Then run `npm run ios` inside mobile. In Xcode select the App target and choose your Apple signing team under Signing & Capabilities. Confirm the bundle identifier com.techvstore.seller. Select a simulator or paired iPhone and run. For TestFlight, use an Apple Developer account to archive and distribute a signed build.

For another development deployment, set SELLER_API_URL to its HTTPS origin before building. Only public endpoints belong in the app. All Google client secrets, database credentials and payment credentials remain on the server. The existing Google callback stays on the API. The OS callback uses the registered techvstoreseller scheme and a single-use code. No JWT is passed through that URL.

## Verification

- In the backend repository run `RELEASE_TEST_PORT=27961 DOTENV_CONFIG_PATH=/dev/null node --test test/mobileSeller.test.js` with a disposable MongoDB replica set listening on that port.
- With the default release API URL compiled, run `RELEASE_TEST_PORT=27961 node smoke.mjs` from mobile. It runs the bundled UI in Chromium, intercepts traffic locally and creates a disposable store. Set SELLER_TEST_SERVER to the matching backend checkout if the server is not beside the client. Set CHROMIUM_PATH if your Playwright browser is installed outside its default location. Optional SELLER_SCREENSHOTS is a folder for sample screenshots.
- Run `RELEASE_TEST_PORT=27961 node billing-smoke.mjs` after the app build with the same disposable database. It checks both plans, cancellation, retry, duplicate taps and signed test webhook confirmation. The Android checkout bridge and provider responses are simulated.
- Run `./gradlew :app:testDebugUnitTest` from `mobile/android` for Android checkout options and activity result tests with a simulated provider.
- On a physical device check Google return and cancellation, back navigation, password sign-in, photo selection, keyboard layout, browser handoffs, order alert delivery and reconnection. Do not publish a debug-signed APK.

