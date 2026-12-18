import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const url = import.meta.env["VITE_SUPABASE_URL"] as string | undefined;
// Acepta el nombre de clave pública de un Supabase propio y el que usa Lovable Cloud.
const anonKey = (import.meta.env["VITE_SUPABASE_ANON_KEY"] ??
  import.meta.env["VITE_SUPABASE_PUBLISHABLE_KEY"]) as string | undefined;

export const isSupabaseConfigured = Boolean(
  url && anonKey && !url.includes("tu-proyecto") && !anonKey.includes("tu-clave"),
);

export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(url!, anonKey!, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    })
  : null;
