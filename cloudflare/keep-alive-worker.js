/**
 * Cloudflare Worker — PIXEL CNC Static Assets + Web Push (RFC 8291/8292) + Supabase Keep-Alive
 *
 * - Archivos estáticos de ./out (/, /admin, /sw.js, /manifest.json, iconos) se sirven
 *   directo desde el edge de Cloudflare sin invocar el Worker.
 * - Rutas /api/push/* envían notificaciones Web Push reales (celular bloqueado y barra de tareas PC)
 *   usando WebCrypto nativo (@block65/webcrypto-web-push), sin servidores externos ($0/mes).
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

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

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
