# G Boss (DNATSHIRT)

G Boss is a t-shirt e-commerce app for Android, iOS, and web, built with
Expo / React Native and TypeScript. Customers can browse products, manage a
cart and wishlist, check out with Cash on Delivery or Razorpay (INR), track
orders, request returns, and write reviews. Store admins get product, order,
analytics, and store-management tools inside the same app.

## Features

- Email, Google, and Apple sign-in
- Product catalog with size-level stock, cart, and wishlist
- Checkout with saved addresses, COD, and Razorpay payments (INR)
- Order tracking, returns, and product reviews
- Push-notification token registration for order alerts
- Admin area: products, orders, analytics, settings, seller/store tools

## Tech stack

- **App:** Expo SDK 54, React Native 0.81, React 19, TypeScript, Expo Router
- **Backend:** Firebase (Auth, Firestore, Cloud Functions in `functions/`)
- **Images:** Cloudinary uploads (see `src/services/cloudinary.ts`)
- **Payments:** Razorpay, with order creation/saving handled by a separate
  payment backend (not in this repo). The Razorpay key secret must only ever
  live on that backend — never in this app or repo.

## Getting started

```bash
npm install
cp .env.example .env   # then fill in your own values
npx expo start
```

Environment variables are listed by name in `.env.example`
(`EXPO_PUBLIC_RAZORPAY_KEY_ID`, Google client ids, EAS project id, optional
iOS bundle id). `EXPO_PUBLIC_*` values are embedded in the app bundle, so
only public-safe values belong there.

> **Security:** never commit a real `.env` file. It is gitignored; keep it
> that way. For EAS builds, set values as EAS environment variables/secrets.

## Scripts

| Command | What it does |
| --- | --- |
| `npm start` | Start the Expo dev server |
| `npm run android` / `npm run ios` / `npm run web` | Run on a platform |
| `npm run lint` | Lint with the Expo ESLint config |
| `npm run typecheck` | TypeScript check (`tsc --noEmit`) |
| `npm test` | Compile inventory/receipt services and run `tests/` checks |

CI (`.github/workflows/ci.yml`) runs lint, typecheck, and tests on every
push and pull request.

## Project structure

- `app/` — screens and navigation (Expo Router file-based routing)
- `src/` — components, context providers, services, config, types, utils
- `functions/` — Firebase Cloud Functions (own `package.json`)
- `tests/` — Node test scripts run by `npm test`
- `docs/` — rollout and review notes (marketplace, login, product review)
- `web-admin/` — small web admin surface

## Builds and release

EAS profiles are defined in `eas.json`:

```bash
eas build --profile preview --platform android     # internal APK
eas build --profile production --platform android  # Play Store app bundle
```

Run `eas init` once to link the EAS project, and set the `EXPO_PUBLIC_*`
values as EAS environment variables before building. A manual GitHub Actions
workflow (`.github/workflows/android-apk.yml`) also builds a preview APK.

## Notes for contributors

- Currency is INR everywhere (prices, checkout, settings).
- Prices are never trusted from the client: order saving sends only product
  id, size, and quantity, and the backend re-prices.
- See `docs/marketplace-rollout.md` before deploying Functions, Firestore
  rules, or marketplace features — several rollout steps are still pending.
