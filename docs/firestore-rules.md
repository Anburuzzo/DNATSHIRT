# Firestore rules — proposed correction (NOT deployed)

`firestore.rules` in repo root is a proposed replacement for the live rules
(project `dnatshirt-dd769`, read from Firebase Console 2026-12-25).
**Nothing is deployed by merging this PR.** Anbu must review, diff against
the live console rules, test, then publish.

> Caveat: this file was reconstructed from the live-rules analysis plus
> app/backend code. Before publishing, diff it against the exact live text
> in Firebase Console → Firestore → Rules, especially collections the
> web-admin/backend may use that the mobile app does not
> (sellerConversations, staffAccess, chatRooms, subscribers, etc.).

## What changes vs live rules

1. **Products no longer world-readable.** Public reads only live products
   (`Active`/`Out of Stock` + `reviewState == Approved`; legacy docs without
   `reviewState` treated as approved). Pending/rejected seller listings and
   `sellerEmail` are visible only to the owning seller, admin claim, owner,
   and enabled `productReviewers`.
2. **Seller product writes work client-side.** Any signed-in seller can
   create/edit their own product only as a Pending submission
   (`status/reviewState = Pending`, new `submissionId`, no review fields) —
   matching `productService.submission()`. The verified store owner can
   create/edit live (Approved) as the app does today. Reviewers can decide
   Pending listings (approve → Active/Out of Stock, reject/changes with a
   note); only the owner can decide their own listing.
3. **`productReviewers` rule added** (was default-denied, breaking staff
   review membership reads): get own doc, list admin/owner, write owner only.
4. **Orders: client create denied.** Real orders are created by the payment
   backend (Admin SDK bypasses rules) for both COD and online. This removes
   forged-order creation. Admin/owner update limited to status flow fields
   (`status`, `updatedAt`, milestone timestamps, `stockRestored`) with the
   app's exact status values (Placed/Packed/Shipped/Out For Delivery/
   Delivered/Cancelled). Admin cancel stock-restore on products allowed as
   stock-fields-only update.
5. **Payments: client write denied** (backend-only), read own/admin.
6. **Audit logs: client write denied** (app does not write them).
7. **Public forms validated**: subscribers/contactMessages/feedback create
   requires bounded fields/sizes and server `createdAt`; no public read.
8. **Coupons admin-only**: backend quotes coupons server-side, so signed-in
   users no longer can read all coupon codes.
9. Kept/restored from live rules (collection-by-collection check
   2026-12-25): default deny, admin claim + `adminBlocks` (get store-owner
   only, write denied), `isStoreOwner`/`canHandleSellerChat` helpers,
   sellerConversations + messages with live validation, staffAccess
   (get own/store-owner, list store-owner, write denied),
   users/carts/wishlists/addresses own-only, reviews public read +
   validated create (rating 1-5), supportTickets own/admin (status-only
   user update), chatRooms participants, sellerProfiles (public read,
   admin-own write), sellerProducts (public read kept from live — see
   risk below), sellerOrders (admin-seller read/status update, signed-in
   create with string sellerId, as live), analytics admin-only, and
   inventory/shippingZones/taxRates/currencies/languages/pages/faqs/
   testimonials/blogPosts public read + admin write.
   settings/banners/categories public read + admin write.

## Risks / check before deploy

- Legacy products with `status = Active` but `reviewState` other than
  Approved (or missing `stock`) may disappear from public queries or break
  the home list query. Check product docs first.
- If sellers currently rely on an `admin` custom claim for product writes,
  the new seller path still works (signed-in + own Pending submission).
- If store-tools grants reviewer access through the backend, owner-write on
  `productReviewers` is harmless; if client-side as another admin, it will
  need owner account.
- Web-admin or support flows using collections not listed here will hit
  default deny — diff against live rules first.
- `sellerProducts` public read was kept from live rules (not restricted
  like `/products`) because its document shape/status fields are
  unconfirmed; if it holds non-live listings, restrict it the same way.
- `sellerOrders` signed-in create was kept from live rules; confirm the
  backend does not already create these, then consider denying client
  create like `/orders`.
- Rules syntax was NOT emulator-validated (no Firebase emulator run);
  validate in the console Rules Playground / emulator before publish,
  and diff the exact live text before publishing.

## Deploy (Anbu, after review)

Option A — Firebase CLI:

```bash
firebase deploy --only firestore:rules --project dnatshirt-dd769
```

Option B — paste `firestore.rules` into Firebase Console → Firestore
Database → Rules → Publish. Keep a copy of the old rules to roll back.

Storage: no bucket exists (Spark plan) and the app uses Cloudinary, so no
`storage.rules` yet.

## Test checklist (emulator or after publish, test accounts)

- [ ] Guest sees live products; Pending product not readable/queryable.
- [ ] Seller (Santhiya) adds product → Pending; edits → back to Pending.
- [ ] Owner adds product → live immediately; approves own Pending product.
- [ ] Staff reviewer sees Pending queue and can approve/reject; non-reviewer cannot.
- [ ] COD + test online order still place (backend), order appears for customer/seller/admin.
- [ ] Admin changes status Placed→Packed→Shipped→Out For Delivery→Delivered; cancel restores stock.
- [ ] Client cannot create order/payment/auditLog docs directly.
- [ ] Coupon checkout still quotes via backend.
- [ ] Contact/feedback/subscribe forms still submit if used.
