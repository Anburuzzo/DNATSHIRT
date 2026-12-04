export type AccountType = "customer" | "admin";

const APPROVED_ADMIN_EMAILS = ["anbu9767@gmail.com"];

export const isApprovedAdminEmail = (email?: string | null) =>
  APPROVED_ADMIN_EMAILS.includes((email || "").trim().toLowerCase());
