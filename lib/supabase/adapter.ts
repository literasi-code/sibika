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
  await Promise.all(
    TABLES.map(async (t) => {
      const q = sb.from(READ_FROM[t] ?? t).select("*").limit(5000);
      const { data, error } = t === "audit_logs" ? await q.order("created_at", { ascending: false }).limit(500) : await q;
      if (error && error.code !== "42501") console.warn(`Gagal memuat ${t}:`, error.message);
      (out as unknown as Record<string, unknown[]>)[t] = data ?? [];
    }),
  );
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
