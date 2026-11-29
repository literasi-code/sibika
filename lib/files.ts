"use client";
import { DATA_MODE, STORAGE_BUCKET } from "./config";
import { getFile, putFile, deleteFile } from "./data/local";
import type { Lampiran } from "./data/types";
import { uid } from "./utils";

export const MAX_FILE = 5 * 1024 * 1024;
const ALLOWED = ["application/pdf", "image/jpeg", "image/png", "application/vnd.openxmlformats-officedocument.wordprocessingml.document", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"];

/** Unggah lampiran ke penyimpanan privat (IndexedDB pada mode demo, Supabase Storage bucket privat pada produksi). */
export async function uploadFile(file: File, schoolId: string): Promise<Lampiran> {
  if (file.size > MAX_FILE) throw new Error("Ukuran berkas maksimal 5 MB.");
  if (!ALLOWED.includes(file.type)) throw new Error("Jenis berkas harus PDF, JPG, PNG, DOCX, atau XLSX.");
  const id = uid();
  const safe = file.name.replace(/[^\w.\-]+/g, "_").slice(-80);
  const path = `${schoolId}/${id}-${safe}`;
  if (DATA_MODE === "supabase") {
    const { supabaseBrowser } = await import("./supabase/client");
    const { error } = await supabaseBrowser().storage.from(STORAGE_BUCKET).upload(path, file, { contentType: file.type, upsert: false });
    if (error) throw new Error(`Gagal mengunggah: ${error.message}`);
  } else {
    await putFile(path, file);
  }
  return { id, nama: file.name, tipe: file.type, ukuran: file.size, path };
}

export async function openFile(path: string, nama: string) {
  let url: string;
  if (DATA_MODE === "supabase") {
    const { supabaseBrowser } = await import("./supabase/client");
    const { data, error } = await supabaseBrowser().storage.from(STORAGE_BUCKET).createSignedUrl(path, 60);
    if (error || !data) throw new Error("Tidak dapat membuka berkas (akses ditolak atau berkas tidak ada).");
    url = data.signedUrl;
  } else {
    const blob = await getFile(path);
    if (!blob) throw new Error("Berkas tidak ditemukan di penyimpanan lokal.");
    url = URL.createObjectURL(blob);
  }
  const a = document.createElement("a");
  a.href = url; a.target = "_blank"; a.rel = "noopener"; a.download = nama;
  a.click();
}

export async function removeFile(path: string) {
  if (DATA_MODE === "supabase") {
    const { supabaseBrowser } = await import("./supabase/client");
    await supabaseBrowser().storage.from(STORAGE_BUCKET).remove([path]);
  } else await deleteFile(path);
}
