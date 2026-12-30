export type AdminTourView = "dashboard" | "orders" | "products" | "quote" | "customers" | "settings";

export type UpdateIllustrationId =
  | "shipping-quotes"
  | "real-analytics"
  | "quote-to-product"
  | "edit-orders"
  | "new-product-push"
  | "security-shortcut";

export interface AdminUpdateStep {
  id: string;
  badge: string;
  title: string;
  description: string;
  tip: string;
  targetView: AdminTourView;
  illustration: UpdateIllustrationId;
}

/**
 * Cambia este identificador cada vez que publiques una actualización nueva:
 * al iniciar sesión en /admin, el recorrido de tutoriales se mostrará automáticamente 1 vez.
 */
export const CURRENT_ADMIN_RELEASE = "v2.4-2026-12";
export const CURRENT_RELEASE_LABEL = "Actualización v2.4";

const SEEN_RELEASE_KEY = "pixel_cnc_seen_admin_release_v1";

export const ADMIN_UPDATE_TOUR: AdminUpdateStep[] = [
  {
    id: "shipping-quotes",
    badge: "Envíos Multi-Proveedor",
    title: "Origen y transportadoras privadas por producto",
    description:
      "Al crear o editar un producto en Productos (Sección 7), ahora defines desde qué municipio de Colombia sale y qué transportadoras acepta su proveedor (ej: solo Inter Rapidísimo desde Bogotá). El cliente nunca ve el origen, solo el costo real a su ciudad.",
    tip: "Si el carrito mezcla productos de dos ciudades distintas, el sistema calcula y suma ambos despachos automáticamente.",
    targetView: "products",
    illustration: "shipping-quotes",
  },
  {
    id: "real-analytics",
    badge: "Resumen en vivo",
    title: "Gráficas 100% con tus datos reales",
    description:
      "Facturación mensual, Pedidos por categoría y el mapa de horarios ahora calculan únicamente tus órdenes reales registradas en Supabase.",
    tip: "Haz clic en cualquier mes de la gráfica para ver ingresos y pedidos exactos.",
    targetView: "dashboard",
    illustration: "real-analytics",
  },
  {
    id: "quote-to-product",
    badge: "Cotizador Láser",
    title: "Cotiza y convierte la pieza en producto",
    description:
      "Calcula precios por cm² y minutos láser. Además de crear un pedido, ahora puedes pulsar «Guardar como producto» para subirle la foto y publicarlo en la tienda.",
    tip: "Ajusta tus costos de lámina y minuto láser en la pestaña «Constantes del taller».",
    targetView: "quote",
    illustration: "quote-to-product",
  },
  {
    id: "edit-orders",
    badge: "Pedidos y Facturas",
    title: "Edita precios y cotizaciones ya creadas",
    description:
      "Toca el ícono de lápiz en cualquier pedido (o «Editar precios / factura» dentro del detalle) para ajustar precios unitarios, servicios a medida, envío o datos del cliente.",
    tip: "Los pedidos web pendientes de precio aparecen marcados como «Por cotizar».",
    targetView: "orders",
    illustration: "edit-orders",
  },
  {
    id: "new-product-push",
    badge: "Catálogo + Push",
    title: "Avisa a tus clientes cada producto nuevo",
    description:
      "Al publicar un artículo nuevo en Productos, deja marcada la casilla «Notificar por Push a clientes» para enviar una alerta automática al celular y PC de quienes pidieron antes.",
    tip: "Puedes desmarcarla si solo estás guardando un borrador o prueba.",
    targetView: "products",
    illustration: "new-product-push",
  },
  {
    id: "security-shortcut",
    badge: "App y Seguridad",
    title: "Acceso oculto en la app + sesión de 7 días",
    description:
      "La app descargable muestra solo la tienda a tus clientes. Para entrar al admin desde la misma app, toca 5 veces rápidas el logo PIXEL CNC (o Ctrl+Shift+A en PC).",
    tip: "Activa tus notificaciones Push aquí en Ajustes; la sesión caduca sola a los 7 días.",
    targetView: "settings",
    illustration: "security-shortcut",
  },
];

export function hasSeenCurrentAdminRelease(): boolean {
  if (typeof window === "undefined") return true;
  try {
    return window.localStorage.getItem(SEEN_RELEASE_KEY) === CURRENT_ADMIN_RELEASE;
  } catch {
    return true;
  }
}

export function markCurrentAdminReleaseSeen(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(SEEN_RELEASE_KEY, CURRENT_ADMIN_RELEASE);
  } catch {
    // ignore storage errors
  }
}
