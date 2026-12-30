// Run from the repo root using node tests/staff-management.cjs.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const ts = require("typescript");
const rows = new Map();
const now = {toDate: () => new Date()};
let serial = 0;
function snap(path) {
  const value = rows.get(path);
  return {id: path.split("/")[1], exists: !!value, get: k => value?.[k]};
}
const db = {
  collection(name) {
    return {
      doc(id = "event" + serial++) {
        const path = name + "/" + id;
        return {path, get: async () => snap(path), set: v => rows.set(path, v)};
      },
      select() { return this; }, where() { return this; }, orderBy() { return this; },
      async get() {
        return {docs: [...rows.keys()].filter(p => p.startsWith(name + "/")).map(snap)};
      },
    };
  },
  runTransaction: fn => fn({
    get: ref => ref.get(), create: (ref, data) => rows.set(ref.path, data),
    set: (ref, data) => rows.set(ref.path, data),
    update: (ref, patch) => rows.set(ref.path, {...rows.get(ref.path), ...patch}),
  }),
};
const user = {uid: "staff", email: "staff@example.org", emailVerified: true,
  metadata: {lastSignInTime: "2026-12-01T00:00:00Z"}};
const mocks = {
  "firebase-admin/app": {initializeApp() {}},
  "firebase-admin/auth": {getAuth: () => ({
    getUserByEmail: async () => user, getUsers: async () => ({users: [user]}),
  })},
  "firebase-admin/firestore": {getFirestore: () => db, FieldValue: {serverTimestamp: () => now}},
  "firebase-functions": {setGlobalOptions() {}},
  "firebase-functions/v2/https": {onCall: fn => fn, HttpsError: Error},
  "firebase-functions/v2/firestore": {onDocumentCreated: (_, fn) => fn},
  "./activity": {}, "./market": {}, "./orderAlerts": {}, "./arrivals": {},
};
function load(file) {
  const out = {};
  const code = ts.transpileModule(fs.readFileSync(file, "utf8"), {
    compilerOptions: {module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022},
  }).outputText;
  new Function("exports", "require", code)(out, name => mocks[name] || require(name));
  return out;
}
mocks["./team"] = load("functions/src/team.ts");
const {staffManagement, recordStaffReply} = load("functions/src/index.ts");
const src = fs.readFileSync("functions/src/index.ts", "utf8");
const owner = {uid: src.match(/request.auth.uid !== "([^"]+)"/)[1],
  token: {admin: true, email_verified: true, email: src.match(/bootstrapAdminEmail = "([^"]+)"/)[1]}};
const call = (data, auth = owner) => staffManagement({data, auth});
(async () => {
  const grant = {action: "support", enabled: true, email: user.email};
  await assert.rejects(call(grant, null));
  await assert.rejects(call({action: "list"}, {...owner, uid: "seller"}));
  await assert.rejects(call(grant, {...owner, token: {...owner.token, admin: false}}));
  await assert.rejects(call({...grant, uid: "stale"}));
  user.emailVerified = false;
  await assert.rejects(call(grant));
  user.emailVerified = true;
  rows.set("adminBlocks/staff", {});
  await assert.rejects(call(grant));
  rows.clear();
  rows.set("staffAccess/staff", {role: "manager", enabled: true});
  await assert.rejects(call(grant));
  assert.equal(rows.get("staffAccess/staff").role, "manager");
  rows.clear();
  await call(grant);
  await call({...grant, action: "reviewer"});
  assert.deepEqual(rows.get("staffAccess/staff").permissions, {support: true});
  await call({...grant, uid: "staff", enabled: false});
  assert.equal(rows.get("staffAccess/staff").enabled, false);
  assert.equal(rows.get("productReviewers/staff").enabled, true);
  rows.set("marketActivity/decision", {action: "Approved", actor: "staff", target: "p", at: now});
  const event = {params: {seller: "s"}, data: {ref: {path: "s/messages/m"}, createTime: now,
    get: k => ({senderRole: "team", senderId: "staff", text: "private"})[k]}};
  await recordStaffReply(event);
  await recordStaffReply(event);
  const [member] = await call({action: "list"});
  assert.equal(member.activity.today, 2);
  assert.equal(member.activity.approved, 1);
  assert.equal(member.activity.replies, 1);
  assert.equal(member.lastLogin, user.metadata.lastSignInTime);
  assert.ok(!JSON.stringify(member).includes("private"));
  rows.set("adminBlocks/" + owner.uid, {});
  await assert.rejects(call({action: "list"}));
  console.log("Staff permissions, role isolation, activity and login checks passed");
})().catch(e => {console.error(e); process.exitCode = 1;});
