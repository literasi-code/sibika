import * as React from "react";
import { go, useLoc } from "./router";
import { matchRoute } from "./routes-match";
export function useRouter() {
  return React.useMemo(() => ({ push: (h: string) => go(h), replace: (h: string) => go(h, true), back: () => history.back(), refresh: () => {}, prefetch: () => {} }), []);
}
export function usePathname() { return useLoc().path; }
export function useSearchParams() { const { query } = useLoc(); return React.useMemo(() => new URLSearchParams(query), [query]); }
export function useParams<T = Record<string, string>>(): T { return (matchRoute(useLoc().path)?.params ?? {}) as T; }
export function redirect(h: string): never { go(h, true); return undefined as never; }
export function notFound(): never { throw new Error("Tidak ditemukan"); }
