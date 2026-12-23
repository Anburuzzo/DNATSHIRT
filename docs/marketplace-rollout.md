# Marketplace preview

This change targets the mobile preview branch. It does not deploy hosting, change live Firebase rules, issue payments or start Android builds.

## Release order

1. Verify that the live rules still deny direct client reads and writes to the new market collections, protect productReviewers, and permit only reviewed listings in the storefront. The example product-review.rules is a historical fragment. Do not replace the live rules with that file.
2. Test the callable marketplace and the recordReview trigger against a staging Firebase project first. Confirm owner identity, Admin claim and verified email. Verify Cloud Functions deployment permissions and cost settings. Deploy only the selected functions after acceptance. Review history starts with the trigger deployment. A suspension blocks seller tools relying on adminBlocks. It does not delist existing inventory or revoke sessions on other services.
3. Copy web-admin/product-reviews into the existing Firebase Hosting public output. Add a navigation link to /product-reviews/ for reviewers. Preserve existing rewrites and the rest of the site. The page loads same-site Firebase Hosting configuration and uses Firebase email sign-in or the same default Auth session. Do not deploy this folder alone as the whole site. Confirm sign-in, reviewer permissions and mobile layout in a Hosting preview.
4. Confirm Cloudinary moderation, photo retention and Firebase access policies before accepting real images. Do not upload seller identity documents to the public product-photo preset.
5. Test account switching, draft recovery, photo moderation, multi-size checkout, device storage, PDF receipts, CSV sharing, customer support and two simultaneous cancellation attempts. A placed COD order must have Pending payment status and a matching sellerId for cancellation. Confirm the payment backend does not already restore stock on that same transition. Keep paid cancellations in the existing refund process.
6. Prepare mobile testing only after explicit APK approval. The new screens require the new client. Build 2 does not include these changes.

## Boundaries

Prices and commission calculations use INR. The owner preview takes an entered rate and aggregates delivered totals for sellers with up to 500 orders. It neither moves funds nor stores a billing rate. The PDF is an ASCII order receipt, not a tax invoice. Stock watches are device-local in-app checks. Support refreshes on demand. Reports and queues have bounded result sets. The cart checks availability before checkout. Enforce these checks again atomically in the payment service.

The pending payment reminder records the payment reference after the gateway callback. It cannot reconcile payments when the app closes before callback. Payment webhook reconciliation, refunds, coupons affecting totals and subscriptions need the payment backend. Confirm rates, currency, refund rules, seller payout terms, tax invoice fields, private document storage and retention before enabling the remaining commercial features.

## Reproducible checks

Run the following in a clean checkout with dependencies installed. Use a disposable Firestore emulator with a demo project for the function tests.

```sh
npx tsc --noEmit
npx tsc --target es2020 --module commonjs --skipLibCheck --outDir .test-output src/services/inventory.ts src/services/receipt.ts
node tests/inventory.cjs
npm --prefix functions run lint
npm --prefix functions run build
firebase emulators:exec --project demo-dna --only firestore "node functions/test/market.cjs"
```
