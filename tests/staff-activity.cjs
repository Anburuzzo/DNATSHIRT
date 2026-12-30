const assert = require("node:assert/strict");
const ts = require("typescript");
const fs = require("node:fs");
const rows = new Map();
const db = {
  collection: area => ({doc: key => {
    const path = area + "/" + key;
    return {path, set: async v => rows.set(path, v)};
  }}),
  runTransaction: cb => cb({
    get: async ref => ({exists: rows.has(ref.path), get: field => rows.get(ref.path)?.[field]}),
    update: (ref, v) => rows.set(ref.path, {...rows.get(ref.path), ...v}),
    create: (ref, v) => rows.set(ref.path, v),
  }),
};
const mocks = {
  "firebase-admin/firestore": {getFirestore: () => db, Timestamp: {fromMillis: x => x, fromDate: x => x},
    FieldValue: {serverTimestamp: () => "server"}},
  "firebase-functions/v2/https": {onCall: fn => fn, HttpsError: Error},
  "firebase-functions/v2/firestore": {onDocumentWrittenWithAuthContext: (_,fn) => fn},
};
function load(path) {
  const out = {};
  const {outputText} = ts.transpileModule(fs.readFileSync(path, "utf8"), {
    compilerOptions: {module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022},
  });
  new Function("exports", "require", outputText)(out, key => mocks[key] || require(key));
  return out;
}
const {staffSession, auditCoupons, auditSettings} = load("functions/src/activity.ts");
const {reviewNavigation, sidebarState} = load("integrations/web-admin/sessionAndNavigation.ts");
(async () => {
  const auth = {uid: "staff", token: {auth_time: 1000}};
  const login = {auth, data: {action: "login", uid: "other"}};
  await assert.rejects(staffSession({data: login.data}));
  await staffSession(login);
  assert.equal(rows.size, 0);
  rows.set("productReviewers/staff", {enabled: true});
  await staffSession(login);
  await staffSession(login);
  await staffSession({auth, data: {action: "logout"}});
  await staffSession(login);
  assert.equal(rows.size, 2);
  assert.deepEqual([...rows.values()][1], {uid: "staff", loginAt: 1000000, logoutAt: "server"});
  const event = {id: "a", time: new Date().toISOString(), params: {id: "PRIVATE_CODE"},
    authType: "service_account", authId: "server",
    data: {before: {data: () => ({active: false})}, after: {data: () => ({active: true, code: "PRIVATE_CODE"})}}};
  await auditCoupons(event);
  await auditCoupons(event);
  assert.equal(rows.size, 3);
  const coupon = [...rows.values()][2];
  assert.equal(coupon.actor, null);
  assert.ok(!JSON.stringify(coupon).includes("PRIVATE_CODE"));
  assert.deepEqual(coupon.details, ["active: false → true"]);
  await auditSettings({...event, id: "b", authType: "unknown", authId: "staff", data: {
    before: {data: () => ({phone: "private", shippingCharge: 20})},
    after: {data: () => ({phone: "other", shippingCharge: 50})},
  }});
  const change = [...rows.values()][3];
  assert.equal(change.actor, "staff");
  assert.deepEqual(change.details, ["phone", "shippingCharge: 20 → 50"]);
  const menu = reviewNavigation([
    {label: "Settings", href: "/settings/"}, {label: "settings", href: "/settings"},
    {label: "Coupons", href: "/coupons"}, {label: "Coupons", href: "/coupons?tab=new"},
  ]);
  assert.equal(menu.visible.length, 3);
  assert.equal(menu.duplicates.length, 1);
  assert.equal(menu.review[0][0], "coupons");
  console.log("Session, audit privacy, idempotency and navigation checks passed");
})().catch(error => {console.error(error); process.exitCode = 1;});
const links = ["Products","Coupons","Payments","Settings"].map(label => ({label,href:"/"+label.toLowerCase()}));
const sidebar = path => sidebarState(links, links.slice(0,2).map(x=>({...x})), [{...links[2]}], path);
assert.deepEqual(sidebar("/payments").main,[links[3]]);
assert.equal(sidebar("/payments/?page=1").active.label,"Payments");
assert.equal(sidebar("/settings").active.label,"Settings");
assert.equal(sidebar("/payments-old").active, undefined);
assert.equal(sidebar("/products/42").active.label,"Products");
assert.equal(sidebarState([{label:"Settings",href:"/payments"}],[],[links[2]],"/payments").active.label,"Payments");
