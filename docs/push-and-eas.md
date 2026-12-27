# Push notifications + EAS project ID

Push order alerts need an EAS project ID. Without it the app hides the
"order alerts" toggle and no push token is issued (nothing breaks).

## One-time setup (owner, on your laptop)

1. `npm install -g eas-cli` then `eas login` (your Expo account).
2. In this repo: `eas init` — this creates the EAS project and prints a
   project ID. Do not paste any secret/token in chat; the project ID itself
   is not a secret.
3. Add it at build time as `EXPO_PUBLIC_EAS_PROJECT_ID`:
   - Local `.env`: `EXPO_PUBLIC_EAS_PROJECT_ID=<project-id>` (never commit `.env`)
   - GitHub Actions: repo Settings > Secrets and variables > Actions >
     secret `EXPO_PUBLIC_EAS_PROJECT_ID`, and pass it in the APK workflow env
     (same place as the Razorpay key fix in docs/razorpay-key-fix.md).
4. Build a new APK — public Expo vars are baked in at build time, so an old
   APK never gains push.
5. Deploy the updated Cloud Function so notifications say "DNA" and carry
   the order ID: `firebase deploy --only functions:orderAlerts`
   (from the functions setup; merging this PR does not deploy it).

## How it works

- App: Profile/order alerts toggle registers the Expo push token
  (`orderPushDevices` via the marketplace function).
- Function `orderAlerts`: on order status change sends title "DNA",
  body with the new status, and `data: {type:"order", orderId}`.
- App tap handler (`PushNotificationHandler`): opens `/tracking/<orderId>`,
  including when the app was closed.
