# TechVStore Seller web app

## Install

Visit [Install TechVStore Seller](https://techvstore.vercel.app/dashboard/install) in a phone browser. Installation works before sign-in. You can also install from Overview or Settings after you create a store.

- On Android, choose **Install app** in Chrome. If Chrome offers a manual install, use its **Install app** or **Add to Home screen** menu.
- On iPhone, open the dashboard in Safari, tap **Share → Add to Home Screen**, keep **Open as Web App** enabled if shown, then tap **Add**. Open the icon and sign in if asked. [Apple supports Home Screen Web Push from iOS 16.4](https://webkit.org/blog/13878/web-push-for-web-apps-on-ios-and-ipados/).
- Choose **Enable alerts** and allow notifications. To stop phone alerts on that device, go to **Settings → Turn off alerts**. Blocked permissions must be changed in browser or phone settings.
- The existing seven-day seller session survives closing and reopening the app while valid. Sign-out removes that device’s alert binding. Sign in again and enable alerts after signing out or session expiry.

The web app checks for updates on launch, when returning to the foreground and hourly while visible. New code loads on the next open or when the seller chooses **Reload**. No forced reload interrupts edits. Offline launches show a retry screen. Store details, API responses and orders are never cached by the service worker.

## Server setup

1. Use Node 24 and install the server dependencies with `npm ci`. Run `npm run push:keys` in `server/` for local development. The script creates `.env.webpush.local` with file mode 0600, leaves any existing file alone and prints no keys. Restart the development API with `NODE_ENV=development` or the existing local preview command.
2. For a hosted release, generate a separate key pair in a private, clean checkout using the same command. Set `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` and `VAPID_SUBJECT` (a monitored mailto address or HTTPS URL) on the API service. Keep these stable across releases. Never put the private key in Vite, a public build or Git. Only the public key is returned to a signed-in store owner.
3. Deploy the API first. Use the existing HTTPS platform origin for `CLIENT_BASE_URL`. Build the web client using `npm run build:storefront` and the normal API origin. Serve `/seller-sw.js`, `/seller.webmanifest` and both icon PNGs directly. Keep the dashboard HTML and worker revalidating.
4. Verify on physical phones by closing the installed app, placing one test order in a disposable store and tapping the alert. Check the order matches and another store receives nothing. Repeat after disabling alerts. Use HTTPS for phones. An ordinary LAN HTTP address is insufficient.

Web Push is opt-in and uses the browser’s push service. No Firebase project, paid store listing or native rebuild is required. The server sends an order reference, installation identifier and test flag after an order commits. Push delivery is best effort and expires after an hour. While the dashboard is open, the shared seller inbox handles in-app alerts if phone alerts are off. The Orders page remains the source of truth.

## Local verification

Use only a disposable MongoDB replica set and local loopback servers. The test creates its own database and removes it afterward. It never contacts a push provider. From `client/`, with Playwright Chromium installed and the temporary database port exported as `RELEASE_TEST_PORT`, run

```sh
VITE_BASE_URL=http://127.0.0.1:27972 npm run build:storefront
node scripts/release/seller-pwa.mjs
```

The browser test uses ports 27972 and 27973, emulates phone layouts, installation events, push permissions and notifications, and runs real authentication, subscription APIs, order persistence and service worker handlers. To run the focused server tests, use `node --test test/sellerPush.test.js` from `server/` with the same database port.
