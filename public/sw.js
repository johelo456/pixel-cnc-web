/* PIXEL CNC Service Worker — Web Push (Celular Android/iOS + PC Barra de Tareas) */

self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

async function setBadgeSafe(count) {
  try {
    if ("setAppBadge" in self.navigator && typeof count === "number") {
      if (count > 0) await self.navigator.setAppBadge(count);
      else if ("clearAppBadge" in self.navigator) await self.navigator.clearAppBadge();
    }
  } catch {
    // Ignore unsupported badge APIs
  }
}

self.addEventListener("push", (event) => {
  let payload = {
    title: "PIXEL CNC — Nuevo pedido",
    body: "Entró un nuevo pedido al taller.",
    url: "/admin/",
    tag: "pixel-cnc-order",
    orderId: null,
    badgeCount: null,
    requireInteraction: true,
  };

  try {
    if (event.data) {
      const parsed = event.data.json();
      payload = { ...payload, ...parsed };
    }
  } catch {
    try {
      const text = event.data?.text();
      if (text) payload.body = text;
    } catch {
      // keep default
    }
  }

  const options = {
    body: payload.body,
    icon: "/icons/icon-192.png",
    badge: "/icons/badge-96.png",
    tag: payload.tag || (payload.orderId ? `order-${payload.orderId}` : "pixel-cnc"),
    renotify: true,
    requireInteraction: payload.requireInteraction !== false,
    vibrate: [180, 70, 180],
    timestamp: Date.now(),
    data: {
      url: payload.url || "/admin/",
      orderId: payload.orderId || null,
    },
  };

  event.waitUntil(
    (async () => {
      if (typeof payload.badgeCount === "number") {
        await setBadgeSafe(payload.badgeCount);
      }

      // Avisar a pestañas abiertas de /admin para refrescar pedidos y sonar timbre
      const clientList = await self.clients.matchAll({
        type: "window",
        includeUncontrolled: true,
      });
      for (const client of clientList) {
        client.postMessage({
          type: "PUSH_RECEIVED",
          payload,
        });
      }

      await self.registration.showNotification(payload.title, options);
    })(),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const data = event.notification.data || {};
  const targetPath = data.url || "/admin/";
  const targetUrl = new URL(targetPath, self.location.origin).href;

  event.waitUntil(
    (async () => {
      const clientList = await self.clients.matchAll({
        type: "window",
        includeUncontrolled: true,
      });

      // Si ya hay una ventana abierta en /admin (o la misma ruta), enfocarla y abrir esa orden
      for (const client of clientList) {
        const sameSection =
          (targetPath.startsWith("/admin") && client.url.includes("/admin")) ||
          client.url === targetUrl;
        if (sameSection && "focus" in client) {
          await client.focus();
          if (data.orderId) {
            client.postMessage({ type: "OPEN_ORDER", orderId: data.orderId });
          }
          return;
        }
      }

      if (self.clients.openWindow) {
        await self.clients.openWindow(targetUrl);
      }
    })(),
  );
});

self.addEventListener("message", (event) => {
  const msg = event.data;
  if (!msg || typeof msg !== "object") return;

  if (msg.type === "SHOW_LOCAL_NOTIFICATION") {
    const p = msg.payload || {};
    event.waitUntil(
      self.registration.showNotification(p.title || "PIXEL CNC", {
        body: p.body || "Tienes una nueva alerta en el taller.",
        icon: "/icons/icon-192.png",
        badge: "/icons/badge-96.png",
        tag: p.tag || `local-${Date.now()}`,
        renotify: true,
        requireInteraction: Boolean(p.requireInteraction),
        vibrate: [150, 60, 150],
        data: {
          url: p.url || "/admin/",
          orderId: p.orderId || null,
        },
      }),
    );
  } else if (msg.type === "SET_BADGE") {
    event.waitUntil(setBadgeSafe(msg.count));
  }
});
