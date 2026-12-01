"use client";
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import type { DB, Profile, School } from "./types";
import { Repo, type Sink } from "./repo";
import { buildSeed, DEMO_PASSWORD } from "./seed";
import { clearLocalDB, ensureCreds, loadLocalDB, loadSession, saveLocalDB, saveSession, setPassword, verifyPassword } from "./local";
import { DATA_MODE } from "../config";
import { maskStudent, visibleCases, visibleFollowUps, visibleStudents } from "../auth/permissions";

export type ToastKind = "success" | "error" | "info" | "warning";
export interface Toast { id: number; kind: ToastKind; text: string }

interface Ctx {
  ready: boolean;
  mode: typeof DATA_MODE;
  db: DB;
  user: Profile | null;
  school: School;
  run: <T>(fn: (repo: Repo) => T, okMsg?: string) => T | undefined;
  login: (email: string, password: string) => Promise<string | null>;
  logout: (reason?: string) => void;
  resetDemo: () => void;
  /** Mode Supabase: muat ulang seluruh data dari server (misalnya setelah membuat akun). */
  reload: () => Promise<void>;
  /** Mengganti kata sandi pengguna yang sedang masuk. Mengembalikan pesan galat atau null. */
  changePassword: (lama: string, baru: string) => Promise<string | null>;
  toast: (text: string, kind?: ToastKind) => void;
  toasts: Toast[];
  dismiss: (id: number) => void;
  logoutReason: string | null;
  /** Mode Supabase: pesan bila data awal gagal dimuat (koneksi, kunci, atau izin). */
  loadError: string | null;
}

const DataCtx = createContext<Ctx | null>(null);

/** Hentikan penantian bila server tidak menjawab, agar layar tidak berputar selamanya. */
function withTimeout<T>(p: PromiseLike<T>, langkah: string, ms = 25_000): Promise<T> {
  return Promise.race([
    Promise.resolve(p),
    new Promise<T>((_, rej) => setTimeout(() => rej(new Error(`Server Supabase tidak menjawab saat ${langkah} (lebih dari ${ms / 1000} detik).`)), ms)),
  ]);
}

function pesanGalat(e: unknown): string {
  const m = e instanceof Error ? e.message : String(e);
  if (/failed to fetch|networkerror|load failed/i.test(m)) return "Tidak dapat menghubungi server Supabase. Periksa koneksi internet dan alamat NEXT_PUBLIC_SUPABASE_URL di Vercel.";
  return m;
}

const EMPTY: DB = {
  schools: [], profiles: [], students: [], cases: [], case_notes: [], needs_assessments: [], service_recommendations: [],
  counseling_services: [], annual_programs: [], semester_programs: [], rpl_documents: [], daily_journals: [], evaluations: [],
  follow_ups: [], reports: [], calendar_events: [], documents: [], referrals: [], audit_logs: [],
};

export function DataProvider({ children }: { children: React.ReactNode }) {
  const [db, setDb] = useState<DB>(EMPTY);
  const [userId, setUserId] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [logoutReason, setLogoutReason] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const dbRef = useRef(db);
  dbRef.current = db;
  const remote = useRef<Omit<Sink, "commit"> | null>(null);

  const toast = useCallback((text: string, kind: ToastKind = "success") => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t, { id, kind, text }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), kind === "error" ? 6000 : 3500);
  }, []);
  const dismiss = useCallback((id: number) => setToasts((t) => t.filter((x) => x.id !== id)), []);

  // ---------- inisialisasi ----------
  useEffect(() => {
    (async () => {
      if (DATA_MODE === "supabase") {
        try {
          const { supabaseBrowser } = await import("../supabase/client");
          const { loadRemoteDB, remoteSink } = await import("../supabase/adapter");
          const sb = supabaseBrowser();
          remote.current = remoteSink(sb, (m) => toast(m, "error"));
          const t0 = performance.now();
          const { data } = await withTimeout(sb.auth.getSession(), "memeriksa sesi login");
          if (data.session?.user) {
            const fresh = await withTimeout(loadRemoteDB(sb), "memuat data");
            console.info(`[SIBIKA] data dimuat dalam ${Math.round(performance.now() - t0)} ms`);
            if (!fresh.profiles.some((p) => p.id === data.session!.user.id)) {
              await sb.auth.signOut();
              setLogoutReason("Akun ini belum memiliki profil SIBIKA. Hubungi administrator.");
            } else {
              setDb(fresh);
              setUserId(data.session.user.id);
              saveSession({ userId: data.session.user.id, lastActive: Date.now() });
            }
          }
        } catch (e) {
          console.error("[SIBIKA] gagal memuat", e);
          setLoadError(pesanGalat(e));
        }
        setReady(true);
        return;
      }
      let local = loadLocalDB();
      if (!local) {
        local = buildSeed();
        saveLocalDB(local);
      }
      await ensureCreds(local.profiles.map((p) => p.email), DEMO_PASSWORD);
      setDb(local);
      const s = loadSession();
      const timeout = (local.schools[0]?.pengaturan.session_timeout_menit ?? 30) * 60_000;
      if (s && Date.now() - s.lastActive < timeout && local.profiles.some((p) => p.id === s.userId && p.aktif)) setUserId(s.userId);
      else saveSession(null);
      setReady(true);
    })();
  }, [toast]);

  const user = useMemo(() => db.profiles.find((p) => p.id === userId) ?? null, [db.profiles, userId]);
  const school = db.schools[0] ?? (buildSeedSchoolPlaceholder() as School);

  const commit = useCallback((next: DB) => {
    dbRef.current = next;
    setDb(next);
    if (DATA_MODE === "demo") saveLocalDB(next);
  }, []);

  const run = useCallback(
    <T,>(fn: (repo: Repo) => T, okMsg?: string): T | undefined => {
      const u = dbRef.current.profiles.find((p) => p.id === userId);
      if (!u) { toast("Sesi tidak valid. Silakan masuk kembali.", "error"); return undefined; }
      const repo = new Repo(dbRef.current, u, { commit, ...(remote.current ?? {}) });
      try {
        const res = fn(repo);
        repo.done();
        if (okMsg) toast(okMsg, "success");
        return res;
      } catch (e) {
        toast((e as Error).message, "error");
        return undefined;
      }
    },
    [userId, commit, toast],
  );

  const logout = useCallback((reason?: string) => {
    const u = dbRef.current.profiles.find((p) => p.id === userId);
    if (u) {
      const repo = new Repo(dbRef.current, u, { commit, ...(remote.current ?? {}) });
      repo.audit("logout", "auth", u.id, reason ?? "Keluar dari aplikasi");
      repo.done();
    }
    if (DATA_MODE === "supabase") import("../supabase/client").then(({ supabaseBrowser }) => supabaseBrowser().auth.signOut());
    saveSession(null);
    setUserId(null);
    setLogoutReason(reason ?? null);
  }, [userId, commit]);

  const login = useCallback(async (email: string, password: string): Promise<string | null> => {
    email = email.trim().toLowerCase();
    if (!email || !password) return "Email dan kata sandi wajib diisi.";
    let id: string | null = null;
    if (DATA_MODE === "supabase") {
      try {
        const { supabaseBrowser } = await import("../supabase/client");
        const { loadRemoteDB } = await import("../supabase/adapter");
        const sb = supabaseBrowser();
        const { data, error } = await withTimeout(sb.auth.signInWithPassword({ email, password }), "masuk");
        if (error || !data.user) {
          console.warn("[SIBIKA] login gagal:", error?.status, error?.message);
          return error && error.status !== 400 ? `Gagal masuk: ${error.message} (kode ${error.status ?? "-"}).` : "Email atau kata sandi salah.";
        }
        const fresh = await withTimeout(loadRemoteDB(sb), "memuat data");
        commit(fresh);
        setLoadError(null);
        id = data.user.id;
      } catch (e) {
        console.error("[SIBIKA] login gagal", e);
        return pesanGalat(e);
      }
    } else {
      // jeda kecil untuk memperlambat percobaan tebak sandi
      await new Promise((r) => setTimeout(r, 400));
      const p = dbRef.current.profiles.find((x) => x.email.toLowerCase() === email);
      if (!p || !(await verifyPassword(email, password))) return "Email atau kata sandi salah.";
      if (!p.aktif) return "Akun dinonaktifkan. Hubungi administrator.";
      id = p.id;
    }
    const u = dbRef.current.profiles.find((p) => p.id === id);
    if (!u) return "Profil pengguna belum dibuat oleh administrator.";
    saveSession({ userId: u.id, lastActive: Date.now() });
    setUserId(u.id);
    setLogoutReason(null);
    const repo = new Repo(dbRef.current, u, { commit, ...(remote.current ?? {}) });
    repo.audit("login", "auth", u.id, "Masuk ke aplikasi");
    repo.done();
    return null;
  }, [commit]);

  const reload = useCallback(async () => {
    if (DATA_MODE !== "supabase") return;
    const { supabaseBrowser } = await import("../supabase/client");
    const { loadRemoteDB } = await import("../supabase/adapter");
    commit(await loadRemoteDB(supabaseBrowser()));
  }, [commit]);

  const changePassword = useCallback(async (lama: string, baru: string): Promise<string | null> => {
    const u = dbRef.current.profiles.find((p) => p.id === userId);
    if (!u) return "Sesi tidak valid. Silakan masuk kembali.";
    if (baru.length < 8 || !/\d/.test(baru) || !/[a-z]/i.test(baru)) return "Kata sandi baru minimal 8 karakter dan memuat huruf serta angka.";
    if (baru === lama) return "Kata sandi baru harus berbeda dari kata sandi lama.";
    if (DATA_MODE === "supabase") {
      const { supabaseBrowser } = await import("../supabase/client");
      const sb = supabaseBrowser();
      const { error: e1 } = await sb.auth.signInWithPassword({ email: u.email, password: lama });
      if (e1) return "Kata sandi lama salah.";
      const { error } = await sb.auth.updateUser({ password: baru });
      if (error) return `Gagal mengganti kata sandi: ${error.message}`;
    } else {
      if (!(await verifyPassword(u.email, lama))) return "Kata sandi lama salah.";
      await setPassword(u.email, baru);
    }
    const repo = new Repo(dbRef.current, u, { commit, ...(remote.current ?? {}) });
    repo.audit("update", "auth", u.id, "Mengganti kata sandi sendiri");
    repo.done();
    return null;
  }, [userId, commit]);

  const resetDemo = useCallback(() => {
    clearLocalDB();
    saveSession(null);
    location.href = "/login";
  }, []);

  // ---------- session timeout ----------
  useEffect(() => {
    if (!userId) return;
    const timeoutMs = (school.pengaturan?.session_timeout_menit ?? 30) * 60_000;
    let last = Date.now();
    const bump = () => { last = Date.now(); saveSession({ userId, lastActive: last }); };
    const evs = ["mousedown", "keydown", "touchstart", "scroll"];
    let throttle = 0;
    const onAct = () => { const n = Date.now(); if (n - throttle > 5000) { throttle = n; bump(); } };
    evs.forEach((e) => window.addEventListener(e, onAct, { passive: true }));
    const iv = setInterval(() => { if (Date.now() - last > timeoutMs) logout("Sesi berakhir karena tidak ada aktivitas."); }, 15_000);
    return () => { evs.forEach((e) => window.removeEventListener(e, onAct)); clearInterval(iv); };
  }, [userId, school.pengaturan?.session_timeout_menit, logout]);

  const value: Ctx = { ready, mode: DATA_MODE, db, user, school, run, login, logout, resetDemo, reload, changePassword, toast, toasts, dismiss, logoutReason, loadError };
  return <DataCtx.Provider value={value}>{children}</DataCtx.Provider>;
}

function buildSeedSchoolPlaceholder(): Partial<School> {
  return { nama: "", pengaturan: { session_timeout_menit: 30, retensi_tahun: 5, ai_aktif: false, nomor_kasus_prefix: "KSS" }, dasar_hukum: [], tahun_ajaran_aktif: "2026/2027", semester_aktif: "Ganjil" };
}

export function useData(): Ctx {
  const c = useContext(DataCtx);
  if (!c) throw new Error("useData harus di dalam DataProvider");
  return c;
}

/** Koleksi yang sudah difilter sesuai kewenangan pengguna aktif. */
export function useScoped() {
  const { db, user } = useData();
  return useMemo(() => {
    if (!user) return { students: [], cases: [], followUps: [], caseIds: new Set<string>() };
    const students = visibleStudents(user, db.students).map((s) => maskStudent(user, s));
    const cases = visibleCases(user, db.cases);
    return { students, cases, followUps: visibleFollowUps(user, db), caseIds: new Set(cases.map((c) => c.id)) };
  }, [db, user]);
}
