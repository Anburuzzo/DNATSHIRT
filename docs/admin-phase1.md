# Admin release checks

1. Compare the deployed Firestore rules with this revision and preserve unrelated production changes. Test merged rules in staging before publishing. Release the rules before distributing the mobile update. The app needs a server-confirmed read of the signed-in admin’s own adminBlocks document. A denied read or offline cache keeps seller tools hidden.
2. Verify the owner can open Settings and a seller cannot, including via direct navigation. Check the seller can only manage their own products and assigned orders. Block the seller in staging and confirm access is withdrawn during the session. Confirm customer purchases and reviewer access still work independently.
3. Advance a test order through Placed → Packed → Shipped → Out For Delivery → Delivered. Confirm skips and reversals fail in both admin clients. Confirm cancellations only from Placed restore stock once. Check compatibility of the web admin before rolling out stricter order rules.
4. Compare the dashboard, analytics and seller report for the same scope. Only Delivered orders count. Existing date grouping uses order creation time.
5. Run npm test and npm run typecheck with project dependencies installed. Verify the mobile screens on a test device. No APK build is required for the local logic checks.
