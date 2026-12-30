/**
 * Cloudflare Worker — PIXEL CNC Static Assets + Web Push (RFC 8291/8292) + Envia.com Shipping Quotes + Supabase Keep-Alive
 *
 * - Archivos estáticos de ./out (/, /admin, /sw.js, /manifest.json, iconos) se sirven
 *   directo desde el edge de Cloudflare sin invocar el Worker.
 * - Rutas /api/push/* envían notificaciones Web Push reales (celular bloqueado y barra de tareas PC)
 *   usando WebCrypto nativo (@block65/webcrypto-web-push), sin servidores externos ($0/mes).
 * - Rutas /api/shipping/* cotizan tarifas reales en COP para Colombia vía Envia.com
 *   (Inter Rapidísimo, Servientrega, Coordinadora, TCC, Envía) protegiendo ENVIA_API_KEY en el Worker.
 * - Cron Trigger ("0 13 * /2 * *") mantiene activo Supabase para evitar pausas por inactividad.
 */
import { buildPushPayload } from "@block65/webcrypto-web-push";

const JSON_HEADERS = {
  "content-type": "application/json; charset=utf-8",
  "cache-control": "no-store",
  "x-content-type-options": "nosniff",
  "x-frame-options": "DENY",
  "referrer-policy": "strict-origin-when-cross-origin",
  "strict-transport-security": "max-age=31536000; includeSubDomains; preload",
  "permissions-policy": "camera=(), microphone=(), geolocation=(), payment=(), usb=()",
};

function jsonResponse(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: JSON_HEADERS,
  });
}

function isSameOriginAllowed(request, url) {
  const origin = request.headers.get("origin");
  if (origin && origin !== url.origin) {
    return false;
  }
  const secFetchSite = request.headers.get("sec-fetch-site");
  if (secFetchSite && secFetchSite === "cross-site") {
    return false;
  }
  return true;
}

function formatCop(amount) {
  const rounded = Math.max(0, Math.round(Number(amount) || 0));
  return `$${rounded.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ".")}`;
}

function getSupabaseConfig(env) {
  const url = (env.NEXT_PUBLIC_SUPABASE_URL || env.SUPABASE_URL || "").replace(/\/$/, "");
  const publishableKey =
    env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || env.SUPABASE_PUBLISHABLE_KEY || "";
  const secretKey = env.SUPABASE_SECRET_KEY || env.SUPABASE_SERVICE_ROLE_KEY || "";
  return { url, publishableKey, secretKey };
}

function getVapidConfig(env) {
  const publicKey = (env.VAPID_PUBLIC_KEY || env.NEXT_PUBLIC_VAPID_PUBLIC_KEY || "").trim();
  const privateKey = (env.VAPID_PRIVATE_KEY || "").trim();
  const subject = (env.VAPID_SUBJECT || "mailto:admin@pixelcnc.co").trim();
  return { publicKey, privateKey, subject };
}

function getMissingSecrets(env) {
  const missing = [];
  const { url, secretKey } = getSupabaseConfig(env);
  const { publicKey, privateKey } = getVapidConfig(env);
  if (!url) missing.push("NEXT_PUBLIC_SUPABASE_URL");
  if (!secretKey) missing.push("SUPABASE_SECRET_KEY");
  if (!publicKey) missing.push("VAPID_PUBLIC_KEY");
  if (!privateKey) missing.push("VAPID_PRIVATE_KEY");
  return missing;
}

function supabaseSecretHeaders(secretKey, extra = {}) {
  return {
    apikey: secretKey,
    Authorization: `Bearer ${secretKey}`,
    Accept: "application/json",
    "User-Agent": "PixelCNC-Worker/1.0",
    ...extra,
  };
}

async function verifyAdminJwt(request, env) {
  const authHeader = request.headers.get("authorization") || "";
  const token = authHeader.toLowerCase().startsWith("bearer ")
    ? authHeader.slice(7).trim()
    : "";
  if (!token) return null;

  const { url, publishableKey, secretKey } = getSupabaseConfig(env);
  const apiKey = publishableKey || secretKey;
  if (!url || !apiKey) return null;

  const res = await fetch(`${url}/auth/v1/user`, {
    method: "GET",
    headers: {
      apikey: apiKey,
      Authorization: `Bearer ${token}`,
      Accept: "application/json",
    },
  });

  if (!res.ok) {
    await res.text();
    return null;
  }

  try {
    const user = await res.json();
    return user && user.id ? user : null;
  } catch {
    return null;
  }
}

async function deleteExpiredSubscription(supabaseUrl, secretKey, endpoint) {
  try {
    const res = await fetch(
      `${supabaseUrl}/rest/v1/push_subscriptions?endpoint=eq.${encodeURIComponent(endpoint)}`,
      {
        method: "DELETE",
        headers: supabaseSecretHeaders(secretKey),
      },
    );
    await res.text();
  } catch {
    // Non-fatal cleanup error
  }
}

async function dispatchWebPushBatch(subscriptions, payloadData, env, options = {}) {
  const { url: supabaseUrl, secretKey } = getSupabaseConfig(env);
  const vapid = getVapidConfig(env);

  let sent = 0;
  let failed = 0;
  let removed = 0;
  const errors = [];

  await Promise.all(
    subscriptions.map(async (sub) => {
      if (!sub?.endpoint || !sub?.p256dh || !sub?.auth) {
        failed += 1;
        return;
      }

      try {
        const pushReq = await buildPushPayload(
          {
            data: payloadData,
            options: {
              ttl: options.ttl ?? 86400,
              urgency: options.urgency ?? "high",
            },
          },
          {
            endpoint: sub.endpoint,
            expirationTime: null,
            keys: {
              p256dh: sub.p256dh,
              auth: sub.auth,
            },
          },
          {
            subject: vapid.subject,
            publicKey: vapid.publicKey,
            privateKey: vapid.privateKey,
          },
        );

        const pushRes = await fetch(sub.endpoint, {
          method: pushReq.method,
          headers: pushReq.headers,
          body: pushReq.body,
        });

        const resText = await pushRes.text();

        if (pushRes.ok || pushRes.status === 201 || pushRes.status === 202) {
          sent += 1;
        } else if (pushRes.status === 404 || pushRes.status === 410) {
          removed += 1;
          await deleteExpiredSubscription(supabaseUrl, secretKey, sub.endpoint);
        } else {
          failed += 1;
          errors.push({ status: pushRes.status, detail: resText.slice(0, 140) });
        }
      } catch (err) {
        failed += 1;
        errors.push({
          status: 0,
          detail: err instanceof Error ? err.message.slice(0, 140) : String(err),
        });
      }
    }),
  );

  return { sent, failed, removed, totalSubscriptions: subscriptions.length, errors };
}

async function fetchOpenOrdersCount(supabaseUrl, secretKey) {
  try {
    const res = await fetch(
      `${supabaseUrl}/rest/v1/orders?status=neq.entregado&select=id`,
      {
        method: "HEAD",
        headers: supabaseSecretHeaders(secretKey, { Prefer: "count=exact" }),
      },
    );
    const contentRange = res.headers.get("content-range") || "";
    const match = contentRange.match(/\/(\d+)$/);
    if (match) return Number(match[1]);
  } catch {
    // Fallback to null badge count
  }
  return null;
}

async function handlePushConfig(env) {
  const missingSecrets = getMissingSecrets(env);
  const { publicKey } = getVapidConfig(env);
  return jsonResponse({
    ok: true,
    pushConfigured: missingSecrets.length === 0,
    vapidPublicKey: publicKey || null,
    missingSecrets,
  });
}

async function handleNotifyOrder(request, env) {
  const missingSecrets = getMissingSecrets(env);
  if (missingSecrets.length > 0) {
    return jsonResponse(
      { ok: false, skipped: "not_configured", missingSecrets },
      200,
    );
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return jsonResponse({ ok: false, error: "invalid_json" }, 400);
  }

  const orderId = typeof body?.orderId === "string" ? body.orderId.trim() : "";
  if (!orderId || orderId.length > 40) {
    return jsonResponse({ ok: false, error: "invalid_order_id" }, 400);
  }

  const { url: supabaseUrl, secretKey } = getSupabaseConfig(env);

  // 1. Verificar que el pedido exista en Supabase, sea reciente (<15 min) y no haya disparado push aún
  const orderRes = await fetch(
    `${supabaseUrl}/rest/v1/orders?id=eq.${encodeURIComponent(orderId)}&select=id,customer_name,lines,shipping_cost,delivery_type,status,push_notified,created_at&limit=1`,
    {
      method: "GET",
      headers: supabaseSecretHeaders(secretKey),
    },
  );

  if (!orderRes.ok) {
    const errText = await orderRes.text();
    console.error(
      JSON.stringify({ event: "push_order_lookup_failed", status: orderRes.status, detail: errText.slice(0, 180) }),
    );
    return jsonResponse({ ok: false, error: "order_lookup_failed" }, 502);
  }

  const rows = await orderRes.json();
  const order = Array.isArray(rows) ? rows[0] : null;
  if (!order) {
    return jsonResponse({ ok: false, error: "order_not_found" }, 404);
  }

  if (order.push_notified) {
    return jsonResponse({ ok: true, skipped: "already_notified" }, 200);
  }

  const createdMs = Date.parse(order.created_at || "");
  if (Number.isFinite(createdMs) && Date.now() - createdMs > 15 * 60 * 1000) {
    return jsonResponse({ ok: true, skipped: "order_too_old" }, 200);
  }

  // 2. Marcar push_notified = true de forma atómica (anti-duplicados / anti-spam)
  const claimRes = await fetch(
    `${supabaseUrl}/rest/v1/orders?id=eq.${encodeURIComponent(orderId)}&push_notified=eq.false`,
    {
      method: "PATCH",
      headers: supabaseSecretHeaders(secretKey, {
        "content-type": "application/json",
        Prefer: "return=representation",
      }),
      body: JSON.stringify({ push_notified: true }),
    },
  );

  if (!claimRes.ok) {
    await claimRes.text();
    return jsonResponse({ ok: false, error: "claim_failed" }, 502);
  }

  const claimed = await claimRes.json();
  if (!Array.isArray(claimed) || claimed.length === 0) {
    return jsonResponse({ ok: true, skipped: "already_notified" }, 200);
  }

  // 3. Consultar suscripciones de administradores + total de pedidos abiertos para el badge
  const [subsRes, openCount] = await Promise.all([
    fetch(
      `${supabaseUrl}/rest/v1/push_subscriptions?role=eq.admin&select=endpoint,p256dh,auth`,
      {
        method: "GET",
        headers: supabaseSecretHeaders(secretKey),
      },
    ),
    fetchOpenOrdersCount(supabaseUrl, secretKey),
  ]);

  if (!subsRes.ok) {
    await subsRes.text();
    return jsonResponse({ ok: false, error: "subscriptions_lookup_failed" }, 502);
  }

  const subscriptions = await subsRes.json();
  if (!Array.isArray(subscriptions) || subscriptions.length === 0) {
    return jsonResponse({ ok: true, sent: 0, totalSubscriptions: 0 }, 200);
  }

  const lines = Array.isArray(order.lines) ? order.lines : [];
  const totalUnits = lines.reduce((sum, l) => sum + Math.max(1, Number(l?.qty) || 1), 0);
  const subtotal = lines.reduce(
    (sum, l) => sum + (Number(l?.qty) || 1) * (Number(l?.unitPrice) || 0),
    0,
  );
  const hasQuote = lines.some((l) => Boolean(l?.customQuote) || (Number(l?.unitPrice) || 0) === 0);
  const totalCop = subtotal + (Number(order.shipping_cost) || 0);
  const deliveryLabel = order.delivery_type === "taller" ? "Recoge en taller" : "Envío";
  const priceText = hasQuote && subtotal === 0 ? "Por cotizar" : formatCop(totalCop);

  const payloadData = {
    title: `Nuevo pedido ${order.id} — PIXEL CNC`,
    body: `${order.customer_name || "Cliente web"} · ${totalUnits} pza(s) · ${priceText} (${deliveryLabel})`,
    url: `/admin/?order=${encodeURIComponent(order.id)}`,
    orderId: order.id,
    tag: `order-${order.id}`,
    badgeCount: openCount,
    requireInteraction: true,
  };

  const result = await dispatchWebPushBatch(subscriptions, payloadData, env, {
    ttl: 86400,
    urgency: "high",
  });

  console.log(
    JSON.stringify({
      event: "push_new_order_dispatched",
      orderId: order.id,
      sent: result.sent,
      failed: result.failed,
      removed: result.removed,
    }),
  );

  return jsonResponse({ ok: true, ...result }, 200);
}

async function handleNotifyStatus(request, env) {
  const adminUser = await verifyAdminJwt(request, env);
  if (!adminUser) {
    return jsonResponse({ ok: false, error: "unauthorized" }, 401);
  }

  const missingSecrets = getMissingSecrets(env);
  if (missingSecrets.length > 0) {
    return jsonResponse(
      { ok: false, skipped: "not_configured", missingSecrets },
      200,
    );
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return jsonResponse({ ok: false, error: "invalid_json" }, 400);
  }

  const orderId = typeof body?.orderId === "string" ? body.orderId.trim() : "";
  const status = typeof body?.status === "string" ? body.status.trim() : "";
  if (!orderId || !status) {
    return jsonResponse({ ok: false, error: "missing_fields" }, 400);
  }

  const { url: supabaseUrl, secretKey } = getSupabaseConfig(env);
  const subsRes = await fetch(
    `${supabaseUrl}/rest/v1/push_subscriptions?role=eq.customer&order_id=eq.${encodeURIComponent(orderId)}&select=endpoint,p256dh,auth`,
    {
      method: "GET",
      headers: supabaseSecretHeaders(secretKey),
    },
  );

  if (!subsRes.ok) {
    await subsRes.text();
    return jsonResponse({ ok: false, error: "subscriptions_lookup_failed" }, 502);
  }

  const subscriptions = await subsRes.json();
  if (!Array.isArray(subscriptions) || subscriptions.length === 0) {
    return jsonResponse({ ok: true, sent: 0, totalSubscriptions: 0 }, 200);
  }

  const STATUS_COPY = {
    produccion: "Tu pedido ya entró a corte y grabado láser en nuestro taller.",
    listo: "¡Tu pedido está listo! Pronto coordinaremos el despacho o entrega.",
    enviado: "Tu pedido ya fue despachado y va en camino.",
    entregado: "Tu pedido fue marcado como entregado. ¡Gracias por elegir PIXEL CNC!",
  };

  const payloadData = {
    title: `Actualización de tu pedido ${orderId} — PIXEL CNC`,
    body:
      STATUS_COPY[status] ||
      `Estado actualizado: ${typeof body?.statusLabel === "string" ? body.statusLabel : status}.`,
    url: "/",
    orderId,
    tag: `status-${orderId}`,
    requireInteraction: false,
  };

  const result = await dispatchWebPushBatch(subscriptions, payloadData, env, {
    ttl: 86400,
    urgency: "normal",
  });

  console.log(
    JSON.stringify({
      event: "push_customer_status_dispatched",
      orderId,
      status,
      sent: result.sent,
      failed: result.failed,
      removed: result.removed,
    }),
  );

  return jsonResponse({ ok: true, ...result }, 200);
}

async function handleNotifyNewProduct(request, env) {
  const adminUser = await verifyAdminJwt(request, env);
  if (!adminUser) {
    return jsonResponse({ ok: false, error: "unauthorized" }, 401);
  }

  const missingSecrets = getMissingSecrets(env);
  if (missingSecrets.length > 0) {
    return jsonResponse(
      { ok: false, skipped: "not_configured", missingSecrets },
      200,
    );
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return jsonResponse({ ok: false, error: "invalid_json" }, 400);
  }

  const name = typeof body?.name === "string" ? body.name.trim().slice(0, 80) : "";
  const category = typeof body?.category === "string" ? body.category.trim().slice(0, 40) : "";
  const productId = typeof body?.productId === "string" ? body.productId.trim().slice(0, 40) : "new";
  const price = Math.max(0, Number(body?.price) || 0);
  const pricingMode = typeof body?.pricingMode === "string" ? body.pricingMode : "fixed";

  if (!name) {
    return jsonResponse({ ok: false, error: "missing_product_name" }, 400);
  }

  const { url: supabaseUrl, secretKey } = getSupabaseConfig(env);
  const subsRes = await fetch(
    `${supabaseUrl}/rest/v1/push_subscriptions?role=eq.customer&select=endpoint,p256dh,auth`,
    {
      method: "GET",
      headers: supabaseSecretHeaders(secretKey),
    },
  );

  if (!subsRes.ok) {
    await subsRes.text();
    return jsonResponse({ ok: false, error: "subscriptions_lookup_failed" }, 502);
  }

  const subscriptions = await subsRes.json();
  if (!Array.isArray(subscriptions) || subscriptions.length === 0) {
    return jsonResponse({ ok: true, sent: 0, totalSubscriptions: 0 }, 200);
  }

  const priceCopy =
    pricingMode === "quote" || price <= 0 ? "Disponible por cotización" : `Desde ${formatCop(price)} COP`;

  const payloadData = {
    title: "¡Nuevo producto en PIXEL CNC!",
    body: `${name}${category ? ` (${category})` : ""} · ${priceCopy}. Toca para verlo en la tienda.`,
    url: "/",
    orderId: null,
    tag: `new-product-${productId}`,
    requireInteraction: false,
  };

  const result = await dispatchWebPushBatch(subscriptions, payloadData, env, {
    ttl: 86400,
    urgency: "normal",
  });

  console.log(
    JSON.stringify({
      event: "push_new_product_dispatched",
      by: adminUser.email || adminUser.id,
      productId,
      sent: result.sent,
      failed: result.failed,
      removed: result.removed,
    }),
  );

  return jsonResponse({ ok: true, ...result }, 200);
}

async function handleTestPush(request, env) {
  const adminUser = await verifyAdminJwt(request, env);
  if (!adminUser) {
    return jsonResponse({ ok: false, error: "unauthorized" }, 401);
  }

  const missingSecrets = getMissingSecrets(env);
  if (missingSecrets.length > 0) {
    return jsonResponse(
      { ok: false, reason: "not_configured", missingSecrets },
      200,
    );
  }

  let body = {};
  try {
    body = await request.json();
  } catch {
    // Optional body
  }

  const { url: supabaseUrl, secretKey } = getSupabaseConfig(env);
  const targetEndpoint = typeof body?.endpoint === "string" ? body.endpoint.trim() : "";

  const query = targetEndpoint
    ? `role=eq.admin&endpoint=eq.${encodeURIComponent(targetEndpoint)}&select=endpoint,p256dh,auth`
    : `role=eq.admin&select=endpoint,p256dh,auth`;

  const [subsRes, openCount] = await Promise.all([
    fetch(`${supabaseUrl}/rest/v1/push_subscriptions?${query}`, {
      method: "GET",
      headers: supabaseSecretHeaders(secretKey),
    }),
    fetchOpenOrdersCount(supabaseUrl, secretKey),
  ]);

  if (!subsRes.ok) {
    await subsRes.text();
    return jsonResponse({ ok: false, error: "subscriptions_lookup_failed" }, 502);
  }

  const subscriptions = await subsRes.json();
  if (!Array.isArray(subscriptions) || subscriptions.length === 0) {
    return jsonResponse(
      { ok: false, reason: "no_subscriptions", sent: 0, totalSubscriptions: 0 },
      200,
    );
  }

  const payloadData = {
    title: "PIXEL CNC — Prueba de notificación Push",
    body: "¡Perfecto! Recibirás alertas de pedidos nuevos aquí, incluso con la app cerrada.",
    url: "/admin/",
    orderId: null,
    tag: "pixel-cnc-test",
    badgeCount: openCount,
    requireInteraction: false,
  };

  const result = await dispatchWebPushBatch(subscriptions, payloadData, env, {
    ttl: 300,
    urgency: "high",
  });

  console.log(
    JSON.stringify({
      event: "push_test_dispatched",
      by: adminUser.email || adminUser.id,
      sent: result.sent,
      failed: result.failed,
      removed: result.removed,
    }),
  );

  return jsonResponse({ ok: result.sent > 0, ...result }, 200);
}

/* =========================================================================
   ENVIA.COM — COTIZADOR REAL DE ENVÍOS EN COLOMBIA (DANE + MULTI-CARRIER)
   ========================================================================= */
const ENVIA_CARRIERS_CO = [
  { code: "interRapidisimo", label: "Inter Rapidísimo" },
  { code: "serviEntrega", label: "Servientrega" },
  { code: "coordinadora", label: "Coordinadora" },
  { code: "tcc", label: "TCC" },
  { code: "envia", label: "Envía" },
];

const CO_STATE_BY_KEY = {
  amazonas: "AM",
  am: "AM",
  ama: "AM",
  antioquia: "AN",
  an: "AN",
  ant: "AN",
  arauca: "AR",
  ar: "AR",
  ara: "AR",
  atlantico: "AT",
  at: "AT",
  atl: "AT",
  bogota: "DC",
  "bogota dc": "DC",
  "bogota d c": "DC",
  "distrito capital": "DC",
  dc: "DC",
  bog: "DC",
  bolivar: "BL",
  bl: "BL",
  bol: "BL",
  boyaca: "BY",
  by: "BY",
  boy: "BY",
  caldas: "CL",
  cl: "CL",
  cal: "CL",
  caqueta: "CA",
  ca: "CA",
  caq: "CA",
  casanare: "CS",
  cs: "CS",
  cas: "CS",
  cauca: "CU",
  cu: "CU",
  cau: "CU",
  cesar: "CE",
  ce: "CE",
  ces: "CE",
  choco: "CH",
  ch: "CH",
  cho: "CH",
  cordoba: "CO",
  co: "CO",
  cor: "CO",
  cundinamarca: "CN",
  cn: "CN",
  cun: "CN",
  guainia: "GU",
  gu: "GU",
  gua: "GU",
  guaviare: "GA",
  ga: "GA",
  guv: "GA",
  huila: "HU",
  hu: "HU",
  hui: "HU",
  "la guajira": "LG",
  guajira: "LG",
  lg: "LG",
  lag: "LG",
  magdalena: "MA",
  ma: "MA",
  mag: "MA",
  meta: "ME",
  me: "ME",
  met: "ME",
  narino: "NA",
  na: "NA",
  nar: "NA",
  "norte de santander": "NS",
  ns: "NS",
  nsa: "NS",
  putumayo: "PU",
  pu: "PU",
  put: "PU",
  quindio: "QU",
  qu: "QU",
  qui: "QU",
  risaralda: "RI",
  ri: "RI",
  ris: "RI",
  "san andres": "SA",
  "san andres y providencia": "SA",
  sa: "SA",
  sap: "SA",
  santander: "SN",
  sn: "SN",
  san: "SN",
  sucre: "SU",
  su: "SU",
  suc: "SU",
  tolima: "TO",
  to: "TO",
  tol: "TO",
  "valle del cauca": "VC",
  valle: "VC",
  vc: "VC",
  vac: "VC",
  vaupes: "VA",
  va: "VA",
  vau: "VA",
  vichada: "VI",
  vi: "VI",
  vid: "VI",
};

// Catálogo instantáneo (0 ms) de los municipios más frecuentes en Colombia (código DANE 8 dígitos + estado Envia)
const CO_MAJOR_CITIES = {
  giron: { city: "Girón", state: "SN", dane: "68307000" },
  bucaramanga: { city: "Bucaramanga", state: "SN", dane: "68001000" },
  floridablanca: { city: "Floridablanca", state: "SN", dane: "68276000" },
  piedecuesta: { city: "Piedecuesta", state: "SN", dane: "68547000" },
  barrancabermeja: { city: "Barrancabermeja", state: "SN", dane: "68081000" },
  "san gil": { city: "San Gil", state: "SN", dane: "68679000" },
  socorro: { city: "Socorro", state: "SN", dane: "68755000" },
  lebrija: { city: "Lebrija", state: "SN", dane: "68406000" },
  malaga: { city: "Málaga", state: "SN", dane: "68432000" },
  bogota: { city: "Bogotá", state: "DC", dane: "11001000" },
  "bogota dc": { city: "Bogotá", state: "DC", dane: "11001000" },
  "bogota d c": { city: "Bogotá", state: "DC", dane: "11001000" },
  medellin: { city: "Medellín", state: "AN", dane: "05001000" },
  bello: { city: "Bello", state: "AN", dane: "05088000" },
  envigado: { city: "Envigado", state: "AN", dane: "05266000" },
  itagui: { city: "Itagüí", state: "AN", dane: "05360000" },
  sabaneta: { city: "Sabaneta", state: "AN", dane: "05631000" },
  rionegro: { city: "Rionegro", state: "AN", dane: "05615000" },
  apartado: { city: "Apartadó", state: "AN", dane: "05045000" },
  cali: { city: "Cali", state: "VC", dane: "76001000" },
  palmira: { city: "Palmira", state: "VC", dane: "76520000" },
  buenaventura: { city: "Buenaventura", state: "VC", dane: "76109000" },
  tulua: { city: "Tuluá", state: "VC", dane: "76834000" },
  cartago: { city: "Cartago", state: "VC", dane: "76147000" },
  buga: { city: "Buga", state: "VC", dane: "76111000" },
  jamundi: { city: "Jamundí", state: "VC", dane: "76364000" },
  yumbo: { city: "Yumbo", state: "VC", dane: "76892000" },
  barranquilla: { city: "Barranquilla", state: "AT", dane: "08001000" },
  soledad: { city: "Soledad", state: "AT", dane: "08758000" },
  malambo: { city: "Malambo", state: "AT", dane: "08433000" },
  cartagena: { city: "Cartagena", state: "BL", dane: "13001000" },
  "santa marta": { city: "Santa Marta", state: "MA", dane: "47001000" },
  cucuta: { city: "Cúcuta", state: "NS", dane: "54001000" },
  ocana: { city: "Ocaña", state: "NS", dane: "54498000" },
  pamplona: { city: "Pamplona", state: "NS", dane: "54518000" },
  pereira: { city: "Pereira", state: "RI", dane: "66001000" },
  dosquebradas: { city: "Dosquebradas", state: "RI", dane: "66170000" },
  manizales: { city: "Manizales", state: "CL", dane: "17001000" },
  armenia: { city: "Armenia", state: "QU", dane: "63001000" },
  ibague: { city: "Ibagué", state: "TO", dane: "73001000" },
  villavicencio: { city: "Villavicencio", state: "ME", dane: "50001000" },
  neiva: { city: "Neiva", state: "HU", dane: "41001000" },
  pasto: { city: "Pasto", state: "NA", dane: "52001000" },
  ipiales: { city: "Ipiales", state: "NA", dane: "52356000" },
  popayan: { city: "Popayán", state: "CU", dane: "19001000" },
  monteria: { city: "Montería", state: "CO", dane: "23001000" },
  sincelejo: { city: "Sincelejo", state: "SU", dane: "70001000" },
  valledupar: { city: "Valledupar", state: "CE", dane: "20001000" },
  aguachica: { city: "Aguachica", state: "CE", dane: "20011000" },
  tunja: { city: "Tunja", state: "BY", dane: "15001000" },
  duitama: { city: "Duitama", state: "BY", dane: "15238000" },
  sogamoso: { city: "Sogamoso", state: "BY", dane: "15759000" },
  yopal: { city: "Yopal", state: "CS", dane: "85001000" },
  riohacha: { city: "Riohacha", state: "LG", dane: "44001000" },
  quibdo: { city: "Quibdó", state: "CH", dane: "27001000" },
  florencia: { city: "Florencia", state: "CA", dane: "18001000" },
  arauca: { city: "Arauca", state: "AR", dane: "81001000" },
  mocoa: { city: "Mocoa", state: "PU", dane: "86001000" },
  leticia: { city: "Leticia", state: "AM", dane: "91001000" },
  "san andres": { city: "San Andrés", state: "SA", dane: "88001000" },
  soacha: { city: "Soacha", state: "CN", dane: "25754000" },
  chia: { city: "Chía", state: "CN", dane: "25175000" },
  zipaquira: { city: "Zipaquirá", state: "CN", dane: "25899000" },
  facatativa: { city: "Facatativá", state: "CN", dane: "25269000" },
  fusagasuga: { city: "Fusagasugá", state: "CN", dane: "25290000" },
  girardot: { city: "Girardot", state: "CN", dane: "25307000" },
  mosquera: { city: "Mosquera", state: "CN", dane: "25473000" },
  funza: { city: "Funza", state: "CN", dane: "25286000" },
  madrid: { city: "Madrid", state: "CN", dane: "25430000" },
  cajica: { city: "Cajicá", state: "CN", dane: "25126000" },
};

const daneMemoryCache = new Map();
const quoteMemoryCache = new Map();
const QUOTE_CACHE_TTL_MS = 10 * 60 * 1000;
const DANE_CACHE_TTL_MS = 24 * 60 * 60 * 1000;

function normalizeTextKey(str) {
  return String(str || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[.,]/g, " ")
    .replace(/\s+/g, " ")
    .toLowerCase()
    .trim();
}

function resolveColombiaStateCode(rawDept) {
  const key = normalizeTextKey(rawDept);
  if (!key) return null;
  if (CO_STATE_BY_KEY[key]) return CO_STATE_BY_KEY[key];
  for (const [k, code] of Object.entries(CO_STATE_BY_KEY)) {
    if (k.length > 3 && (key.includes(k) || k.includes(key))) return code;
  }
  return null;
}

async function resolveColombiaLocation(rawCity, rawDept) {
  const cityKey = normalizeTextKey(rawCity);
  if (!cityKey || cityKey.length < 2) return null;

  const requestedState = resolveColombiaStateCode(rawDept);

  // 1. Coincidencia exacta en catálogo rápido si el departamento coincide o no se especificó
  const known = CO_MAJOR_CITIES[cityKey];
  if (known && (!requestedState || known.state === requestedState)) {
    return known;
  }

  // 2. Consultar Envia Geocodes con departamento + ciudad (cubre todos los 1,100+ municipios)
  const stateToTry = requestedState || known?.state || null;
  if (stateToTry) {
    const cacheKey = `${stateToTry}:${cityKey}`;
    const hit = daneMemoryCache.get(cacheKey);
    if (hit && Date.now() - hit.at < DANE_CACHE_TTL_MS) {
      return hit.value;
    }

    try {
      const geoUrl = `https://geocodes.envia.com/locate/CO/${encodeURIComponent(stateToTry)}/${encodeURIComponent(cityKey)}`;
      const res = await fetch(geoUrl, { headers: { Accept: "application/json" } });
      if (res.ok) {
        const payload = await res.json();
        const entry = Array.isArray(payload) ? payload[0] : payload;
        const zip = Array.isArray(entry?.zip_codes) ? entry.zip_codes[0] : null;
        const dane =
          (Array.isArray(zip?.suburbs) && /^\d{8}$/.test(String(zip.suburbs[0] || "")) && String(zip.suburbs[0])) ||
          (/^\d{8}$/.test(String(zip?.info?.stat_8digit || "")) && String(zip.info.stat_8digit)) ||
          null;
        if (dane) {
          const resolved = {
            city: String(zip?.locality || rawCity).trim(),
            state: String(entry?.state?.code?.["2digit"] || stateToTry),
            dane,
          };
          daneMemoryCache.set(cacheKey, { at: Date.now(), value: resolved });
          return resolved;
        }
      }
    } catch {
      // Fallback below
    }
  }

  // 3. Si el usuario escribió una ciudad capital/principal pero dejó otro departamento seleccionado, recuperar automáticamente
  if (known) {
    return known;
  }

  return null;
}

function pickBestDoorToDoorRate(carrierMeta, rawRates) {
  if (!Array.isArray(rawRates) || rawRates.length === 0) return null;
  const valid = rawRates.filter(
    (r) => r && Number(r.totalPrice) > 0 && String(r.currency || "COP").toUpperCase() === "COP",
  );
  if (valid.length === 0) return null;

  // Preferir puerta a puerta (dropOff === 0) y evitar tarifas industriales de carga pesada si hay mensajería/paquetería
  const doorToDoor = valid.filter((r) => Number(r.dropOff ?? 0) === 0);
  const pool1 = doorToDoor.length > 0 ? doorToDoor : valid;
  const nonIndustrial = pool1.filter((r) => !String(r.service || "").toLowerCase().includes("industrial"));
  const finalPool = nonIndustrial.length > 0 ? nonIndustrial : pool1;

  finalPool.sort((a, b) => Number(a.totalPrice) - Number(b.totalPrice));
  const best = finalPool[0];
  return {
    carrierCode: carrierMeta.code,
    carrierName: carrierMeta.label,
    service: String(best.service || ""),
    serviceLabel: String(best.serviceDescription || carrierMeta.label),
    totalPrice: Math.round(Number(best.totalPrice)),
    basePrice: Math.round(Number(best.basePrice || best.totalPrice)),
    insurance: Math.round(Number(best.insurance || 0)),
    currency: "COP",
    deliveryEstimate: String(best.deliveryEstimate || "1-3 días hábiles"),
    deliveryDays:
      best?.deliveryDate?.dateDifference != null ? Number(best.deliveryDate.dateDifference) : null,
  };
}

async function handleShippingStatus(env) {
  const configured = Boolean((env.ENVIA_API_KEY || "").trim());
  return jsonResponse({
    ok: true,
    configured,
    provider: "envia.com",
    carriers: ENVIA_CARRIERS_CO.map((c) => c.label),
  });
}

async function handleShippingQuote(request, env) {
  const apiKey = (env.ENVIA_API_KEY || "").trim();
  if (!apiKey) {
    return jsonResponse(
      {
        ok: false,
        configured: false,
        error: "not_configured",
        message: "Falta configurar ENVIA_API_KEY en Cloudflare Secrets.",
        quotes: [],
      },
      200,
    );
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return jsonResponse({ ok: false, error: "invalid_json", quotes: [] }, 400);
  }

  const originCityRaw = typeof body?.originCity === "string" && body.originCity.trim() ? body.originCity.trim() : "Girón";
  const originDeptRaw = typeof body?.originDepartment === "string" && body.originDepartment.trim() ? body.originDepartment.trim() : "Santander";
  const originDaneRaw = typeof body?.originDane === "string" && /^\d{8}$/.test(body.originDane.trim()) ? body.originDane.trim() : null;
  const destCityRaw = typeof body?.destinationCity === "string" ? body.destinationCity.trim() : "";
  const destDeptRaw = typeof body?.destinationDepartment === "string" ? body.destinationDepartment.trim() : "";
  const destDaneRaw = typeof body?.destinationDane === "string" && /^\d{8}$/.test(body.destinationDane.trim()) ? body.destinationDane.trim() : null;

  if (!destCityRaw || destCityRaw.length < 2) {
    return jsonResponse(
      { ok: false, error: "missing_destination", message: "Selecciona tu municipio de destino para cotizar.", quotes: [] },
      400,
    );
  }

  const originStateDirect = originDaneRaw ? resolveColombiaStateCode(originDeptRaw) : null;
  const destStateDirect = destDaneRaw ? resolveColombiaStateCode(destDeptRaw) : null;

  const [originLoc, destLoc] = await Promise.all([
    originDaneRaw && originStateDirect
      ? Promise.resolve({ city: originCityRaw, state: originStateDirect, dane: originDaneRaw })
      : resolveColombiaLocation(originCityRaw, originDeptRaw),
    destDaneRaw && destStateDirect
      ? Promise.resolve({ city: destCityRaw, state: destStateDirect, dane: destDaneRaw })
      : resolveColombiaLocation(destCityRaw, destDeptRaw),
  ]);

  const safeOrigin = originLoc || CO_MAJOR_CITIES.giron;
  if (!destLoc) {
    return jsonResponse(
      {
        ok: false,
        configured: true,
        error: "city_not_found",
        message: `No encontramos el municipio "${destCityRaw}" en ${destDeptRaw || "Colombia"}. Verifica el departamento y la ortografía.`,
        quotes: [],
      },
      200,
    );
  }

  const weightKg = Math.max(1, Math.min(50, Math.ceil(Number(body?.weightKg) || 1)));
  const lengthCm = Math.max(5, Math.min(120, Math.round(Number(body?.lengthCm) || 20)));
  const widthCm = Math.max(5, Math.min(120, Math.round(Number(body?.widthCm) || 15)));
  const heightCm = Math.max(2, Math.min(120, Math.round(Number(body?.heightCm) || 10)));
  const declaredValue = Math.max(10000, Math.min(5000000, Math.round((Number(body?.declaredValue) || 30000) / 5000) * 5000));

  const cacheKey = `${safeOrigin.dane}>${destLoc.dane}|${weightKg}|${lengthCm}x${widthCm}x${heightCm}|${declaredValue}`;
  const cached = quoteMemoryCache.get(cacheKey);
  if (cached && Date.now() - cached.at < QUOTE_CACHE_TTL_MS) {
    return jsonResponse({ ...cached.payload, cached: true }, 200);
  }

  const basePayload = {
    origin: {
      name: "PIXEL CNC",
      company: "PIXEL CNC",
      email: "taller@pixelcnc.co",
      phone: "3000000000",
      street: "Centro",
      number: "S/N",
      district: "Centro",
      city: safeOrigin.dane,
      state: safeOrigin.state,
      country: "CO",
      postalCode: "000",
      identificationNumber: "1098000000",
    },
    destination: {
      name: "Cliente PIXEL CNC",
      company: "",
      email: "cliente@pixelcnc.co",
      phone: "3150000000",
      street: "Calle Principal",
      number: "S/N",
      district: "Centro",
      city: destLoc.dane,
      state: destLoc.state,
      country: "CO",
      postalCode: "000",
      identificationNumber: "1098000001",
    },
    packages: [
      {
        content: "Artesanias y corte laser MDF",
        amount: 1,
        type: "box",
        weight: weightKg,
        insurance: 0,
        declaredValue,
        weightUnit: "KG",
        lengthUnit: "CM",
        dimensions: { length: lengthCm, width: widthCm, height: heightCm },
      },
    ],
    settings: { currency: "COP" },
  };

  const results = await Promise.all(
    ENVIA_CARRIERS_CO.map(async (carrierMeta) => {
      try {
        const res = await fetch("https://api.envia.com/ship/rate/", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${apiKey}`,
            "Content-Type": "application/json",
            Accept: "application/json",
          },
          body: JSON.stringify({
            ...basePayload,
            shipment: { carrier: carrierMeta.code, type: 1 },
          }),
        });
        if (!res.ok) {
          await res.text();
          return null;
        }
        const json = await res.json();
        if (json?.meta === "error" || !Array.isArray(json?.data)) return null;
        return pickBestDoorToDoorRate(carrierMeta, json.data);
      } catch {
        return null;
      }
    }),
  );

  const quotes = results
    .filter(Boolean)
    .sort((a, b) => a.totalPrice - b.totalPrice)
    .map((q, idx) => ({ ...q, recommended: idx === 0 }));

  const responsePayload = {
    ok: quotes.length > 0,
    configured: true,
    origin: safeOrigin,
    destination: destLoc,
    package: { weightKg, lengthCm, widthCm, heightCm, declaredValue },
    quotes,
    message:
      quotes.length === 0
        ? `No hubo cobertura automática para ${destLoc.city}. Puedes continuar y coordinamos el envío por WhatsApp.`
        : undefined,
  };

  if (quotes.length > 0) {
    if (quoteMemoryCache.size > 200) {
      const oldestKey = quoteMemoryCache.keys().next().value;
      if (oldestKey) quoteMemoryCache.delete(oldestKey);
    }
    quoteMemoryCache.set(cacheKey, { at: Date.now(), payload: responsePayload });
  }

  return jsonResponse(responsePayload, 200);
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (url.pathname.startsWith("/api/shipping/")) {
      if (!isSameOriginAllowed(request, url)) {
        return jsonResponse({ ok: false, error: "forbidden_origin", quotes: [] }, 403);
      }
      if (request.method === "OPTIONS") {
        return new Response(null, { status: 204, headers: JSON_HEADERS });
      }
      if (url.pathname === "/api/shipping/status" && request.method === "GET") {
        return handleShippingStatus(env);
      }
      if (url.pathname === "/api/shipping/quote" && request.method === "POST") {
        return handleShippingQuote(request, env);
      }
      return jsonResponse({ ok: false, error: "not_found", quotes: [] }, 404);
    }

    if (url.pathname.startsWith("/api/push/")) {
      if (!isSameOriginAllowed(request, url)) {
        return jsonResponse({ ok: false, error: "forbidden_origin" }, 403);
      }
      if (request.method === "OPTIONS") {
        return new Response(null, { status: 204, headers: JSON_HEADERS });
      }
      if (url.pathname === "/api/push/config" && request.method === "GET") {
        return handlePushConfig(env);
      }
      if (url.pathname === "/api/push/notify-order" && request.method === "POST") {
        return handleNotifyOrder(request, env);
      }
      if (url.pathname === "/api/push/notify-status" && request.method === "POST") {
        return handleNotifyStatus(request, env);
      }
      if (url.pathname === "/api/push/notify-new-product" && request.method === "POST") {
        return handleNotifyNewProduct(request, env);
      }
      if (url.pathname === "/api/push/test" && request.method === "POST") {
        return handleTestPush(request, env);
      }
      return jsonResponse({ ok: false, error: "not_found" }, 404);
    }

    return env.ASSETS.fetch(request);
  },

  async scheduled(controller, env, ctx) {
    const { url: supabaseUrl, publishableKey: supabaseKey } = getSupabaseConfig(env);

    if (!supabaseUrl || !supabaseKey) {
      console.warn(
        JSON.stringify({
          event: "supabase_keepalive_skipped",
          reason: "missing_runtime_variables",
          hint: "Agrega NEXT_PUBLIC_SUPABASE_URL y NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY en Settings -> Variables and secrets (Runtime)",
          cron: controller.cron,
        }),
      );
      return;
    }

    const endpoint = `${supabaseUrl}/rest/v1/categories?select=name&limit=1`;

    ctx.waitUntil(
      (async () => {
        const startedAt = Date.now();
        try {
          const res = await fetch(endpoint, {
            method: "GET",
            headers: {
              apikey: supabaseKey,
              Authorization: `Bearer ${supabaseKey}`,
              Accept: "application/json",
            },
          });

          await res.text();

          console.log(
            JSON.stringify({
              event: "supabase_keepalive",
              ok: res.ok,
              status: res.status,
              durationMs: Date.now() - startedAt,
              cron: controller.cron,
            }),
          );
        } catch (err) {
          console.error(
            JSON.stringify({
              event: "supabase_keepalive_error",
              error: err instanceof Error ? err.message : String(err),
              durationMs: Date.now() - startedAt,
              cron: controller.cron,
            }),
          );
        }
      })(),
    );
  },
};
