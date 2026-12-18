"use client";

import { useState, type FormEvent } from "react";
import { motion } from "motion/react";
import { ArrowLeft, Cloud, Eye, EyeOff, Loader2, Lock, ShieldCheck } from "lucide-react";
import type { AdminAuthConfig } from "@/lib/pixel-cnc-data";
import {
  ADMIN_SESSION_TTL_DAYS,
  isSupabaseConfigured,
  prepareAdminSessionPersistence,
} from "@/lib/supabase-client";
import { signInSupabaseAdmin } from "@/lib/supabase-api";

interface AdminAuthGateProps {
  credentials: AdminAuthConfig;
  storeName: string;
  onSuccess: (remember7Days: boolean, email?: string) => void;
}

export function AdminAuthGate({ credentials, storeName, onSuccess }: AdminAuthGateProps) {
  const cloudMode = isSupabaseConfigured();
  const [user, setUser] = useState("");
  const [pass, setPass] = useState("");
  const [showPass, setShowPass] = useState(false);
  const [remember7Days, setRemember7Days] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError("");

    if (!user.trim() || !pass.trim()) {
      setError(cloudMode ? "Ingresa tu correo y contraseña." : "Ingresa usuario y contraseña.");
      return;
    }

    if (cloudMode) {
      setLoading(true);
      prepareAdminSessionPersistence(remember7Days);
      const res = await signInSupabaseAdmin(user.trim(), pass);
      setLoading(false);
      if (res.ok) {
        onSuccess(remember7Days, res.email);
      } else {
        setError(res.error || "Correo o contraseña incorrectos.");
      }
      return;
    }

    // Offline local fallback (solo si no existe configuración de Supabase)
    if (!credentials.password) {
      setError("Configura Supabase Authentication para ingresar al panel.");
      return;
    }
    const u = user.trim().toLowerCase();
    if (u === credentials.username.trim().toLowerCase() && pass.trim() === credentials.password) {
      prepareAdminSessionPersistence(remember7Days);
      onSuccess(remember7Days);
    } else {
      setError("Usuario o contraseña incorrectos. Verifica tus datos de acceso.");
    }
  };

  return (
    <div className="relative flex min-h-[100dvh] w-full items-center justify-center overflow-hidden bg-[#efefed] px-4 py-10 text-[#121212]">
      {/* Subtle Corbel ambient mesh */}
      <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden" aria-hidden="true">
        <div
          className="absolute -left-24 -top-24 h-[460px] w-[460px] rounded-full blur-3xl"
          style={{ background: "radial-gradient(circle, rgba(247,90,1,0.14), transparent 70%)" }}
        />
        <div
          className="absolute -bottom-32 -right-24 h-[520px] w-[520px] rounded-full blur-3xl"
          style={{ background: "radial-gradient(circle, rgba(42,111,154,0.14), transparent 70%)" }}
        />
      </div>

      <motion.div
        initial={{ opacity: 0, y: 20, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
        className="w-full max-w-[420px]"
      >
        <div className="mb-4 flex items-center justify-between">
          <a
            href="/"
            className="inline-flex items-center gap-1.5 rounded-full bg-white/80 px-3.5 py-1.5 text-xs font-semibold text-[#4f4f4c] shadow-sm ring-1 ring-black/10 transition hover:bg-white hover:text-[#121212]"
          >
            <ArrowLeft size={14} /> Volver a la tienda
          </a>
          <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#5f5f5c]">
            {cloudMode ? (
              <>
                <Cloud size={14} className="text-emerald-600" /> Supabase Auth
              </>
            ) : (
              <>
                <ShieldCheck size={14} className="text-[#F75A01]" /> Acceso privado
              </>
            )}
          </span>
        </div>

        <div className="rounded-[28px] bg-white/85 p-6 sm:p-7 shadow-[0_24px_60px_-24px_rgba(18,18,18,0.22)] ring-1 ring-black/[0.08] backdrop-blur-xl">
          <div className="flex items-center gap-3 pb-5 border-b border-black/[0.07]">
            <span className="grid h-12 w-12 flex-none place-items-center rounded-2xl bg-[#151515] p-2 shadow-sm">
              <img src="/images/logo_pixel_cnc.svg" alt={storeName} className="h-full w-full object-contain" />
            </span>
            <div>
              <h1 className="text-[20px] font-bold tracking-tight leading-tight">Panel de Administración</h1>
              <p className="text-xs font-medium text-[#636360]">{storeName} · Pedidos, catálogo y envíos</p>
            </div>
          </div>

          <form onSubmit={handleSubmit} autoComplete="off" className="mt-5 grid gap-4">
            <label className="grid gap-1.5">
              <span className="text-xs font-semibold text-[#4f4f4c]">
                {cloudMode ? "Correo del administrador" : "Usuario del administrador"}
              </span>
              <input
                type={cloudMode ? "email" : "text"}
                autoComplete="off"
                className="h-11 w-full rounded-2xl border border-black/15 bg-white px-4 text-sm font-medium outline-none transition focus:border-[#121212] focus:ring-2 focus:ring-black/10"
                placeholder={cloudMode ? "correo@ejemplo.com" : "Usuario"}
                value={user}
                onChange={(e) => setUser(e.target.value)}
                disabled={loading}
              />
            </label>

            <label className="grid gap-1.5">
              <span className="text-xs font-semibold text-[#4f4f4c]">Contraseña</span>
              <div className="relative">
                <input
                  type={showPass ? "text" : "password"}
                  autoComplete="new-password"
                  className="h-11 w-full rounded-2xl border border-black/15 bg-white pl-4 pr-11 text-sm font-medium outline-none transition focus:border-[#121212] focus:ring-2 focus:ring-black/10"
                  placeholder="••••••••"
                  value={pass}
                  onChange={(e) => setPass(e.target.value)}
                  disabled={loading}
                />
                <button
                  type="button"
                  onClick={() => setShowPass((v) => !v)}
                  aria-label={showPass ? "Ocultar contraseña" : "Ver contraseña"}
                  className="absolute right-2.5 top-1/2 grid h-8 w-8 -translate-y-1/2 place-items-center rounded-full text-[#636360] hover:bg-black/5 cursor-pointer"
                >
                  {showPass ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </label>

            <label className="flex cursor-pointer items-start gap-2.5 rounded-2xl bg-[#f5f5f3] p-3 text-xs font-medium text-[#3f3f3c] ring-1 ring-black/[0.05]">
              <input
                type="checkbox"
                checked={remember7Days}
                onChange={(e) => setRemember7Days(e.target.checked)}
                className="mt-0.5 h-4 w-4 accent-[#121212]"
              />
              <span>
                <b className="block text-[#121212]">Recordar este dispositivo por {ADMIN_SESSION_TTL_DAYS} días</b>
                <span className="text-[11px] text-[#636360]">
                  Desmárcalo si estás en un PC prestado (se cerrará al salir). Al cumplirse {ADMIN_SESSION_TTL_DAYS} días vuelve a pedir clave automáticamente.
                </span>
              </span>
            </label>

            {error && (
              <p className="rounded-xl bg-red-50 px-3.5 py-2.5 text-xs font-semibold text-red-700 ring-1 ring-red-200">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={loading}
              className="mt-1 inline-flex h-12 w-full items-center justify-center gap-2 rounded-full bg-[#121212] text-sm font-bold text-white shadow-md transition hover:bg-[#F75A01] active:scale-[0.99] disabled:opacity-60 cursor-pointer"
            >
              {loading ? <Loader2 size={16} className="animate-spin" /> : <Lock size={15} />}
              {loading ? "Verificando acceso..." : "Ingresar al panel"}
            </button>
          </form>

          <p className="mt-4 flex items-center justify-center gap-1.5 text-center text-[11.5px] text-[#636360]">
            <ShieldCheck size={13} className="text-emerald-700" />
            Acceso protegido con caducidad automática de {ADMIN_SESSION_TTL_DAYS} días.
          </p>
        </div>
      </motion.div>
    </div>
  );
}
