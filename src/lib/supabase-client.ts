"use client";

import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const SUPABASE_KEY =
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ??
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ??
  "";

export const ADMIN_SESSION_TTL_DAYS = 7;
export const ADMIN_SESSION_TTL_MS = ADMIN_SESSION_TTL_DAYS * 24 * 60 * 60 * 1000;

const MODE_KEY = "pixel_cnc_admin_mode_v1"; // "7days" | "tab"
const EXP_KEY = "pixel_cnc_admin_exp_v1";

export function isSupabaseConfigured(): boolean {
  return Boolean(SUPABASE_URL && SUPABASE_KEY);
}

/**
 * Elimina cualquier token de sesión (Supabase o local) de ambos almacenamientos.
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
          key === MODE_KEY ||
          key === EXP_KEY ||
          (key.startsWith("sb-") && key.includes("auth-token"))
        ) {
          toRemove.push(key);
        }
      }
      toRemove.forEach((k) => store.removeItem(k));
    } catch {
      // Ignore storage errors
    }
  };
  cleanStorage(window.localStorage);
  cleanStorage(window.sessionStorage);
}

/**
 * Configura si la sesión actual vivirá 7 días fijos en este dispositivo o solo mientras la pestaña esté abierta.
 * Debe llamarse justo antes del signIn.
 */
export function prepareAdminSessionPersistence(remember7Days: boolean): void {
  if (typeof window === "undefined") return;
  clearPersistedAdminSessions();
  try {
    if (remember7Days) {
      window.localStorage.setItem(MODE_KEY, "7days");
      window.localStorage.setItem(EXP_KEY, String(Date.now() + ADMIN_SESSION_TTL_MS));
    } else {
      window.sessionStorage.setItem(MODE_KEY, "tab");
    }
  } catch {
    // Ignore storage errors
  }
}

/**
 * Verifica si el dispositivo tiene una sesión autorizada vigente (dentro de los 7 días o pestaña actual).
 * Si venció el plazo de 7 días, limpia todo automáticamente.
 */
export function isAdminSessionWithinWindow(): boolean {
  if (typeof window === "undefined") return false;
  try {
    if (window.sessionStorage.getItem(MODE_KEY) === "tab") {
      return true;
    }
    if (window.localStorage.getItem(MODE_KEY) === "7days") {
      const exp = Number(window.localStorage.getItem(EXP_KEY) || "0");
      if (Number.isFinite(exp) && Date.now() < exp) {
        return true;
      }
      // Caducó el límite de 7 días -> borrar tokens inmediatamente
      clearPersistedAdminSessions();
      return false;
    }
    // Si existía un token viejo sin fecha de caducidad, borrarlo por seguridad
    clearPersistedAdminSessions();
    return false;
  } catch {
    return false;
  }
}

export function getAdminSessionExpiryInfo(): {
  mode: "7days" | "tab" | "none";
  remainingDays: number;
  expiresAt?: number;
} {
  if (typeof window === "undefined") return { mode: "none", remainingDays: 0 };
  try {
    if (window.sessionStorage.getItem(MODE_KEY) === "tab") {
      return { mode: "tab", remainingDays: 0 };
    }
    if (window.localStorage.getItem(MODE_KEY) === "7days") {
      const exp = Number(window.localStorage.getItem(EXP_KEY) || "0");
      const diff = exp - Date.now();
      if (diff > 0) {
        return {
          mode: "7days",
          remainingDays: Math.max(1, Math.ceil(diff / (24 * 60 * 60 * 1000))),
          expiresAt: exp,
        };
      }
    }
  } catch {
    // ignore
  }
  return { mode: "none", remainingDays: 0 };
}

/**
 * Adaptador de almacenamiento con caducidad estricta de 7 días para Supabase Auth.
 * Impide que un refresh automático de token extienda una sesión indefinidamente.
 */
const expiringAuthStorage = {
  getItem(key: string): string | null {
    if (typeof window === "undefined") return null;
    try {
      if (window.sessionStorage.getItem(MODE_KEY) === "tab") {
        return window.sessionStorage.getItem(key);
      }
      if (window.localStorage.getItem(MODE_KEY) === "7days") {
        const exp = Number(window.localStorage.getItem(EXP_KEY) || "0");
        if (!Number.isFinite(exp) || Date.now() >= exp) {
          clearPersistedAdminSessions();
          return null;
        }
        return window.localStorage.getItem(key);
      }
      return null;
    } catch {
      return null;
    }
  },
  setItem(key: string, value: string): void {
    if (typeof window === "undefined") return;
    try {
      if (window.sessionStorage.getItem(MODE_KEY) === "tab") {
        window.sessionStorage.setItem(key, value);
        return;
      }
      if (window.localStorage.getItem(MODE_KEY) === "7days") {
        const exp = Number(window.localStorage.getItem(EXP_KEY) || "0");
        if (Number.isFinite(exp) && Date.now() < exp) {
          window.localStorage.setItem(key, value);
          return;
        }
        clearPersistedAdminSessions();
        return;
      }
      window.sessionStorage.setItem(key, value);
    } catch {
      // Ignore storage errors
    }
  },
  removeItem(key: string): void {
    if (typeof window === "undefined") return;
    try {
      window.localStorage.removeItem(key);
      window.sessionStorage.removeItem(key);
    } catch {
      // Ignore storage errors
    }
  },
};

let clientSingleton: SupabaseClient | null = null;

export function getSupabaseClient(): SupabaseClient | null {
  if (!isSupabaseConfigured()) return null;
  if (!clientSingleton) {
    clientSingleton = createClient(SUPABASE_URL, SUPABASE_KEY, {
      auth: {
        persistSession: true,
        storage: expiringAuthStorage,
        autoRefreshToken: true,
        detectSessionInUrl: false,
      },
    });
  }
  return clientSingleton;
}
