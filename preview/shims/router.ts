import * as React from "react";
// Router berbasis hash untuk pratinjau statis (menggantikan next/navigation).
function read() {
  const h = (typeof location !== "undefined" ? location.hash.slice(1) : "") || "/login";
  const [path, q = ""] = h.split("?");
  return { path: path || "/login", query: q };
}
const subs = new Set<() => void>();
if (typeof window !== "undefined") window.addEventListener("hashchange", () => subs.forEach((f) => f()));
let snap = read();
let key = location.hash;
function getSnap() { if (location.hash !== key) { key = location.hash; snap = read(); } return snap; }
export function useLoc() {
  return React.useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f); }, getSnap, getSnap);
}
export function go(href: string, replace = false) {
  const h = "#" + href;
  if (replace) history.replaceState(null, "", h); else history.pushState(null, "", h);
  subs.forEach((f) => f());
  window.scrollTo(0, 0);
}
