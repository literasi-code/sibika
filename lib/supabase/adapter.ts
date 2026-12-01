"use client";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Case, DB, TableName } from "../data/types";
import { TABLES } from "../data/types";
import type { Sink } from "../data/repo";

/**
 * Tabel yang kolom sensitifnya dienkripsi di basis data dibaca melalui view
 * yang mendekripsi (hanya untuk peran berwenang, lihat 001_schema.sql).
 */
const READ_FROM: Partial<Record<TableName, string>> = {
  students: "students_v",
  cases: "cases_v",
  case_notes: "case_notes_v",
};

/** Muat seluruh tabel; RLS di server menentukan baris yang dikembalikan. */
export async function loadRemoteDB(sb: SupabaseClient): Promise<DB> {
  const out = {} as DB;
  const gagal: string[] = [];
  await Promise.all(
    TABLES.map(async (t) => {
      const src = READ_FROM[t] ?? t;
      let rows: unknown[] = [];
      if (t === "audit_logs") {
        const { data, error } = await sb.from(src).select("*").order("created_at", { ascending: false }).limit(500);
        if (error && error.code !== "42501") console.warn(`Gagal memuat ${t}:`, error.message);
        rows = data ?? [];
      } else {
        // PostgREST membatasi baris per permintaan (default 1000): ambil per halaman.
        const PAGE = 1000;
        for (let from = 0; from < 50_000; from += PAGE) {
          const { data, error } = await sb.from(src).select("*").order("id").range(from, from + PAGE - 1);
          if (error) {
            if (error.code !== "42501") { console.warn(`Gagal memuat ${t}:`, error.code, error.message); gagal.push(`${t}: ${error.message}`); }
            break;
          }
          rows = rows.concat(data ?? []);
          if (!data || data.length < PAGE) break;
        }
      }
      (out as unknown as Record<string, unknown[]>)[t] = rows;
    }),
  );
  // Tanpa sekolah dan profil aplikasi tidak dapat berjalan: laporkan, jangan diam-diam kosong.
  const inti = gagal.filter((g) => g.startsWith("schools:") || g.startsWith("profiles:"));
  if (inti.length) throw new Error(`Gagal membaca data dari Supabase. ${inti.join("; ")}`);
  // Admin dan kepala sekolah tidak memiliki akses baris kasus (RLS). Untuk
  // statistik dashboard/laporan agregat, muat view cases_agregat yang hanya
  // berisi kolom non-identitas; student_id diganti pseudonim (hash).
  const { data: auth } = await sb.auth.getUser();
  const me = out.profiles.find((p) => p.id === auth.user?.id);
  if (me && (me.role === "admin" || me.role === "kepala_sekolah")) {
    const { data } = await sb.from("cases_agregat").select("*").limit(10000);
    out.cases = (data ?? []).map((r: Record<string, unknown>) => ({
      ...EMPTY_CASE, ...r, student_id: String(r.student_key), nomor_kasus: "-",
    })) as unknown as Case[];
  }
  return out;
}

const EMPTY_CASE: Omit<Case, "id" | "school_id" | "kelas" | "tanggal_kejadian" | "bidang" | "kategori" | "urgensi" | "status" | "student_id"> = {
  nomor_kasus: "-", sumber_informasi: "", lokasi: "", deskripsi: "", hasil_observasi: "", hasil_wawancara: "",
  faktor_pendukung: "", tindakan_awal: "", rencana_tindak_lanjut: "", jadwal_tindak_lanjut: null, rahasia: false,
  indikasi_keselamatan: false, lampiran: [], referral_id: null, counselor_id: "", created_by: "", created_at: "", updated_at: "",
};

// Audit perubahan data dicatat oleh trigger basis data; klien hanya mengirim
// peristiwa yang tidak terlihat oleh trigger (membuka kasus, ekspor, login, impor).
const CLIENT_AUDIT = new Set(["view", "export", "login", "logout", "import", "restore"]);

// Kolom bertipe date di PostgreSQL: string kosong dari formulir dikirim sebagai null.
const DATE_COLS = new Set(["tanggal", "tanggal_lahir", "tanggal_kejadian", "jadwal_tindak_lanjut", "periode_mulai", "periode_selesai"]);
const toDbRow = (row: Record<string, unknown>) =>
  Object.fromEntries(Object.entries(row).map(([k, v]) => [k, v === "" && DATE_COLS.has(k) ? null : v]));

export function remoteSink(sb: SupabaseClient, onError: (msg: string) => void): Omit<Sink, "commit"> {
  return {
    async upsert(table, row) {
      if (table === "audit_logs" && !CLIENT_AUDIT.has(String(row.aksi))) return;
      const { error } = await sb.from(table).upsert(toDbRow(row as Record<string, unknown>));
      if (error) onError(`Gagal menyimpan ke ${table}: ${error.message}`);
    },
    async remove(table, id) {
      const { error } = await sb.from(table).delete().eq("id", id);
      if (error) onError(`Gagal menghapus dari ${table}: ${error.message}`);
    },
  };
}
