import {manageTeam} from "./team";
/**
 * Import function triggers from their respective submodules:
 *
 * import {onCall} from "firebase-functions/v2/https";
 * import {onDocumentWritten} from "firebase-functions/v2/firestore";
 *
 * See a full list of supported triggers at https://firebase.google.com/docs/functions
 */

import {setGlobalOptions} from "firebase-functions";
import {initializeApp} from "firebase-admin/app";
import {getAuth} from "firebase-admin/auth";
import {FieldValue, getFirestore} from "firebase-admin/firestore";
import {
  CallableRequest,
  HttpsError,
  onCall,
} from "firebase-functions/v2/https";
// import {onRequest} from "firebase-functions/https";
// import * as logger from "firebase-functions/logger";

// Start writing functions
// https://firebase.google.com/docs/functions/typescript

// For cost control, you can set the maximum number of containers that can be
// running at the same time. This helps mitigate the impact of unexpected
// traffic spikes by instead downgrading performance. This limit is a
// per-function limit. You can override the limit for each function using the
// `maxInstances` option in the function's options, e.g.
// `onRequest({ maxInstances: 5 }, (req, res) => { ... })`.
// NOTE: setGlobalOptions does not apply to functions using the v1 API. V1
// functions should each use functions.runWith({ maxInstances: 10 }) instead.
// In the v1 API, each function can only serve one request per container, so
// this will be the maximum concurrent request count.
setGlobalOptions({maxInstances: 10});

initializeApp();

const db = getFirestore();
const bootstrapAdminEmail = "anbu9767@gmail.com";

const requireAdmin = (request: CallableRequest<unknown>) => {
  if (!request.auth) {
    throw new HttpsError("unauthenticated", "Sign in first.");
  }
  const verified = request.auth.token.email_verified === true;
  const isBootstrapAdmin = request.auth.token.email?.toLowerCase() ===
    bootstrapAdminEmail;
  const isApprovedAdmin = request.auth.token.admin === true;
  if (!verified || !isBootstrapAdmin || !isApprovedAdmin ||
      request.auth.uid !== "csZYq2Qf9Nf5RihzR4VABKl6MQb2") {
    throw new HttpsError("permission-denied", "Admin approval is required.");
  }
  return request.auth.uid as string;
};

export const requestAdminAccess = onCall(async (request) => {
  if (!request.auth) {
    throw new HttpsError(
      "unauthenticated",
      "Sign in to request admin access.",
    );
  }
  const email = String(request.auth.token.email || "").trim().toLowerCase();
  if (!email) {
    throw new HttpsError(
      "failed-precondition",
      "Add an email address to your account first.",
    );
  }

  const uid = request.auth.uid;
  const requestRef = db.collection("adminRequests").doc(uid);
  const existing = await requestRef.get();
  if (existing.data()?.status === "approved") {
    return {status: "approved"};
  }
  await requestRef.set({
    uid,
    email,
    emailVerified: request.auth.token.email_verified === true,
    status: "pending",
    createdAt: existing.data()?.createdAt || FieldValue.serverTimestamp(),
    updatedAt: FieldValue.serverTimestamp(),
  }, {merge: true});
  return {status: "pending"};
});

export const listAdminRequests = onCall(async (request) => {
  requireAdmin(request);
  const snapshot = await db.collection("adminRequests")
    .where("status", "==", "pending")
    .get();
  const requests = await Promise.all(
    snapshot.docs.map(async (item) => {
      const data = item.data();
      const targetUser = await getAuth().getUser(item.id).catch(() => null);
      return {
        uid: item.id,
        email: data.email || "",
        emailVerified: targetUser?.emailVerified === true,
        status: data.status,
        createdAt: data.createdAt?.toDate?.().toISOString?.() || null,
      };
    }),
  );
  requests.sort((a, b) => (b.createdAt || "").localeCompare(a.createdAt || ""));
  return {requests};
});

export const reviewAdminRequest = onCall(async (request) => {
  const reviewerUid = requireAdmin(request);
  const uid = String(request.data?.uid || "");
  const decision = request.data?.decision;
  if (!uid || (decision !== "approve" && decision !== "reject")) {
    throw new HttpsError(
      "invalid-argument",
      "Choose a valid request and decision.",
    );
  }
  if (uid === reviewerUid) {
    throw new HttpsError(
      "failed-precondition",
      "You cannot review your own admin request.",
    );
  }

  const requestRef = db.collection("adminRequests").doc(uid);
  const requestSnapshot = await requestRef.get();
  if (!requestSnapshot.exists || requestSnapshot.data()?.status !== "pending") {
    throw new HttpsError(
      "not-found",
      "This admin request is no longer pending.",
    );
  }

  const targetUser = await getAuth().getUser(uid);
  if (decision === "approve" && !targetUser.emailVerified) {
    throw new HttpsError(
      "failed-precondition",
      "The user must verify their email before approval.",
    );
  }

  const customClaims = {...(targetUser.customClaims || {})};
  if (decision === "approve") customClaims.admin = true;
  else delete customClaims.admin;
  await getAuth().setCustomUserClaims(uid, customClaims);
  await requestRef.set({
    status: decision === "approve" ? "approved" : "rejected",
    reviewedBy: reviewerUid,
    reviewedAt: FieldValue.serverTimestamp(),
    updatedAt: FieldValue.serverTimestamp(),
  }, {merge: true});

  return {status: decision === "approve" ? "approved" : "rejected"};
});

// export const helloWorld = onRequest((request, response) => {
//   logger.info("Hello logs!", {structuredData: true});
//   response.send("Hello from Firebase!");
// });
export {marketplace, recordReview} from "./market";

export {orderAlerts} from "./orderAlerts";

export {newArrivals} from "./arrivals";

export {recordStaffReply} from "./team";
export const staffManagement = onCall(async (request) => {
  const owner = requireAdmin(request);
  return manageTeam(owner, request.data || {});
});

export {staffSession, auditCoupons, auditSettings, auditOrders, auditProducts}
  from "./activity";

export const checkoutOffers = onCall(async (request) => {
  if (!request.auth) {
    throw new HttpsError("unauthenticated", "Sign in to see offers.");
  }
  const snapshot = await getFirestore().collection("coupons")
    .where("showAtCheckout", "==", true).get();
  const codes = new Set<string>();
  for (const doc of snapshot.docs) {
    const c = doc.data();
    if (c.active !== true || c.showAtCheckout !== true) continue;
    const expiry = c.expiresAt;
    if (expiry != null) {
      const end = typeof expiry.toMillis === "function" ?
        expiry.toMillis() : new Date(expiry).getTime();
      if (!Number.isFinite(end) || end <= Date.now()) continue;
    }
    const raw = c.code ?? doc.id;
    if (typeof raw !== "string") continue;
    const code = raw.trim().toUpperCase().replace(/\s+/g, "");
    if (code) codes.add(code);
  }
  return {codes: [...codes]};
});
