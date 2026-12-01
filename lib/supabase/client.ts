"use client";
import { createBrowserClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";
import { SUPABASE_ANON_KEY, SUPABASE_URL } from "../config";

let client: SupabaseClient | null = null;
export function supabaseBrowser(): SupabaseClient {
  if (!client) {
    if (!/^https:\/\/[a-z0-9-]+\.supabase\.co\/?$/i.test(SUPABASE_URL.trim()))
      throw new Error(`Alamat NEXT_PUBLIC_SUPABASE_URL di Vercel tidak valid ("${SUPABASE_URL}"). Isi persis seperti https://xxxx.supabase.co tanpa spasi atau tanda kutip, lalu Redeploy.`);
    client = createBrowserClient(SUPABASE_URL.trim().replace(/\/$/, ""), SUPABASE_ANON_KEY.trim());
  }
  return client;
}
