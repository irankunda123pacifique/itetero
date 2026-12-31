# ITETERO push notifications — Cloudflare Worker

The Worker source is `itetero-notifications.js`. It sends Firebase Cloud Messaging HTTP v1 notifications for authenticated chat messages, published announcements, new events and gallery uploads.

## Configure the existing Worker

Worker URL: `https://itetero-notifications.paccy322.workers.dev/`

1. Open Cloudflare Dashboard → Workers & Pages → `itetero-notifications` → Edit code.
2. Replace the Worker code with the complete contents of `cloudflare/itetero-notifications.js`.
3. Open Settings → Variables and Secrets.
4. Keep the existing **secret** named `FIREBASE_SERVICE_ACCOUNT`. Do not paste its value into source code or GitHub.
5. Add a production text variable named `FIREBASE_API_KEY`. Its value is the `apiKey` from `public/js/firebase-config.js` in this repository. This Firebase web API key is public configuration; the service-account private key remains secret.
6. Save and deploy the Worker.

The Worker checks Firebase Authentication ID tokens, verifies that the sender created the referenced chat message or announcement, reads recipient device tokens from Firestore, and sends FCM notifications. It does not expose device tokens to the browser.

## Test

- Sign in to ITETERO on two different devices/accounts.
- On each recipient device, open Settings and enable notifications; accept the device/browser permission prompt.
- Send a message from one account to the other. The sender should not receive a push for their own message.
- Publish an announcement and verify that only members matching its audience are targeted.

A successful HTTP response reports `sent`, `failed`, and `recipients`. A zero `sent` result can simply mean that no recipient device has registered a push token yet.

## Notes

- The Firebase Cloud Messaging API (HTTP v1) must be enabled for project `itetero-ffc1d`.
- The service account stored in `FIREBASE_SERVICE_ACCOUNT` must have permission to send FCM messages and read the Firestore recipient/token documents.
- The application integration is in `public/js/utils/push-notifications.js`, `public/js/modules/chat.js`, and `public/js/modules/announcements.js`.
