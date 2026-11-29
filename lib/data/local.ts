"use client";
import type { DB } from "./types";
import { TABLES } from "./types";

const DB_KEY = "sibika-db-v1";
const CRED_KEY = "sibika-cred-v1";
const SESSION_KEY = "sibika-session-v1";

export function loadLocalDB(): DB | null {
  try {
    const raw = localStorage.getItem(DB_KEY);
    if (!raw) return null;
    const db = JSON.parse(raw) as DB;
    for (const t of TABLES) if (!Array.isArray(db[t])) return null;
    return db;
  } catch {
    return null;
  }
}

export function saveLocalDB(db: DB) {
  try {
    localStorage.setItem(DB_KEY, JSON.stringify(db));
  } catch (e) {
    console.error("Gagal menyimpan data lokal", e);
  }
}

export function clearLocalDB() {
  try {
    localStorage.removeItem(DB_KEY);
    localStorage.removeItem(CRED_KEY);
  } catch {}
}

// ---------- kredensial demo (PBKDF2-SHA256, 120.000 iterasi) ----------
type Cred = { salt: string; hash: string };
const enc = new TextEncoder();
const toHex = (b: ArrayBuffer) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join("");

export async function hashPassword(password: string, saltHex?: string): Promise<Cred> {
  const salt = saltHex ? Uint8Array.from(saltHex.match(/../g)!.map((h) => parseInt(h, 16))) : crypto.getRandomValues(new Uint8Array(16));
  const key = await crypto.subtle.importKey("raw", enc.encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt, iterations: 120_000 }, key, 256);
  return { salt: toHex(salt.buffer as ArrayBuffer), hash: toHex(bits) };
}

function loadCreds(): Record<string, Cred> {
  try { return JSON.parse(localStorage.getItem(CRED_KEY) || "{}"); } catch { return {}; }
}

export async function setPassword(email: string, password: string) {
  const creds = loadCreds();
  creds[email.toLowerCase()] = await hashPassword(password);
  localStorage.setItem(CRED_KEY, JSON.stringify(creds));
}

export async function ensureCreds(emails: string[], defaultPassword: string) {
  const creds = loadCreds();
  let changed = false;
  for (const e of emails) {
    if (!creds[e.toLowerCase()]) { creds[e.toLowerCase()] = await hashPassword(defaultPassword); changed = true; }
  }
  if (changed) localStorage.setItem(CRED_KEY, JSON.stringify(creds));
}

export async function verifyPassword(email: string, password: string): Promise<boolean> {
  const c = loadCreds()[email.toLowerCase()];
  if (!c) return false;
  const h = await hashPassword(password, c.salt);
  // perbandingan waktu-konstan sederhana
  let diff = 0;
  for (let i = 0; i < h.hash.length; i++) diff |= h.hash.charCodeAt(i) ^ c.hash.charCodeAt(i);
  return diff === 0 && h.hash.length === c.hash.length;
}

// ---------- sesi ----------
export interface SessionInfo { userId: string; lastActive: number }
export function loadSession(): SessionInfo | null {
  try { return JSON.parse(sessionStorage.getItem(SESSION_KEY) || "null"); } catch { return null; }
}
export function saveSession(s: SessionInfo | null) {
  try { s ? sessionStorage.setItem(SESSION_KEY, JSON.stringify(s)) : sessionStorage.removeItem(SESSION_KEY); } catch {}
}

// ---------- berkas (IndexedDB) ----------
function idb(): Promise<IDBDatabase> {
  return new Promise((res, rej) => {
    const r = indexedDB.open("sibika-files", 1);
    r.onupgradeneeded = () => r.result.createObjectStore("files");
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
}
export async function putFile(key: string, blob: Blob) {
  const d = await idb();
  await new Promise<void>((res, rej) => { const tx = d.transaction("files", "readwrite"); tx.objectStore("files").put(blob, key); tx.oncomplete = () => res(); tx.onerror = () => rej(tx.error); });
}
export async function getFile(key: string): Promise<Blob | null> {
  const d = await idb();
  return new Promise((res, rej) => { const tx = d.transaction("files", "readonly"); const q = tx.objectStore("files").get(key); q.onsuccess = () => res((q.result as Blob) ?? null); q.onerror = () => rej(q.error); });
}
export async function deleteFile(key: string) {
  const d = await idb();
  await new Promise<void>((res) => { const tx = d.transaction("files", "readwrite"); tx.objectStore("files").delete(key); tx.oncomplete = () => res(); });
}
