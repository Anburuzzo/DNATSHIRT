import { onAuthStateChanged, signOut, type Auth } from "firebase/auth";
import { httpsCallable, type Functions } from "firebase/functions";

// Attach once in the authenticated staff shell, including on session restore.
// Server derives both uid and auth_time from the Firebase token.
export function watchStaffLogin(auth: Auth, functions: Functions) {
  const log = httpsCallable(functions, "staffSession");
  return onAuthStateChanged(auth, user => {
    if (user) void log({ action: "login" }).catch(() => console.warn("Staff sign-in audit unavailable"));
  });
}

export async function logoutStaff(auth: Auth, functions: Functions) {
  const user = auth.currentUser;
  if (!user) return;
  try {
    await httpsCallable(functions, "staffSession", { timeout: 3000 })({ action: "logout" });
  } catch {
    console.warn("Staff logout audit unavailable");
  } finally {
    if (auth.currentUser === user) await signOut(auth);
  }
}

// Run after role filtering. Keep separate query strings and fragments intact.
export function reviewNavigation<T extends { label: string; href: string }>(links: readonly T[]) {
  const seen = new Set<string>();
  const labels = new Map<string, Set<string>>();
  const duplicates: T[] = [];
  const visible = links.filter(link => {
    const label = link.label.trim().toLowerCase();
    if (!["coupons", "settings", "payments", "products"].includes(label)) return true;
    const href = link.href.replace(/\/(?=[?#]|$)/, "");
    const key = JSON.stringify([label, href]);
    if (seen.has(key)) { duplicates.push(link); return false; }
    seen.add(key);
    const destinations = labels.get(label) || new Set<string>();
    destinations.add(href);
    labels.set(label, destinations);
    return true;
  });
  return { visible, duplicates, review: [...labels].filter(([, paths]) => paths.size > 1) };
}

// Pass the same link objects used by the existing sidebar. Never infer a
// Settings route when the configured destination is actually Payments.
export function sidebarState<T extends {label: string; href: string}>(
  main: readonly T[], catalogue: readonly T[], finance: readonly T[], current: string
) {
  const menu = reviewNavigation([...catalogue, ...finance, ...main]);
  const path = (s: string) => s.split(/[?#]/)[0].replace(/\/+$/, "") || "/";
  const exact = (s: string) => s.replace(/\/(?=[?#]|$)/, "");
  const candidates = menu.visible.filter(item => item.href.startsWith("/") &&
    (/[?#]/.test(item.href) ? exact(item.href) === exact(current) :
      path(item.href) === path(current) ||
      (path(item.href) !== "/" && path(current).startsWith(path(item.href) + "/"))));
  const score = (item: T) => (/[?#]/.test(item.href) ? 100000 : 0) +
    path(item.href).length * 2 +
    Number(path(item.href).split("/").pop() === item.label.trim().toLowerCase());
  const active = candidates.sort((a,b) => score(b) - score(a))[0];
  const visible = new Set(menu.visible);
  const keep = (items: readonly T[]) => items.filter(item => visible.delete(item));
  const keptCatalogue = keep(catalogue);
  const keptFinance = keep(finance);
  return {main: keep(main), catalogue: keptCatalogue, finance: keptFinance, active, review: menu.review};
}
