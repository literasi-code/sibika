export const PATTERNS = ["/kasus/baru", "/kasus/:id", "/siswa/:id", "/rpl/:id"];
export function matchRoute(path: string): { pattern: string; params: Record<string, string> } | null {
  for (const p of PATTERNS) {
    const a = p.split("/"), b = path.split("/");
    if (a.length !== b.length) continue;
    const params: Record<string, string> = {};
    if (a.every((s, i) => (s.startsWith(":") ? ((params[s.slice(1)] = decodeURIComponent(b[i]!)), true) : s === b[i]))) return { pattern: p, params };
  }
  return null;
}
