// Decides whether a submitted product goes live immediately or waits for
// staff review. Verified approved admins (the store owner) go live at once;
// every other seller stays Pending until a reviewer approves the listing.
// Live status for an already-approved listing, from its stock.
export function approvedLiveStatus(stock: unknown) {
  return Number(stock) > 0 ? "Active" : "Out of Stock";
}

// Approved in review but never went live (status stuck at Pending, e.g.
// approved outside the app review flow). Home only lists status Active,
// so these look approved in Manage yet never show in the live listing.
export function isStuckApproved(p: { status?: string; reviewState?: string }) {
  return p.reviewState === "Approved" && p.status !== "Active" && p.status !== "Out of Stock";
}

export function productLiveState(isVerifiedAdmin: boolean, stock: unknown) {
  if (!isVerifiedAdmin) {
    return {
      status: "Pending",
      reviewState: "Pending",
      checksComplete: false,
    } as const;
  }
  return {
    status: Number(stock) > 0 ? "Active" : "Out of Stock",
    reviewState: "Approved",
    checksComplete: true,
  } as const;
}
