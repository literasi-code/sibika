// Penyimpanan cadangan di memori bila localStorage/sessionStorage diblokir (mis. iframe ber-sandbox).
function mem(): Storage {
  const m = new Map<string, string>();
  return { get length() { return m.size; }, clear: () => m.clear(), getItem: (k) => (m.has(k) ? m.get(k)! : null), key: (i) => [...m.keys()][i] ?? null, removeItem: (k) => void m.delete(k), setItem: (k, v) => void m.set(k, String(v)) };
}
for (const name of ["localStorage", "sessionStorage"] as const) {
  try { const s = window[name]; s.setItem("__t", "1"); s.removeItem("__t"); }
  catch { try { Object.defineProperty(window, name, { value: mem(), configurable: true }); } catch {} }
}
export {};
