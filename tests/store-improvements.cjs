// Run from repository root with node tests/store-improvements.cjs
const ts = require("typescript"),
  fs = require("node:fs"),
  assert = require("node:assert/strict");
function load(path, mocks) {
  const code = ts.transpileModule(fs.readFileSync(path, "utf8"), {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
      jsx: ts.JsxEmit.ReactJSX,
    },
  }).outputText;
  const out = {};
  new Function("exports", "require", code)(
    out,
    (name) => mocks[name] || require(name),
  );
  return out;
}
async function wishlist() {
  let uid = "A",
    pos = 0,
    state = [],
    effect,
    last;
  const disk = new Map();
  const api = load("src/context/WishlistContext.tsx", {
    "react/jsx-runtime": { jsx: (_, props) => props.value },
    react: {
      createContext: () => ({}),
      useContext: () => ({ user: uid ? { uid } : null }),
      useState: (init) => {
        const k = pos++;
        if (!(k in state)) state[k] = init;
        return [
          state[k],
          (v) => (state[k] = typeof v === "function" ? v(state[k]) : v),
        ];
      },
      useRef: (v) => (state[pos++] ??= { current: v }),
      useEffect: (fn, [key]) => {
        if (last !== key) {
          effect = fn;
          last = key;
        }
      },
    },
    "react-native": {},
    "../components/PremiumDialog": { showPremiumAlert: () => assert.fail() },
    "./AuthContext": {},
    "@react-native-async-storage/async-storage": {
      default: {
        getItem: (k) => disk.get(k),
        setItem: async (k, v) => {
          disk.set(k, v);
        },
      },
    },
  });
  function render() {
    pos = 0;
    return api.default({});
  }
  async function mount(id) {
    uid = id;
    assert.equal(render().wishlistCount, 0);
    effect();
    await new Promise(setImmediate);
    return render();
  }
  const a = await mount("A");
  a.toggleWishlist({ id: "1" });
  a.toggleWishlist({ id: "2" });
  a.toggleWishlist({ id: "1" });
  assert.equal((await mount("B")).wishlistCount, 0);
  assert.deepEqual((await mount("A")).wishlistItems, [{ id: "2" }]);
  const guest = await mount(null);
  guest.toggleWishlist({ id: "3" });
  assert.equal(disk.size, 1);
}
async function business() {
  const rows = new Map();
  const snap = (k) => ({
    data: () => rows.get(k),
    get: (n) => rows.get(k)?.[n],
    exists: rows.has(k),
  });
  const db = {
    collection: (c) => ({
      doc: (id = "v1") => ({
        id,
        key: c + "/" + id,
        get: async () => snap(c + "/" + id),
      }),
    }),
    runTransaction: (fn) =>
      fn({
        get: (r) => r.get(),
        set: (r, d) => rows.set(r.key, d),
        update: (r, d) => rows.set(r.key, { ...rows.get(r.key), ...d }),
        create: () => {},
        delete: (r) => rows.delete(r.key),
      }),
  };
  const { marketplace } = load("functions/src/market.ts", {
    "firebase-functions/v2/https": { onCall: (f) => f, HttpsError: Error },
    "firebase-functions/v2/firestore": { onDocumentUpdated: () => {} },
    "firebase-admin/auth": {
      getAuth: () => ({
        getUserByEmail: async () => ({
          uid: "staff",
          emailVerified: true,
          customClaims: { admin: true },
        }),
      }),
    },
    "firebase-admin/firestore": {
      getFirestore: () => db,
      FieldValue: { serverTimestamp: () => 1 },
    },
  });
  const owner = fs
    .readFileSync("functions/src/market.ts", "utf8")
    .match(/const ownerUid = "([^"]+)"/)[1];
  const call = (uid, action, d = {}, admin = true) =>
    marketplace({
      auth: { uid, token: { admin, email_verified: true } },
      data: { action, ...d },
    });
  const form = { business: "Sample", region: "India", confirm: true };
  await assert.rejects(call("visitor", "submitSeller", form, false));
  await call("seller", "submitSeller", form);
  await assert.rejects(call("seller", "submitSeller", form));
  const decision = {
    target: "seller",
    approve: true,
    checked: true,
    version: "v1",
  };
  await assert.rejects(call("seller", "decideSeller", decision));
  await assert.rejects(
    call(owner, "decideSeller", { ...decision, version: "stale" }),
  );
  await call(owner, "decideSeller", decision);
  assert.equal((await call("seller", "sellerCheck")).status, "Reviewed");
  const grant = { enabled: true, email: "staff@example.com" };
  await assert.rejects(
    call(owner, "reviewer", { ...grant, expectedUid: "former" }),
  );
  await call(owner, "reviewer", grant);
  await call(owner, "block", grant);
  assert.equal(rows.get("productReviewers/staff").enabled, false);
  await assert.rejects(call(owner, "reviewer", grant));
  const device = { token: "ExpoPushToken[test_123]" };
  assert.equal(
    await call("a", "pushDevice", { ...device, enabled: true }),
    true,
  );
  assert.equal(
    await call("b", "pushDevice", { ...device, enabled: false }),
    false,
  );
  assert.equal(await call("a", "pushDevice", device), true);
  assert.equal(
    await call("a", "pushDevice", { ...device, enabled: false }),
    false,
  );
}
Promise.all([wishlist(), business()]).then(() =>
  console.log(
    "Wishlist, seller review, staff permissions and alert preferences passed",
  ),
);
