import { initializeApp } from "https://www.gstatic.com/firebasejs/11.10.0/firebase-app.js";
import {
  getAuth,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut,
} from "https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js";
import {
  getFirestore,
  collection,
  query,
  where,
  onSnapshot,
  doc,
  serverTimestamp,
  runTransaction,
} from "https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js";
const $ = (s) => document.querySelector(s);
const message = $("#message"),
  list = $("#cards"),
  login = $("#login"),
  queue = $("#queue"),
  dialog = $("dialog");
const config = await fetch("/__/firebase/init.json")
  .then((r) => r.json())
  .catch(() => null);
if (config?.projectId !== "dnatshirt-dd769") {
  message.textContent = "Open this page on the store’s Firebase Hosting site.";
  throw Error("Hosting configuration missing");
}
const app = initializeApp(config),
  auth = getAuth(app),
  db = getFirestore(app);
const sizes = ["XS", "S", "M", "L", "XL", "XXL", "XXXL"];
function el(tag, text, cls = "") {
  const n = document.createElement(tag);
  n.className = cls;
  n.textContent = text;
  return n;
}
let stop = () => {},
  items = [];
login.onsubmit = async (e) => {
  e.preventDefault();
  try {
    await signInWithEmailAndPassword(
      auth,
      login.elements[0].value.trim(),
      login.elements[1].value,
    );
  } catch {
    message.textContent = "Sign-in failed. Check your account.";
  } finally {
    login.reset();
  }
};
$("#logout").onclick = () => signOut(auth);
$("dialog button").onclick = () => dialog.close();
$("#find").oninput = render;
function clear() {
  queue.hidden = true;
  dialog.close();
  items = [];
  list.replaceChildren();
}
onAuthStateChanged(auth, (user) => {
  stop();
  clear();
  login.hidden = !!user;
  $("#logout").hidden = !user;
  message.textContent = user ? "Checking reviewer access…" : "";
  if (!user) return;
  const q = query(collection(db, "products"), where("status", "==", "Pending"));
  stop = onSnapshot(
    q,
    { includeMetadataChanges: true },
    (snap) => {
      if (snap.metadata.fromCache) {
        clear();
        message.textContent = "Waiting for server…";
        return;
      }
      if (snap.metadata.hasPendingWrites) return;
      message.textContent = "";
      queue.hidden = false;
      items = snap.docs.map((d) => ({ ...d.data(), id: d.id }));
      render();
    },
    () => {
      clear();
      message.textContent =
        "Cannot load products. Check reviewer access and sign in again.";
    },
  );
});
function render() {
  const term = $("#find").value.trim().toLowerCase();
  const rows = items.filter((p) =>
    [p.name, p.sellerName, p.ownerId].join(" ").toLowerCase().includes(term),
  );
  $("#count").textContent = rows.length + " of " + items.length + " pending";
  list.replaceChildren(...rows.map(card));
}
function card(p) {
  const root = el("section", ""),
    top = el("div", "", "row"),
    open = el("button", "Review");
  top.append(el("h2", p.name), open);
  root.append(
    top,
    el("p", (p.sellerName || "Seller") + " · " + p.category + " · ₹" + p.price),
  );
  const body = el("div", "");
  body.hidden = true;
  root.append(body);
  open.onclick = () => {
    body.hidden = !body.hidden;
    open.textContent = body.hidden ? "Review" : "Collapse";
  };
  body.append(
    el("p", "Seller ID · " + p.ownerId),
    el("p", p.description || "No description"),
    el("p", "Original ₹" + p.originalPrice + " · " + p.stock + " units"),
    el(
      "p",
      sizes.map((k) => k + " " + (p.stockBySize?.[k] ?? "–")).join("   /   "),
    ),
  );
  if (p.chestBySizeInches)
    body.append(
      el(
        "p",
        "Chest (in) · " +
          sizes
            .map((k) => k + " " + (p.chestBySizeInches[k] ?? "–"))
            .join(" / "),
      ),
    );
  const gallery = el("div", "", "actions"),
    seen = new Set(),
    photos = Array.isArray(p.images) ? p.images : [];
  body.append(gallery);
  const checks = [],
    approve = el("button", "Approve"),
    reject = el("button", "Reject", "danger"),
    revise = el("button", "Request changes", "alt");
  const valid =
    p.ownerId &&
    p.name?.trim?.() &&
    p.category &&
    photos.length &&
    photos[0] === p.image &&
    p.price > 0 &&
    p.originalPrice >= p.price &&
    sizes.every(
      (k) => Number.isSafeInteger(p.stockBySize?.[k]) && p.stockBySize[k] >= 0,
    ) &&
    sizes.reduce((n, k) => n + p.stockBySize[k], 0) === p.stock;
  let busy = false;
  const refresh = () => {
    approve.disabled =
      busy ||
      !valid ||
      checks.some((c) => !c.checked) ||
      seen.size !== photos.length;
    reject.disabled = revise.disabled = busy;
  };
  photos.forEach((url, i) => {
    const b = el("button", "", "photo"),
      img = el("img", "");
    img.alt = "Open photo " + (i + 1);
    img.loading = "lazy";
    if (!/^https:\/\/res\.cloudinary\.com\/ues5tn61\//.test(url)) {
      gallery.append(el("p", "Unsupported image. Request replacement."));
      return;
    }
    img.src = url;
    b.append(img);
    gallery.append(b);
    b.onclick = () => {
      const full = $("dialog img");
      full.onload = () => {
        seen.add(i);
        b.classList.add("seen");
        refresh();
      };
      full.src = url;
      dialog.showModal();
    };
  });
  if (auth.currentUser.uid === p.ownerId) {
    body.append(el("p", "Another reviewer must check this listing."));
    return root;
  }
  body.append(el("p", "Open every photo, then verify each detail."));
  for (const text of [
    "All photos",
    "Name and category",
    "Price and discount",
    "Sizes and stock",
    "Description and fit",
    "Seller identity",
    "No duplicate listing",
  ]) {
    const l = el("label", ""),
      box = el("input", "");
    box.type = "checkbox";
    box.onchange = refresh;
    checks.push(box);
    l.append(box, text);
    body.append(l);
  }
  const reason = el("textarea", ""),
    buttons = el("div", "", "actions"),
    feedback = el("p", "");
  reason.placeholder = "Reason for rejection or changes";
  reason.maxLength = 500;
  buttons.append(approve, revise, reject);
  body.append(reason, buttons, feedback);
  refresh();
  for (const [btn, state] of [
    [approve, "Approved"],
    [revise, "Changes requested"],
    [reject, "Rejected"],
  ]) {
    btn.onclick = async () => {
      const yes = btn === approve,
        note = yes ? "" : reason.value.trim();
      if (!yes && !note) {
        feedback.textContent = "Enter a reason for the seller.";
        return;
      }
      if (btn.disabled || !confirm(btn.textContent + " · " + p.name + "?"))
        return;
      busy = true;
      refresh();
      const uid = auth.currentUser.uid,
        ref = doc(db, "products", p.id);
      try {
        await runTransaction(db, async (tx) => {
          const data = (await tx.get(ref)).data();
          if (
            !data ||
            data.status !== "Pending" ||
            data.reviewState !== "Pending" ||
            uid === data.ownerId ||
            Object.keys(data).some(
              (k) => JSON.stringify(data[k]) !== JSON.stringify(p[k]),
            ) ||
            Object.keys(data).length !== Object.keys(p).length - 1
          )
            throw Error("Stale listing");
          tx.update(ref, {
            status: yes ? (p.stock ? "Active" : "Out of Stock") : state,
            reviewState: state,
            reviewNote: note,
            reviewedBy: uid,
            reviewedAt: serverTimestamp(),
            checksComplete: yes,
          });
        });
      } catch {
        feedback.textContent = "Review not saved. Refresh and recheck access.";
      } finally {
        busy = false;
        refresh();
      }
    };
  }
  return root;
}
