// Decides whether a submitted product goes live immediately or waits for
// staff review. Verified approved admins (the store owner) go live at once;
// every other seller stays Pending until a reviewer approves the listing.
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
