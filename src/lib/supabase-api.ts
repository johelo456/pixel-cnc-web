"use client";

import {
  CATALOG_PRODUCTS,
  DEFAULT_CATEGORIES,
  DEFAULT_SENDER,
  SEED_CUSTOMERS,
  SEED_ORDERS,
  type CatalogProduct,
  type CustomerProfile,
  type Order,
  type SenderConfig,
} from "@/lib/pixel-cnc-data";
import { getSupabaseClient, isSupabaseConfigured } from "@/lib/supabase-client";
import { appendWebOrderToStore, compressImageFile } from "@/lib/store-sync";
import type { QuoteCalculatorConfig } from "@/lib/quote-calculator";
import type { ProductShippingRulesMap } from "@/lib/shipping-quotes";

/* ── Row <-> Domain Mappers ────────────────────────────────────────────── */
type DbRow = Record<string, unknown>;

function minutesSince(iso?: unknown): number {
  if (typeof iso !== "string" || !iso) return 0;
  const diff = (Date.now() - new Date(iso).getTime()) / 60000;
  return Math.max(0, Math.round(diff));
}

function rowToProduct(r: DbRow): CatalogProduct {
  return {
    id: String(r.id),
    name: String(r.name ?? ""),
    category: String(r.category ?? "Rosas y Madres"),
    description: String(r.description ?? ""),
    pricingMode: (r.pricing_mode as CatalogProduct["pricingMode"]) || "fixed",
    displayStyle: (r.display_style as CatalogProduct["displayStyle"]) || "grid",
    price: Number(r.price ?? 0),
    originalPrice: r.original_price != null ? Number(r.original_price) : undefined,
    wholesalePrice: r.wholesale_price != null ? Number(r.wholesale_price) : undefined,
    minWholesale: r.min_wholesale != null ? Number(r.min_wholesale) : undefined,
    quoteNote: r.quote_note ? String(r.quote_note) : undefined,
    customQuote: r.pricing_mode === "quote",
    image: String(r.image ?? "/images/logo_pixel_cnc_hd.png"),
    realPhoto: r.real_photo ? String(r.real_photo) : undefined,
    dimensions: r.dimensions ? String(r.dimensions) : undefined,
    material: r.material ? String(r.material) : undefined,
    leadTime: r.lead_time ? String(r.lead_time) : undefined,
    badge: r.badge ? String(r.badge) : undefined,
    specifications: Array.isArray(r.specifications) ? (r.specifications as string[]) : [],
    variants: Array.isArray(r.variants) && r.variants.length > 0 ? (r.variants as CatalogProduct["variants"]) : undefined,
    allowCustomText: r.allow_custom_text !== false,
    customTextLabel: r.custom_text_label ? String(r.custom_text_label) : undefined,
    customTextPlaceholder: r.custom_text_placeholder ? String(r.custom_text_placeholder) : undefined,
    allowPhotoRef: Boolean(r.allow_photo_ref),
    rating: r.rating != null ? Number(r.rating) : 4.9,
    soldCount: r.sold_count != null ? Number(r.sold_count) : 0,
    active: r.active !== false,
    hue: Number(r.hue ?? 20),
  };
}

function productToRow(p: CatalogProduct, sortOrder = 0): DbRow {
  return {
    id: p.id,
    name: p.name,
    category: p.category,
    description: p.description || "",
    pricing_mode: p.pricingMode,
    display_style: p.displayStyle,
    price: Math.round(p.price),
    original_price: p.originalPrice != null ? Math.round(p.originalPrice) : null,
    wholesale_price: p.wholesalePrice != null ? Math.round(p.wholesalePrice) : null,
    min_wholesale: p.minWholesale ?? null,
    quote_note: p.quoteNote ?? null,
    image: p.image,
    real_photo: p.realPhoto || null,
    dimensions: p.dimensions || null,
    material: p.material || null,
    lead_time: p.leadTime || null,
    badge: p.badge || null,
    specifications: p.specifications || [],
    variants: p.variants && p.variants.length > 0 ? p.variants : null,
    allow_custom_text: p.allowCustomText !== false,
    custom_text_label: p.customTextLabel || null,
    custom_text_placeholder: p.customTextPlaceholder || null,
    allow_photo_ref: Boolean(p.allowPhotoRef),
    rating: p.rating ?? 4.9,
    sold_count: p.soldCount ?? 0,
    active: p.active !== false,
    hue: p.hue ?? 20,
    sort_order: sortOrder,
    updated_at: new Date().toISOString(),
  };
}

function rowToCustomer(r: DbRow): CustomerProfile {
  return {
    id: String(r.id),
    fullName: String(r.full_name ?? ""),
    phone: String(r.phone ?? ""),
    documentId: String(r.document_id ?? ""),
    address: String(r.address ?? ""),
    neighborhood: String(r.neighborhood ?? ""),
    city: String(r.city ?? "Bucaramanga"),
    department: String(r.department ?? "Santander"),
    segment: (r.segment as CustomerProfile["segment"]) || "Detal",
    hue: Number(r.hue ?? 200),
    notes: r.notes ? String(r.notes) : undefined,
  };
}

function customerToRow(c: CustomerProfile): DbRow {
  return {
    id: c.id,
    full_name: c.fullName,
    phone: c.phone,
    document_id: c.documentId || "",
    address: c.address || "",
    neighborhood: c.neighborhood || "",
    city: c.city || "Bucaramanga",
    department: c.department || "Santander",
    segment: c.segment || "Detal",
    hue: c.hue ?? 200,
    notes: c.notes || null,
    updated_at: new Date().toISOString(),
  };
}

function rowToOrder(r: DbRow): Order {
  return {
    id: String(r.id),
    customerId: String(r.customer_id ?? ""),
    customerName: String(r.customer_name ?? ""),
    hue: Number(r.hue ?? 200),
    channel: (r.channel as Order["channel"]) || "web",
    deliveryType: (r.delivery_type as Order["deliveryType"]) || "envio",
    paymentMethod: String(r.payment_method ?? "Nequi"),
    paymentPaid: Boolean(r.payment_paid),
    status: (r.status as Order["status"]) || "pendiente",
    placed: minutesSince(r.created_at),
    createdAt: typeof r.created_at === "string" && r.created_at ? r.created_at : undefined,
    shippingCost: Number(r.shipping_cost ?? 0),
    lines: Array.isArray(r.lines) ? (r.lines as Order["lines"]) : [],
    shipping: (r.shipping as Order["shipping"]) || {
      fullName: String(r.customer_name ?? ""),
      phone: "",
      documentId: "",
      address: "",
      neighborhood: "",
      city: "Bucaramanga",
      department: "Santander",
      carrier: "Inter Rapidísimo",
      packages: 1,
      fragile: true,
    },
    history: Array.isArray(r.history) ? (r.history as Order["history"]) : [],
  };
}

function orderToRow(o: Order): DbRow {
  return {
    id: o.id,
    customer_id: o.customerId,
    customer_name: o.customerName,
    hue: o.hue ?? 200,
    channel: o.channel,
    delivery_type: o.deliveryType,
    payment_method: o.paymentMethod,
    payment_paid: o.paymentPaid,
    status: o.status,
    shipping_cost: Math.round(o.shippingCost),
    lines: o.lines,
    shipping: o.shipping,
    history: o.history,
    updated_at: new Date().toISOString(),
  };
}

function isMissingTableError(err: { code?: string; message?: string } | null | undefined): boolean {
  if (!err) return false;
  return (
    err.code === "42P01" ||
    err.code === "PGRST205" ||
    Boolean(err.message?.includes("does not exist")) ||
    Boolean(err.message?.includes("Could not find the table"))
  );
}

/* ── Auth Helpers ──────────────────────────────────────────────────────── */
export async function signInSupabaseAdmin(email: string, password: string): Promise<{ ok: boolean; error?: string; email?: string }> {
  const sb = getSupabaseClient();
  if (!sb) return { ok: false, error: "Supabase no está configurado." };
  const { data, error } = await sb.auth.signInWithPassword({ email: email.trim(), password });
  if (error) {
    if (error.message.toLowerCase().includes("invalid login")) {
      return { ok: false, error: "Correo o contraseña incorrectos." };
    }
    return { ok: false, error: error.message };
  }
  return { ok: true, email: data.user?.email ?? email };
}

export async function signOutSupabaseAdmin(): Promise<void> {
  const sb = getSupabaseClient();
  if (sb) await sb.auth.signOut();
}

export async function getSupabaseAdminSession(): Promise<{ authenticated: boolean; email?: string }> {
  const sb = getSupabaseClient();
  if (!sb) return { authenticated: false };
  const { data } = await sb.auth.getSession();
  return {
    authenticated: Boolean(data.session),
    email: data.session?.user?.email ?? undefined,
  };
}

export async function getSupabaseAccessToken(): Promise<string | null> {
  const sb = getSupabaseClient();
  if (!sb) return null;
  const { data } = await sb.auth.getSession();
  return data.session?.access_token ?? null;
}

export async function updateSupabaseAdminPassword(newPassword: string): Promise<{ ok: boolean; error?: string }> {
  const sb = getSupabaseClient();
  if (!sb) return { ok: false, error: "Supabase no está configurado." };
  const { error } = await sb.auth.updateUser({ password: newPassword });
  if (error) return { ok: false, error: error.message };
  return { ok: true };
}

/* ── Public Storefront Fetch & Order Submit ────────────────────────────── */
export async function fetchPublicStorefrontFromCloud(): Promise<{
  fromCloud: boolean;
  products: CatalogProduct[];
  categories: string[];
  sender: SenderConfig;
} | null> {
  const sb = getSupabaseClient();
  if (!sb) return null;

  const [prodsRes, catsRes, setRes] = await Promise.all([
    sb.from("products").select("*").eq("active", true).order("sort_order", { ascending: true }),
    sb.from("categories").select("*").order("sort_order", { ascending: true }),
    sb.from("store_settings").select("*").in("id", ["default", "product_galleries"]),
  ]);

  if (prodsRes.error || catsRes.error) {
    return null; // Table not created yet -> gracefully fall back to local catalog
  }

  const settingsRows = (setRes.data ?? []) as DbRow[];
  const defaultRow = settingsRows.find((r) => String(r.id) === "default");
  const galleriesRow = settingsRows.find((r) => String(r.id) === "product_galleries");
  const galleriesMap =
    galleriesRow?.sender && typeof galleriesRow.sender === "object" && !Array.isArray(galleriesRow.sender)
      ? (galleriesRow.sender as Record<string, string[]>)
      : {};

  const products = (prodsRes.data ?? []).map((r) => {
    const prod = rowToProduct(r as DbRow);
    const extra = Array.isArray(galleriesMap[prod.id])
      ? galleriesMap[prod.id].filter((u) => typeof u === "string" && u.trim() && u !== prod.image)
      : [];
    return extra.length > 0 ? { ...prod, gallery: extra } : prod;
  });
  const categories = (catsRes.data ?? []).map((r) => String((r as DbRow).name));
  const sender =
    defaultRow?.sender && Object.keys(defaultRow.sender as object).length > 0
      ? { ...DEFAULT_SENDER, ...(defaultRow.sender as Partial<SenderConfig>) }
      : DEFAULT_SENDER;

  // If DB is brand new (empty before first admin login), show default catalog cleanly
  if (products.length === 0) {
    return {
      fromCloud: true,
      products: CATALOG_PRODUCTS,
      categories: categories.length ? categories : DEFAULT_CATEGORIES,
      sender,
    };
  }

  return {
    fromCloud: true,
    products,
    categories: categories.length ? categories : DEFAULT_CATEGORIES,
    sender,
  };
}

export async function submitWebOrderToCloud(
  order: Order,
  customer: CustomerProfile,
): Promise<{ orderId: string; syncedToCloud: boolean }> {
  const sb = getSupabaseClient();
  if (sb) {
    const { data, error } = await sb.rpc("submit_web_order", {
      p_customer: {
        fullName: customer.fullName,
        phone: customer.phone,
        documentId: customer.documentId,
        address: customer.address,
        neighborhood: customer.neighborhood,
        city: customer.city,
        department: customer.department,
        hue: customer.hue,
      },
      p_delivery_type: order.deliveryType,
      p_payment_method: order.paymentMethod,
      p_shipping_cost: Math.round(order.shippingCost),
      p_lines: order.lines,
      p_shipping: order.shipping,
    });

    if (!error && typeof data === "string" && data.trim()) {
      return { orderId: data.trim(), syncedToCloud: true };
    }
  }

  // Fallback to localStorage if schema hasn't been executed yet or offline
  appendWebOrderToStore(order, customer);
  return { orderId: order.id, syncedToCloud: false };
}

/* ── Admin Fetch, Auto-Seed, CRUD & Storage Upload ─────────────────────── */
export interface AdminCloudLoadResult {
  connected: boolean;
  schemaMissing?: boolean;
  seededCatalog?: boolean;
  orders: Order[];
  customers: CustomerProfile[];
  products: CatalogProduct[];
  categories: string[];
  sender: SenderConfig;
  theme?: "light" | "dark";
  palette?: "mono" | "pastel" | "ocean" | "sage";
}

export async function fetchAdminDataFromCloud(): Promise<AdminCloudLoadResult | null> {
  const sb = getSupabaseClient();
  if (!sb) return null;

  const [ordersRes, custRes, prodsRes, catsRes, setRes] = await Promise.all([
    sb.from("orders").select("*").order("created_at", { ascending: false }),
    sb.from("customers").select("*").order("created_at", { ascending: false }),
    sb.from("products").select("*").order("sort_order", { ascending: true }),
    sb.from("categories").select("*").order("sort_order", { ascending: true }),
    sb.from("store_settings").select("*").in("id", ["default", "product_galleries"]),
  ]);

  if (
    isMissingTableError(ordersRes.error) ||
    isMissingTableError(prodsRes.error) ||
    isMissingTableError(catsRes.error)
  ) {
    return {
      connected: false,
      schemaMissing: true,
      orders: SEED_ORDERS,
      customers: SEED_CUSTOMERS,
      products: CATALOG_PRODUCTS,
      categories: DEFAULT_CATEGORIES,
      sender: DEFAULT_SENDER,
    };
  }

  if (ordersRes.error || custRes.error || prodsRes.error || catsRes.error) {
    return null;
  }

  const settingsRows = (setRes.data ?? []) as DbRow[];
  const settingsRow = settingsRows.find((r) => String(r.id) === "default") ?? null;
  const galleriesRow = settingsRows.find((r) => String(r.id) === "product_galleries") ?? null;
  const galleriesMap =
    galleriesRow?.sender && typeof galleriesRow.sender === "object" && !Array.isArray(galleriesRow.sender)
      ? (galleriesRow.sender as Record<string, string[]>)
      : {};

  let products = (prodsRes.data ?? []).map((r) => {
    const prod = rowToProduct(r as DbRow);
    const extra = Array.isArray(galleriesMap[prod.id])
      ? galleriesMap[prod.id].filter((u) => typeof u === "string" && u.trim() && u !== prod.image)
      : [];
    return extra.length > 0 ? { ...prod, gallery: extra } : prod;
  });
  let categories = (catsRes.data ?? []).map((r) => String((r as DbRow).name));
  const orders = (ordersRes.data ?? []).map((r) => rowToOrder(r as DbRow));
  const customers = (custRes.data ?? []).map((r) => rowToCustomer(r as DbRow));
  let sender =
    settingsRow?.sender && Object.keys(settingsRow.sender as object).length > 0
      ? { ...DEFAULT_SENDER, ...(settingsRow.sender as Partial<SenderConfig>) }
      : DEFAULT_SENDER;

  let seededCatalog = false;

  // First-time auto-seed: push PIXEL CNC's real catalog, categories & sender to Supabase automatically!
  if (products.length === 0 && categories.length === 0) {
    await sb.from("categories").upsert(
      DEFAULT_CATEGORIES.map((name, i) => ({ name, sort_order: i })),
      { onConflict: "name" },
    );
    await sb.from("products").upsert(
      CATALOG_PRODUCTS.map((p, i) => productToRow(p, i)),
      { onConflict: "id" },
    );
    await sb.from("store_settings").upsert(
      { id: "default", sender: DEFAULT_SENDER, theme: "light", palette: "mono" },
      { onConflict: "id" },
    );
    products = CATALOG_PRODUCTS;
    categories = DEFAULT_CATEGORIES;
    sender = DEFAULT_SENDER;
    seededCatalog = true;
  }

  return {
    connected: true,
    seededCatalog,
    orders,
    customers,
    products,
    categories: categories.length ? categories : DEFAULT_CATEGORIES,
    sender,
    theme: (settingsRow?.theme as "light" | "dark") || undefined,
    palette: (settingsRow?.palette as "mono" | "pastel" | "ocean" | "sage") || undefined,
  };
}

export async function seedDemoOrdersToCloud(): Promise<boolean> {
  const sb = getSupabaseClient();
  if (!sb) return false;
  const { error: cErr } = await sb.from("customers").upsert(
    SEED_CUSTOMERS.map(customerToRow),
    { onConflict: "id" },
  );
  const { error: oErr } = await sb.from("orders").upsert(
    SEED_ORDERS.map(orderToRow),
    { onConflict: "id" },
  );
  return !cErr && !oErr;
}

export async function upsertProductCloud(p: CatalogProduct): Promise<void> {
  const sb = getSupabaseClient();
  if (!sb) return;
  await sb.from("products").upsert(productToRow(p, 0), { onConflict: "id" });

  // Guardar galería adicional en store_settings (id = "product_galleries", cero migración SQL)
  const cleanGallery = (p.gallery || []).filter((u) => typeof u === "string" && u.trim() && u !== p.image).slice(0, 9);
  const { data } = await sb.from("store_settings").select("sender").eq("id", "product_galleries").maybeSingle();
  const prevMap =
    data && (data as DbRow).sender && typeof (data as DbRow).sender === "object" && !Array.isArray((data as DbRow).sender)
      ? { ...((data as DbRow).sender as Record<string, string[]>) }
      : {};
  const hadEntry = p.id in prevMap;
  if (cleanGallery.length > 0) {
    prevMap[p.id] = cleanGallery;
    await sb.from("store_settings").upsert(
      { id: "product_galleries", sender: prevMap, theme: "light", palette: "mono", updated_at: new Date().toISOString() },
      { onConflict: "id" },
    );
  } else if (hadEntry) {
    delete prevMap[p.id];
    await sb.from("store_settings").upsert(
      { id: "product_galleries", sender: prevMap, theme: "light", palette: "mono", updated_at: new Date().toISOString() },
      { onConflict: "id" },
    );
  }
}

export async function deleteProductCloud(id: string): Promise<void> {
  const sb = getSupabaseClient();
  if (!sb) return;
  await sb.from("products").delete().eq("id", id);

  const { data } = await sb.from("store_settings").select("sender").eq("id", "product_galleries").maybeSingle();
  const prevMap =
    data && (data as DbRow).sender && typeof (data as DbRow).sender === "object" && !Array.isArray((data as DbRow).sender)
      ? { ...((data as DbRow).sender as Record<string, string[]>) }
      : {};
  if (id in prevMap) {
    delete prevMap[id];
    await sb.from("store_settings").upsert(
      { id: "product_galleries", sender: prevMap, theme: "light", palette: "mono", updated_at: new Date().toISOString() },
      { onConflict: "id" },
    );
  }
}

export async function addCategoryCloud(name: string, sortOrder: number): Promise<void> {
  const sb = getSupabaseClient();
  if (!sb) return;
  await sb.from("categories").upsert({ name, sort_order: sortOrder }, { onConflict: "name" });
}

export async function deleteCategoryCloud(name: string): Promise<void> {
  const sb = getSupabaseClient();
  if (!sb) return;
  await sb.from("categories").delete().eq("name", name);
}

export async function upsertCustomerCloud(c: CustomerProfile): Promise<void> {
  const sb = getSupabaseClient();
  if (!sb) return;
  await sb.from("customers").upsert(customerToRow(c), { onConflict: "id" });
}

export async function upsertOrderCloud(o: Order): Promise<void> {
  const sb = getSupabaseClient();
  if (!sb) return;
  await sb.from("orders").upsert(orderToRow(o), { onConflict: "id" });
}

export async function deleteOrderCloud(id: string): Promise<void> {
  const sb = getSupabaseClient();
  if (!sb) return;
  await sb.from("orders").delete().eq("id", id);
}

export async function saveStoreSettingsCloud(
  sender: SenderConfig,
  theme: "light" | "dark",
  palette: "mono" | "pastel" | "ocean" | "sage",
): Promise<void> {
  const sb = getSupabaseClient();
  if (!sb) return;
  await sb.from("store_settings").upsert(
    { id: "default", sender, theme, palette, updated_at: new Date().toISOString() },
    { onConflict: "id" },
  );
}

/**
 * Compresses an uploaded image and pushes it to Supabase Storage ("pixel-cnc-images").
 * Falls back cleanly to a lightweight compressed JPEG DataURL if Storage isn't ready yet.
 */
export async function uploadProductImageSmart(file: File): Promise<string> {
  const compressedDataUrl = await compressImageFile(file, 960, 0.82);
  const sb = getSupabaseClient();
  if (!sb || !isSupabaseConfigured()) return compressedDataUrl;

  try {
    const res = await fetch(compressedDataUrl);
    const blob = await res.blob();
    const fileName = `prod-${Date.now()}-${Math.random().toString(36).slice(2, 7)}.jpg`;
    const { error } = await sb.storage
      .from("pixel-cnc-images")
      .upload(fileName, blob, { contentType: "image/jpeg", upsert: false });

    if (error) return compressedDataUrl;
    const { data } = sb.storage.from("pixel-cnc-images").getPublicUrl(fileName);
    return data?.publicUrl || compressedDataUrl;
  } catch {
    return compressedDataUrl;
  }
}

export interface PushDeviceRecord {
  endpoint: string;
  deviceLabel: string;
  userAgent: string;
  updatedAt: string;
}

export async function listAdminPushSubscriptionsCloud(): Promise<{
  supported: boolean;
  tableMissing?: boolean;
  devices: PushDeviceRecord[];
}> {
  const sb = getSupabaseClient();
  if (!sb) return { supported: false, devices: [] };

  const { data, error } = await sb
    .from("push_subscriptions")
    .select("endpoint, device_label, user_agent, updated_at")
    .eq("role", "admin")
    .order("updated_at", { ascending: false });

  if (error) {
    if (isMissingTableError(error)) {
      return { supported: true, tableMissing: true, devices: [] };
    }
    return { supported: true, devices: [] };
  }

  const devices: PushDeviceRecord[] = (data ?? []).map((r) => {
    const row = r as DbRow;
    return {
      endpoint: String(row.endpoint ?? ""),
      deviceLabel: String(row.device_label ?? "Dispositivo"),
      userAgent: String(row.user_agent ?? ""),
      updatedAt: String(row.updated_at ?? ""),
    };
  });

  return { supported: true, devices };
}

export async function upsertAdminPushSubscriptionCloud(sub: {
  endpoint: string;
  p256dh: string;
  auth: string;
  deviceLabel: string;
  userAgent: string;
}): Promise<{ ok: boolean; tableMissing?: boolean; error?: string }> {
  const sb = getSupabaseClient();
  if (!sb) return { ok: false, error: "Supabase no configurado" };

  const { error } = await sb.from("push_subscriptions").upsert(
    {
      endpoint: sub.endpoint,
      p256dh: sub.p256dh,
      auth: sub.auth,
      role: "admin",
      order_id: null,
      device_label: sub.deviceLabel,
      user_agent: sub.userAgent.slice(0, 200),
      updated_at: new Date().toISOString(),
    },
    { onConflict: "endpoint" },
  );

  if (error) {
    if (isMissingTableError(error)) {
      return { ok: false, tableMissing: true, error: "Falta ejecutar supabase/push_notifications.sql" };
    }
    return { ok: false, error: error.message };
  }

  return { ok: true };
}

export async function deleteAdminPushSubscriptionCloud(endpoint: string): Promise<boolean> {
  const sb = getSupabaseClient();
  if (!sb) return false;
  const { error } = await sb.from("push_subscriptions").delete().eq("endpoint", endpoint);
  return !error;
}

export async function registerCustomerPushCloud(params: {
  orderId: string;
  endpoint: string;
  p256dh: string;
  auth: string;
  deviceLabel: string;
  userAgent: string;
}): Promise<boolean> {
  const sb = getSupabaseClient();
  if (!sb) return false;
  const { data, error } = await sb.rpc("register_customer_push", {
    p_order_id: params.orderId,
    p_endpoint: params.endpoint,
    p_p256dh: params.p256dh,
    p_auth: params.auth,
    p_device_label: params.deviceLabel,
    p_user_agent: params.userAgent.slice(0, 200),
  });
  return !error && Boolean(data);
}

/* ── Private Admin Quote Calculator Config (Owner-Only RLS) ───────────── */
export async function loadQuoteConfigFromCloud(): Promise<QuoteCalculatorConfig | null> {
  const sb = getSupabaseClient();
  if (!sb) return null;
  const { data, error } = await sb
    .from("admin_quote_config")
    .select("config")
    .eq("id", "default")
    .maybeSingle();

  if (error || !data) return null;
  const cfg = (data as DbRow).config as Partial<QuoteCalculatorConfig> | undefined;
  if (!cfg || !Array.isArray(cfg.materials) || cfg.materials.length === 0) return null;
  return cfg as QuoteCalculatorConfig;
}

export async function saveQuoteConfigToCloud(config: QuoteCalculatorConfig): Promise<boolean> {
  const sb = getSupabaseClient();
  if (!sb) return false;
  const { error } = await sb.from("admin_quote_config").upsert(
    { id: "default", config, updated_at: new Date().toISOString() },
    { onConflict: "id" },
  );
  return !error;
}

/* ── Private Per-Product Shipping Rules (Owner-Only RLS, invisible to storefront) ── */
export async function loadProductShippingRulesFromCloud(): Promise<ProductShippingRulesMap | null> {
  const sb = getSupabaseClient();
  if (!sb) return null;
  const { data, error } = await sb
    .from("admin_quote_config")
    .select("config")
    .eq("id", "product_shipping_rules")
    .maybeSingle();

  if (error || !data) return null;
  const cfg = (data as DbRow).config;
  if (!cfg || typeof cfg !== "object" || Array.isArray(cfg)) return null;
  return cfg as ProductShippingRulesMap;
}

export async function saveProductShippingRulesToCloud(rules: ProductShippingRulesMap): Promise<boolean> {
  const sb = getSupabaseClient();
  if (!sb) return false;
  const { error } = await sb.from("admin_quote_config").upsert(
    { id: "product_shipping_rules", config: rules, updated_at: new Date().toISOString() },
    { onConflict: "id" },
  );
  return !error;
}

export interface CloudOrderRealtimeEvent {
  eventType: string;
  orderId?: string;
  customerName?: string;
  deliveryType?: string;
}

export function subscribeToCloudOrders(
  onNewOrUpdated: (info: CloudOrderRealtimeEvent) => void,
): () => void {
  const sb = getSupabaseClient();
  if (!sb) return () => {};
  const channel = sb
    .channel("pixel-cnc-admin-orders")
    .on("postgres_changes", { event: "*", schema: "public", table: "orders" }, (payload) => {
      const row = (payload.new || {}) as DbRow;
      onNewOrUpdated({
        eventType: String(payload.eventType || "UPDATE"),
        orderId: typeof row.id === "string" ? row.id : undefined,
        customerName: typeof row.customer_name === "string" ? row.customer_name : undefined,
        deliveryType: typeof row.delivery_type === "string" ? row.delivery_type : undefined,
      });
    })
    .subscribe();

  return () => {
    sb.removeChannel(channel);
  };
}
