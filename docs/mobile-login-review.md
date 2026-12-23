# Mobile sign-in and screen review

Reviewed 26 Expo screen files and their navigation layouts statically. Device checks below remain open. The existing APK does not include this change.

## Provider setup

- Firebase project dnatshirt-dd769 lists Email, Google and Apple as enabled. The public Google web OAuth ID is the default audience. EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID can override it. Never provide secrets in public environment variables.
- Android production package com.anburuzzo.Dnatshirt is registered. Register the SHA-1 fingerprint of the actual release signing certificate, including Play App Signing for Play distribution. For a separately signed preview, register com.anburuzzo.Dnatshirt.preview with its own signing fingerprint. Avoid trusting a shared debug key for production.
- iOS uses com.anburuzzo.dnatshirt. Verify the Apple Developer team and Sign in with Apple entitlement on the matching App ID and provisioning profile. Set EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID from the iOS client for that bundle to enable Google on iOS. The Expo plugin derives its URL scheme. Apple sign-in is native iOS only.
- A native build is required after configuration. Keep APK generation manual. Verify Google and Apple success, cancellation, wrong account, relaunch, sign out, and existing email credentials. Verify the UID and existing orders after login. No automatic merging by email.

## Screen checks and recommendations

| Screens | Finding or device test |
| --- | --- |
| Splash, login, signup, forgot password | Check keyboard visibility, password reset and startup after session expiry. Email and admin claim checks remain in place. |
| Home, product, wishlist, cart | Test guest access against live product read permissions. Guest wishlist is temporary. Check sign-in from a selected size and consider restoring the product after login. |
| Profile, addresses, notifications | Verify sign-out on a shared phone and private deep links. Confirm no prior user's alerts or addresses remain. |
| Checkout, store settings | Settings defaults to AED while checkout validates INR. Confirm a single store currency before changing any payment logic. Show address load failures and retry in checkout. |
| My Orders, tracking, returns | Preserve the tracking timeline and icon row. Order loading errors can look like empty history. Add retry and iOS PDF sharing. |
| Admin home, access requests, product reviews | Test seller, reviewer and owner permissions separately. Check stale review submissions after product edits. |
| Add, edit, manage products | Verify draft recovery, failed uploads and per-size inventory on a small screen. |
| Admin orders, analytics, seller report | Compare delivered totals for the same date range. Check failed queries and large lists. |
| Store tools | Marketplace callable deployment is pending. Verify chat, ratings and moderation before release. |
