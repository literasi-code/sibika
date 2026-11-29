export type DataMode = "demo" | "supabase";
export const DATA_MODE: DataMode =
  process.env.NEXT_PUBLIC_DATA_MODE === "supabase" && process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ? "supabase" : "demo";
export const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
export const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";
export const STORAGE_BUCKET = "dokumen-bk";
