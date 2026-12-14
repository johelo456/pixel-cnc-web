"use client";

import {
  CATALOG_PRODUCTS,
  DEFAULT_ADMIN_AUTH,
  DEFAULT_CATEGORIES,
  DEFAULT_SENDER,
  SEED_CUSTOMERS,
  SEED_ORDERS,
  type AdminAuthConfig,
  type CatalogProduct,
  type CustomerProfile,
  type Order,
  type SenderConfig,
} from "@/lib/pixel-cnc-data";

export const STORE_KEY = "pixel_cnc_store_v3";
export const AUTH_SESSION_KEY = "pixel_cnc_admin_session_v2";
export const STORE_EVENT = "pixel-cnc-store-updated";

export type StoreWriteSource = "admin" | "storefront" | "system";

export interface PixelStoreSnapshot {
  orders: Order[];
  customers: CustomerProfile[];
  products: CatalogProduct[];
  categories: string[];
  sender: SenderConfig;
  adminAuth: AdminAuthConfig;
  theme?: "light" | "dark";
  palette?: "mono" | "pastel" | "ocean" | "sage";
}

export function getDefaultStore(): PixelStoreSnapshot {
  return {
    orders: SEED_ORDERS,
    customers: SEED_CUSTOMERS,
    products: CATALOG_PRODUCTS,
    categories: DEFAULT_CATEGORIES,
    sender: DEFAULT_SENDER,
    adminAuth: DEFAULT_ADMIN_AUTH,
    theme: "light",
    palette: "mono",
  };
}

export function loadPixelStore(): PixelStoreSnapshot {
  const def = getDefaultStore();
  if (typeof window === "undefined") return def;
  try {
    const raw = window.localStorage.getItem(STORE_KEY);
    if (!raw) return def;
    const parsed = JSON.parse(raw) as Partial<PixelStoreSnapshot>;
    return {
      orders: Array.isArray(parsed.orders) ? parsed.orders : def.orders,
      customers: Array.isArray(parsed.customers) ? parsed.customers : def.customers,
      products:
        Array.isArray(parsed.products) && parsed.products.length > 0
          ? parsed.products
          : def.products,
      categories:
        Array.isArray(parsed.categories) && parsed.categories.length > 0
          ? parsed.categories
          : def.categories,
      sender: parsed.sender ? { ...def.sender, ...parsed.sender } : def.sender,
      adminAuth: parsed.adminAuth
        ? { ...def.adminAuth, ...parsed.adminAuth }
        : def.adminAuth,
      theme: parsed.theme ?? def.theme,
      palette: parsed.palette ?? def.palette,
    };
  } catch {
    return def;
  }
}

export function savePixelStore(
  snapshot: PixelStoreSnapshot,
  source: StoreWriteSource = "system",
): void {
  if (typeof window === "undefined") return;
  try {
    const nextJson = JSON.stringify(snapshot);
    const prevJson = window.localStorage.getItem(STORE_KEY);
    if (prevJson === nextJson) return; // Avoid redundant writes and re-render loops!
    window.localStorage.setItem(STORE_KEY, nextJson);
    window.dispatchEvent(new CustomEvent(STORE_EVENT, { detail: { source } }));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function appendWebOrderToStore(order: Order, customer: CustomerProfile): PixelStoreSnapshot {
  const current = loadPixelStore();
  const exists = current.customers.some(
    (c) =>
      c.id === customer.id ||
      c.phone.replace(/\D/g, "") === customer.phone.replace(/\D/g, ""),
  );
  const nextCustomers = exists
    ? current.customers.map((c) =>
        c.phone.replace(/\D/g, "") === customer.phone.replace(/\D/g, "")
          ? { ...c, ...customer, id: c.id }
          : c,
      )
    : [customer, ...current.customers];

  const matchedCustomer = nextCustomers.find(
    (c) => c.phone.replace(/\D/g, "") === customer.phone.replace(/\D/g, ""),
  );
  const linkedOrder: Order = matchedCustomer
    ? { ...order, customerId: matchedCustomer.id }
    : order;

  const updated: PixelStoreSnapshot = {
    ...current,
    orders: [linkedOrder, ...current.orders],
    customers: nextCustomers,
  };
  savePixelStore(updated, "storefront");
  return updated;
}

export function nextOrderNumberFrom(orders: Order[]): number {
  const nums = orders.map((o) => Number(o.id.replace(/\D/g, "")) || 1048);
  return Math.max(1048, ...nums) + 1;
}

export function compressImageFile(file: File, maxDim = 800, quality = 0.78): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("No se pudo leer la imagen."));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("Formato de imagen inválido."));
      img.onload = () => {
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          resolve(String(reader.result));
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL("image/jpeg", quality));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}
