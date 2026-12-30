Mount <SellerProductReviews db={db} auth={auth} key={user.uid} /> in both existing owner and enabled product reviewer routes. Unmount on sign-out or revocation. Preserve existing theme and route guards. Include src/types/Product.ts at the same relative path. Use the existing Firebase project and products rules. Do not grant support-only staff reviewer access.

Tabs show the latest state of products, not past submissions. The seller-facing reviewNote is stored on rejected listings. The checklist runs in the interface. Firestore rules enforce reviewer membership and decision fields. Verify role denial, concurrent reviews, rejection visibility and resubmission in staging before release.

From the repository root with React, Firebase, TypeScript and React types installed, run in a temporary checkout

    npx tsc --strict --skipLibCheck --jsx react-jsx --module nodenext --target es2022 integrations/web-admin/SellerProductReviews.tsx && node integrations/web-admin/reviews.test.cjs
