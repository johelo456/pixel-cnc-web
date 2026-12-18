"use client";

import {
  deleteAdminPushSubscriptionCloud,
  getSupabaseAccessToken,
  registerCustomerPushCloud,
  upsertAdminPushSubscriptionCloud,
} from "@/lib/supabase-api";
import { isSupabaseConfigured } from "@/lib/supabase-client";

const FALLBACK_VAPID_PUBLIC_KEY =
  process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ||
  "BCziBKp0KofKZJusnH6rhSMVwrTx8ExKGJMWq13e9lgSFV1rrdMbHHb9vpWrAoC91LXOe0Pi_Z0z3gEzkh6SYso";

const SOUND_PREF_KEY = "pixel_cnc_sound_alerts_v1";

export type NotificationPermissionState = NotificationPermission | "unsupported";

export interface PushServerConfig {
  reachable: boolean;
  pushConfigured: boolean;
  vapidPublicKey: string | null;
  missingSecrets: string[];
}

export interface LocalNotificationPayload {
  title: string;
  body: string;
  url?: string;
  orderId?: string | null;
  tag?: string;
  requireInteraction?: boolean;
}

/* ── Feature & Environment Detection ───────────────────────────────────── */
export function isNotificationSupported(): boolean {
  return typeof window !== "undefined" && "Notification" in window;
}

export function isPushManagerSupported(): boolean {
  return (
    typeof window !== "undefined" &&
    "serviceWorker" in navigator &&
    "PushManager" in window &&
    "Notification" in window
  );
}

export function getNotificationPermission(): NotificationPermissionState {
  if (!isNotificationSupported()) return "unsupported";
  return Notification.permission;
}

export function isIosDevice(): boolean {
  if (typeof navigator === "undefined") return false;
  const ua = navigator.userAgent || "";
  const isTouchMac = /Macintosh/i.test(ua) && navigator.maxTouchPoints > 1;
  return /iPhone|iPad|iPod/i.test(ua) || isTouchMac;
}

export function isStandalonePwa(): boolean {
  if (typeof window === "undefined") return false;
  const nav = navigator as Navigator & { standalone?: boolean };
  return (
    window.matchMedia?.("(display-mode: standalone)").matches === true ||
    nav.standalone === true
  );
}

export function detectDeviceLabel(): string {
  if (typeof navigator === "undefined") return "Dispositivo";
  const ua = navigator.userAgent || "";

  let os = "Dispositivo";
  if (/Android/i.test(ua)) os = "Celular Android";
  else if (/iPhone/i.test(ua)) os = isStandalonePwa() ? "iPhone (App)" : "iPhone";
  else if (/iPad/i.test(ua) || (/Macintosh/i.test(ua) && navigator.maxTouchPoints > 1)) os = "iPad";
  else if (/Windows/i.test(ua)) os = "PC Windows";
  else if (/Macintosh/i.test(ua)) os = "Mac";
  else if (/Linux/i.test(ua)) os = "PC Linux";

  let browser = "Navegador";
  if (/Edg\//i.test(ua)) browser = "Edge";
  else if (/OPR\/|Opera/i.test(ua)) browser = "Opera";
  else if (/Firefox\//i.test(ua)) browser = "Firefox";
  else if (/Chrome\//i.test(ua) || /CriOS/i.test(ua)) browser = "Chrome";
  else if (/Safari\//i.test(ua)) browser = "Safari";

  return `${os} · ${browser}`;
}

/* ── Sound Preference & Chime (Zero External Files) ────────────────────── */
export function getSoundEnabled(): boolean {
  if (typeof window === "undefined") return true;
  try {
    const val = window.localStorage.getItem(SOUND_PREF_KEY);
    return val === null ? true : val === "1";
  } catch {
    return true;
  }
}

export function setSoundEnabled(enabled: boolean): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(SOUND_PREF_KEY, enabled ? "1" : "0");
  } catch {
    // ignore storage errors
  }
}

export function playOrderChime(): void {
  if (typeof window === "undefined") return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    const playTone = (freq: number, start: number, duration: number, peak: number) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(peak, start + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + duration + 0.02);
    };

    // Two-note pleasant alert chime (A5 -> D6)
    playTone(880, now, 0.22, 0.16);
    playTone(1174.66, now + 0.13, 0.34, 0.18);

    window.setTimeout(() => {
      void ctx.close().catch(() => {});
    }, 700);
  } catch {
    // Autoplay blocked before user gesture — ignore silently
  }
}

/* ── Taskbar Title & PWA App Badge Sync ────────────────────────────────── */
export function syncTaskbarAndAppBadge(
  openOrdersCount: number,
  baseTitle = "PIXEL CNC — Panel de Administración",
): void {
  if (typeof document === "undefined") return;
  const count = Math.max(0, Math.round(openOrdersCount));
  document.title = count > 0 ? `(${count}) ${baseTitle}` : baseTitle;

  try {
    const nav = navigator as Navigator & {
      setAppBadge?: (contents?: number) => Promise<void>;
      clearAppBadge?: () => Promise<void>;
    };
    if (count > 0 && typeof nav.setAppBadge === "function") {
      void nav.setAppBadge(count).catch(() => {});
    } else if (count === 0 && typeof nav.clearAppBadge === "function") {
      void nav.clearAppBadge().catch(() => {});
    }
  } catch {
    // Badge API unsupported
  }

  try {
    if ("serviceWorker" in navigator && navigator.serviceWorker.controller) {
      navigator.serviceWorker.controller.postMessage({ type: "SET_BADGE", count });
    }
  } catch {
    // ignore SW message errors
  }
}

/* ── Base64URL Utilities ───────────────────────────────────────────────── */
function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const rawData = window.atob(base64);
  const buffer = new ArrayBuffer(rawData.length);
  const outputArray = new Uint8Array(buffer);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

function bufferToBase64Url(buf: ArrayBuffer | null): string {
  if (!buf) return "";
  const bytes = new Uint8Array(buf);
  let binary = "";
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return window.btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function extractSubscriptionKeys(sub: PushSubscription): {
  endpoint: string;
  p256dh: string;
  auth: string;
} | null {
  const json = sub.toJSON();
  const p256dh = json.keys?.p256dh || bufferToBase64Url(sub.getKey("p256dh"));
  const auth = json.keys?.auth || bufferToBase64Url(sub.getKey("auth"));
  if (!sub.endpoint || !p256dh || !auth) return null;
  return { endpoint: sub.endpoint, p256dh, auth };
}

/* ── Service Worker & Server Config ────────────────────────────────────── */
export async function registerPixelServiceWorker(): Promise<ServiceWorkerRegistration | null> {
  if (typeof window === "undefined" || !("serviceWorker" in navigator)) return null;
  try {
    const reg = await navigator.serviceWorker.register("/sw.js", { scope: "/" });
    return reg;
  } catch {
    return null;
  }
}

export async function getCurrentPushSubscription(): Promise<PushSubscription | null> {
  if (!isPushManagerSupported()) return null;
  try {
    const reg =
      (await navigator.serviceWorker.getRegistration("/")) ||
      (await registerPixelServiceWorker());
    if (!reg) return null;
    return await reg.pushManager.getSubscription();
  } catch {
    return null;
  }
}

export async function fetchPushServerConfig(): Promise<PushServerConfig> {
  try {
    const res = await fetch("/api/push/config", { method: "GET", cache: "no-store" });
    if (!res.ok) {
      return {
        reachable: false,
        pushConfigured: false,
        vapidPublicKey: FALLBACK_VAPID_PUBLIC_KEY,
        missingSecrets: [],
      };
    }
    const data = (await res.json()) as Partial<PushServerConfig> & { ok?: boolean };
    return {
      reachable: true,
      pushConfigured: Boolean(data.pushConfigured),
      vapidPublicKey: data.vapidPublicKey || FALLBACK_VAPID_PUBLIC_KEY,
      missingSecrets: Array.isArray(data.missingSecrets) ? data.missingSecrets : [],
    };
  } catch {
    return {
      reachable: false,
      pushConfigured: false,
      vapidPublicKey: FALLBACK_VAPID_PUBLIC_KEY,
      missingSecrets: [],
    };
  }
}

/* ── Local OS Notification (Taskbar / Android Shade / Action Center) ───── */
export async function showLocalOsNotification(
  payload: LocalNotificationPayload,
): Promise<boolean> {
  if (!isNotificationSupported() || Notification.permission !== "granted") {
    return false;
  }

  try {
    if ("serviceWorker" in navigator) {
      const reg =
        (await navigator.serviceWorker.getRegistration("/")) ||
        (await registerPixelServiceWorker());
      if (reg && typeof reg.showNotification === "function") {
        await reg.showNotification(payload.title, {
          body: payload.body,
          icon: "/icons/icon-192.png",
          badge: "/icons/badge-96.png",
          tag: payload.tag || (payload.orderId ? `order-${payload.orderId}` : `local-${Date.now()}`),
          requireInteraction: Boolean(payload.requireInteraction),
          data: {
            url: payload.url || "/admin/",
            orderId: payload.orderId || null,
          },
        });
        return true;
      }
    }
  } catch {
    // Fall back to Window Notification API below
  }

  try {
    const n = new Notification(payload.title, {
      body: payload.body,
      icon: "/icons/icon-192.png",
      badge: "/icons/badge-96.png",
      tag: payload.tag || (payload.orderId ? `order-${payload.orderId}` : `local-${Date.now()}`),
    });
    n.onclick = () => {
      window.focus();
      if (payload.url && !window.location.pathname.startsWith("/admin")) {
        window.location.href = payload.url;
      }
      n.close();
    };
    return true;
  } catch {
    return false;
  }
}

/* ── Admin Push Subscribe / Unsubscribe / Test ─────────────────────────── */
export async function subscribeAdminDevicePush(): Promise<{
  ok: boolean;
  mode: "web-push" | "local-only";
  endpoint?: string;
  tableMissing?: boolean;
  error?: string;
}> {
  if (!isNotificationSupported()) {
    return {
      ok: false,
      mode: "local-only",
      error: isIosDevice() && !isStandalonePwa()
        ? "En iPhone primero añade la app a la pantalla de inicio (Compartir → Añadir a pantalla de inicio)."
        : "Este navegador no soporta notificaciones del sistema.",
    };
  }

  let permission = Notification.permission;
  if (permission === "default") {
    permission = await Notification.requestPermission();
  }
  if (permission !== "granted") {
    return {
      ok: false,
      mode: "local-only",
      error:
        "El permiso fue bloqueado. Activa las notificaciones en el candado de la barra de direcciones del navegador.",
    };
  }

  if (!isPushManagerSupported()) {
    return { ok: true, mode: "local-only" };
  }

  const reg = await registerPixelServiceWorker();
  if (!reg) {
    return { ok: true, mode: "local-only" };
  }

  try {
    const readyReg = await navigator.serviceWorker.ready;
    const cfg = await fetchPushServerConfig();
    const vapidKey = cfg.vapidPublicKey || FALLBACK_VAPID_PUBLIC_KEY;

    let sub = await readyReg.pushManager.getSubscription();
    if (!sub) {
      sub = await readyReg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(vapidKey),
      });
    }

    const keys = extractSubscriptionKeys(sub);
    if (!keys) {
      return { ok: true, mode: "local-only" };
    }

    if (isSupabaseConfigured()) {
      const saved = await upsertAdminPushSubscriptionCloud({
        ...keys,
        deviceLabel: detectDeviceLabel(),
        userAgent: navigator.userAgent || "",
      });

      if (!saved.ok) {
        return {
          ok: true,
          mode: "local-only",
          endpoint: keys.endpoint,
          tableMissing: saved.tableMissing,
          error: saved.error,
        };
      }
    }

    return { ok: true, mode: "web-push", endpoint: keys.endpoint };
  } catch (err) {
    return {
      ok: true,
      mode: "local-only",
      error: err instanceof Error ? err.message : "No se pudo registrar Web Push en segundo plano",
    };
  }
}

export async function unsubscribeAdminDevicePush(): Promise<{ ok: boolean; endpoint?: string }> {
  const sub = await getCurrentPushSubscription();
  if (!sub) return { ok: true };
  const endpoint = sub.endpoint;
  try {
    await sub.unsubscribe();
  } catch {
    // Continue to delete from cloud even if already revoked locally
  }
  if (isSupabaseConfigured()) {
    await deleteAdminPushSubscriptionCloud(endpoint);
  }
  return { ok: true, endpoint };
}

export async function sendAdminTestPush(endpoint?: string): Promise<{
  ok: boolean;
  via: "web-push" | "local";
  sent?: number;
  message: string;
}> {
  const token = await getSupabaseAccessToken();

  if (token) {
    try {
      const res = await fetch("/api/push/test", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(endpoint ? { endpoint } : {}),
      });

      if (res.ok) {
        const data = (await res.json()) as {
          ok?: boolean;
          sent?: number;
          reason?: string;
          missingSecrets?: string[];
        };
        if (data.ok && (data.sent ?? 0) > 0) {
          if (getSoundEnabled()) playOrderChime();
          return {
            ok: true,
            via: "web-push",
            sent: data.sent,
            message: `Notificación Push real enviada a ${data.sent} dispositivo(s).`,
          };
        }
        if (data.reason === "not_configured") {
          const shown = await showLocalOsNotification({
            title: "PIXEL CNC — Alerta local activa",
            body: "La barra de tareas ya funciona con el panel abierto. Agrega VAPID_PRIVATE_KEY y SUPABASE_SECRET_KEY en Cloudflare para Push en segundo plano.",
            url: "/admin/",
            tag: "pixel-cnc-test-local",
          });
          if (getSoundEnabled()) playOrderChime();
          return {
            ok: shown,
            via: "local",
            message: shown
              ? "Alerta local mostrada. Falta configurar los 2 Secrets en Cloudflare para Push con el navegador cerrado."
              : "Falta configurar los 2 Secrets en Cloudflare y conceder permiso al navegador.",
          };
        }
      }
    } catch {
      // Fallback to local OS notification below
    }
  }

  const shown = await showLocalOsNotification({
    title: "PIXEL CNC — Prueba de notificación",
    body: "Las alertas de barra de tareas y celular están activas en este dispositivo.",
    url: "/admin/",
    tag: "pixel-cnc-test-local",
  });
  if (getSoundEnabled()) playOrderChime();

  return {
    ok: shown,
    via: "local",
    message: shown
      ? "Notificación de prueba mostrada en tu sistema."
      : "Activa el permiso de notificaciones en tu navegador para ver la alerta.",
  };
}

/* ── Storefront Order Trigger & Customer Status Opt-In ─────────────────── */
export async function triggerOrderPushNotification(orderId: string): Promise<void> {
  if (!orderId) return;
  try {
    await fetch("/api/push/notify-order", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ orderId }),
      keepalive: true,
    });
  } catch {
    // Non-blocking: order is already saved in Supabase
  }
}

export async function notifyCustomerStatusPush(
  orderId: string,
  status: string,
  statusLabel: string,
): Promise<void> {
  if (!orderId || !status) return;
  const token = await getSupabaseAccessToken();
  if (!token) return;
  try {
    await fetch("/api/push/notify-status", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ orderId, status, statusLabel }),
      keepalive: true,
    });
  } catch {
    // Non-blocking
  }
}

export async function notifyCustomersNewProductPush(product: {
  id: string;
  name: string;
  category: string;
  price: number;
  pricingMode: string;
}): Promise<{ ok: boolean; sent: number; totalSubscriptions: number }> {
  const token = await getSupabaseAccessToken();
  if (!token) return { ok: false, sent: 0, totalSubscriptions: 0 };
  try {
    const res = await fetch("/api/push/notify-new-product", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        productId: product.id,
        name: product.name,
        category: product.category,
        price: product.price,
        pricingMode: product.pricingMode,
      }),
    });
    if (!res.ok) return { ok: false, sent: 0, totalSubscriptions: 0 };
    const data = (await res.json()) as {
      ok?: boolean;
      sent?: number;
      totalSubscriptions?: number;
    };
    return {
      ok: Boolean(data.ok),
      sent: Number(data.sent ?? 0),
      totalSubscriptions: Number(data.totalSubscriptions ?? 0),
    };
  } catch {
    return { ok: false, sent: 0, totalSubscriptions: 0 };
  }
}

export async function trySilentCustomerPushRefresh(orderId: string): Promise<boolean> {
  if (!orderId || !isPushManagerSupported()) return false;
  if (Notification.permission !== "granted") return false;
  const res = await subscribeCustomerOrderPush(orderId);
  return res.ok;
}

export async function subscribeCustomerOrderPush(orderId: string): Promise<{
  ok: boolean;
  error?: string;
}> {
  if (!orderId) return { ok: false, error: "Pedido inválido" };
  if (!isPushManagerSupported()) {
    return {
      ok: false,
      error: "Tu navegador no permite notificaciones en segundo plano.",
    };
  }

  let permission = Notification.permission;
  if (permission === "default") {
    permission = await Notification.requestPermission();
  }
  if (permission !== "granted") {
    return {
      ok: false,
      error: "Permiso no concedido. Te contactaremos igualmente por WhatsApp.",
    };
  }

  const reg = await registerPixelServiceWorker();
  if (!reg) return { ok: false, error: "No se pudo inicializar el servicio de avisos." };

  try {
    const readyReg = await navigator.serviceWorker.ready;
    const cfg = await fetchPushServerConfig();
    const vapidKey = cfg.vapidPublicKey || FALLBACK_VAPID_PUBLIC_KEY;

    let sub = await readyReg.pushManager.getSubscription();
    if (!sub) {
      sub = await readyReg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(vapidKey),
      });
    }

    const keys = extractSubscriptionKeys(sub);
    if (!keys) return { ok: false, error: "No se pudo leer la suscripción del dispositivo." };

    const saved = await registerCustomerPushCloud({
      orderId,
      ...keys,
      deviceLabel: detectDeviceLabel(),
      userAgent: navigator.userAgent || "",
    });

    if (!saved) {
      return {
        ok: false,
        error: "No se pudo activar el aviso automático. Te avisaremos por WhatsApp.",
      };
    }

    return { ok: true };
  } catch {
    return {
      ok: false,
      error: "No se pudo activar el aviso automático en este navegador.",
    };
  }
}
