import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import { BULAN, HARI } from "./constants";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function uid(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) return crypto.randomUUID();
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    return (c === "x" ? r : (r & 0x3) | 0x8).toString(16);
  });
}

export const nowIso = () => new Date().toISOString();
export const todayStr = () => toDateStr(new Date());

export function toDateStr(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function parseDate(s: string): Date {
  const [y, m, d] = s.slice(0, 10).split("-").map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

export function fmtTanggal(s?: string | null): string {
  if (!s) return "-";
  const d = parseDate(s);
  return `${d.getDate()} ${BULAN[d.getMonth()]} ${d.getFullYear()}`;
}

export function fmtHariTanggal(s?: string | null): string {
  if (!s) return "-";
  const d = parseDate(s);
  return `${HARI[d.getDay()]}, ${fmtTanggal(s)}`;
}

export function addDays(s: string, n: number): string {
  const d = parseDate(s);
  d.setDate(d.getDate() + n);
  return toDateStr(d);
}

export function inRange(s: string, start?: string, end?: string): boolean {
  const v = s.slice(0, 10);
  if (start && v < start) return false;
  if (end && v > end) return false;
  return true;
}

/** Tahun ajaran "2026/2027" → rentang tanggal 1 Juli s.d. 30 Juni. */
export function rentangTahunAjaran(ta: string): { mulai: string; selesai: string } {
  const [a] = ta.split("/").map(Number);
  return { mulai: `${a}-07-01`, selesai: `${a + 1}-06-30` };
}

export function rentangSemester(ta: string, sem: "Ganjil" | "Genap") {
  const [a] = ta.split("/").map(Number);
  return sem === "Ganjil" ? { mulai: `${a}-07-01`, selesai: `${a}-12-31` } : { mulai: `${a + 1}-01-01`, selesai: `${a + 1}-06-30` };
}

export function startOfWeek(s: string): string {
  const d = parseDate(s);
  const day = (d.getDay() + 6) % 7; // Senin = 0
  d.setDate(d.getDate() - day);
  return toDateStr(d);
}

export function initials(nama: string): string {
  return nama.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join("");
}

export function countBy<T>(arr: T[], key: (t: T) => string): Record<string, number> {
  const out: Record<string, number> = {};
  for (const x of arr) {
    const k = key(x);
    out[k] = (out[k] || 0) + 1;
  }
  return out;
}

export function fmtBytes(n: number): string {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / 1024 / 1024).toFixed(1)} MB`;
}

export function slug(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "").slice(0, 60);
}
