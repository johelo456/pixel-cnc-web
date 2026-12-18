"use client";

import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const SUPABASE_KEY =
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ??
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ??
  "";

export function isSupabaseConfigured(): boolean {
  return Boolean(SUPABASE_URL && SUPABASE_KEY);
}

/**
 * Elimina cualquier rastro previo de sesiones guardadas en localStorage/sessionStorage
 * para garantizar que el panel /admin SIEMPRE pida contraseña en cada ingreso.
 */
export function clearPersistedAdminSessions(): void {
  if (typeof window === "undefined") return;
  const cleanStorage = (store: Storage) => {
    try {
      const toRemove: string[] = [];
      for (let i = 0; i < store.length; i++) {
        const key = store.key(i);
        if (!key) continue;
        if (
          key === "pixel_cnc_admin_auth_v1" ||
          (key.startsWith("sb-") && key.includes("auth-token"))
        ) {
          toRemove.push(key);
        }
      }
      toRemove.forEach((k) => store.removeItem(k));
    } catch {
      // Ignore storage errors in restricted environments
    }
  };
  cleanStorage(window.localStorage);
  cleanStorage(window.sessionStorage);
}

let clientSingleton: SupabaseClient | null = null;

export function getSupabaseClient(): SupabaseClient | null {
  if (!isSupabaseConfigured()) return null;
  if (!clientSingleton) {
    clientSingleton = createClient(SUPABASE_URL, SUPABASE_KEY, {
      auth: {
        // Sesión estrictamente en memoria: nunca se guarda en disco ni sobrevive recargas o cierres
        persistSession: false,
        autoRefreshToken: true,
        detectSessionInUrl: false,
      },
    });
  }
  return clientSingleton;
}
