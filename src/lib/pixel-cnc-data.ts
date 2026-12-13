export type OrderChannel = "web" | "manual";
export type Scope = "all" | OrderChannel;
export type OrderStatus = "pendiente" | "produccion" | "listo" | "enviado" | "entregado";
export type DeliveryType = "envio" | "taller";
export type ProductCategory = "Rosas y Madres" | "Llaveros" | "Letreros" | "Cartulina";

export interface CatalogProduct {
  id: string;
  name: string;
  category: ProductCategory;
  price: number;
  wholesalePrice?: number;
  minWholesale?: number;
  customQuote?: boolean;
  image: string;
  hue: number;
}

export interface OrderLine {
  productId?: string;
  name: string;
  category: ProductCategory;
  qty: number;
  unitPrice: number;
  customNote?: string;
  hue: number;
}

export interface OrderEvent {
  status: OrderStatus;
  ago: number; // minutes ago
  by: string;
}

export interface ShippingInfo {
  fullName: string;
  phone: string;
  documentId: string;
  address: string;
  neighborhood: string;
  city: string;
  department: string;
  carrier: string;
  guideNumber?: string;
  packages: number;
  fragile: boolean;
  notes?: string;
}

export interface Order {
  id: string;
  customerId: string;
  customerName: string;
  hue: number;
  channel: OrderChannel;
  deliveryType: DeliveryType;
  paymentMethod: string;
  paymentPaid: boolean;
  status: OrderStatus;
  placed: number; // minutes ago
  shippingCost: number;
  lines: OrderLine[];
  shipping: ShippingInfo;
  history: OrderEvent[];
}

export interface CustomerProfile {
  id: string;
  fullName: string;
  phone: string;
  documentId: string;
  address: string;
  neighborhood: string;
  city: string;
  department: string;
  segment: "Detal" | "Mayorista" | "Empresa / Iglesia";
  hue: number;
  notes?: string;
}

export interface SenderConfig {
  storeName: string;
  ownerName: string;
  documentId: string;
  phone: string;
  address: string;
  city: string;
  department: string;
  defaultCarrier: string;
}

/* ── Formatters (COP) ───────────────────────────────────────────────────── */
export const cop = (n: number) =>
  `$${Math.round(n).toLocaleString("es-CO")}`;

export const copK = (n: number) => {
  if (n >= 1_000_000) return `$${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `$${Math.round(n / 1_000)}k`;
  return `$${Math.round(n)}`;
};

export const num = (n: number) => Math.round(n).toLocaleString("es-CO");
export const pct = (n: number, d = 0) => `${(n * 100).toFixed(d)}%`;

export const initialsOf = (name: string) =>
  name
    .replace(/&/g, "")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w.charAt(0).toUpperCase())
    .join("") || "PC";

export function relTime(min: number): string {
  if (min < 1) return "justo ahora";
  if (min < 60) return `hace ${Math.round(min)} min`;
  if (min < 1440) return `hace ${Math.round(min / 60)} h`;
  const d = Math.round(min / 1440);
  return d === 1 ? "ayer" : `hace ${d} días`;
}

export const FLOW: OrderStatus[] = [
  "pendiente",
  "produccion",
  "listo",
  "enviado",
  "entregado",
];

export const STATUS_LABEL: Record<OrderStatus, string> = {
  pendiente: "Pendiente",
  produccion: "En corte",
  listo: "Listo",
  enviado: "Enviado",
  entregado: "Entregado",
};

export const STATUS_DOT: Record<OrderStatus, string> = {
  pendiente: "var(--cb-warn)",
  produccion: "var(--cb-primary)",
  listo: "var(--cb-sea)",
  enviado: "var(--cb-c4)",
  entregado: "var(--cb-up)",
};

export const CARRIERS = [
  "Servientrega",
  "Inter Rapidísimo",
  "Coordinadora",
  "Envía",
  "Domicilio local",
  "Recoge en taller",
];

export const PAYMENTS = [
  "Nequi",
  "Daviplata",
  "Transferencia Bancolombia",
  "Efectivo",
  "Contraentrega",
];

export const DEFAULT_SENDER: SenderConfig = {
  storeName: "PIXEL CNC",
  ownerName: "Josué Molina",
  documentId: "NIT / CC 1.098.000.000",
  phone: "+57 300 000 0000",
  address: "Taller PIXEL CNC · Centro",
  city: "Girón",
  department: "Santander",
  defaultCarrier: "Inter Rapidísimo",
};

/* ── Real PIXEL CNC Product Catalog (using preserved real photos) ───────── */
export const CATALOG_PRODUCTS: CatalogProduct[] = [
  {
    id: "rosa-grande",
    name: "Rosa en Madera Grande (18 cm)",
    category: "Rosas y Madres",
    price: 10000,
    wholesalePrice: 7500,
    minWholesale: 6,
    image: "/images/productos/rosa_mama/01_tamanos.jpg",
    hue: 12,
  },
  {
    id: "rosa-pequena",
    name: "Rosa en Madera Pequeña (10 cm)",
    category: "Rosas y Madres",
    price: 5000,
    wholesalePrice: 3500,
    minWholesale: 6,
    image: "/images/productos/rosa_mama/01_tamanos.jpg",
    hue: 350,
  },
  {
    id: "rosa-maceta",
    name: "Rosa Calada en Maceta MDF (12 cm)",
    category: "Rosas y Madres",
    price: 6000,
    wholesalePrice: 4700,
    minWholesale: 6,
    image: "/images/productos/rosa_maceta/01_estudio.jpg",
    hue: 34,
  },
  {
    id: "letras-cartulina",
    name: "Letras en Cartulina Metalizada",
    category: "Cartulina",
    price: 25000,
    customQuote: true,
    image: "/images/productos/letras_cartulina/01_muestra.jpg",
    hue: 345,
  },
  {
    id: "letrero-negocio",
    name: "Aviso Colgante para Negocio (MDF)",
    category: "Letreros",
    price: 65000,
    customQuote: true,
    image: "/images/productos/letreros/01_clinica_ropa.jpg",
    hue: 215,
  },
  {
    id: "letrero-hogar",
    name: "Letrero Decorativo Hogar con Apliques",
    category: "Letreros",
    price: 55000,
    customQuote: true,
    image: "/images/productos/letreros/02_marlene_hogar.jpg",
    hue: 4,
  },
  {
    id: "portarretrato-familiar",
    name: "Portarretrato Familiar Láser + Frase Pared",
    category: "Letreros",
    price: 95000,
    customQuote: true,
    image: "/images/productos/letreros/03_portarretrato_familiar.jpg",
    hue: 38,
  },
  {
    id: "llavero-foto",
    name: "Llavero Grabado Láser con Fotografía",
    category: "Llaveros",
    price: 12000,
    wholesalePrice: 8500,
    minWholesale: 6,
    image: "/images/productos/llaveros/08_foto_laser_karen.jpg",
    hue: 28,
  },
  {
    id: "llavero-corp",
    name: "Llavero Corporativo / Evento (MDF)",
    category: "Llaveros",
    price: 4500,
    wholesalePrice: 3200,
    minWholesale: 12,
    image: "/images/productos/llaveros/05_corporativo_nacional.jpg",
    hue: 196,
  },
  {
    id: "llavero-silueta",
    name: "Llavero Silueta / Celebración Multicolor",
    category: "Llaveros",
    price: 5000,
    wholesalePrice: 3500,
    minWholesale: 12,
    image: "/images/productos/llaveros/03_celebracion_papa.jpg",
    hue: 165,
  },
];

export function unitPriceFor(prod: CatalogProduct, qty: number): number {
  if (prod.wholesalePrice && prod.minWholesale && qty >= prod.minWholesale) {
    return prod.wholesalePrice;
  }
  return prod.price;
}

/* ── Order Calculations ─────────────────────────────────────────────────── */
export const orderSubtotal = (o: Order) =>
  o.lines.reduce((s, l) => s + l.qty * l.unitPrice, 0);

export const orderTotal = (o: Order) =>
  orderSubtotal(o) + (o.deliveryType === "envio" ? o.shippingCost : 0);

export const orderUnits = (o: Order) =>
  o.lines.reduce((s, l) => s + l.qty, 0);

export const isOpenOrder = (o: Order) =>
  o.status === "pendiente" || o.status === "produccion" || o.status === "listo";

/* ── Seed Customers ─────────────────────────────────────────────────────── */
export const SEED_CUSTOMERS: CustomerProfile[] = [
  {
    id: "c-betesda",
    fullName: "Iglesia Betesda Nuevo Girón",
    phone: "316 442 8910",
    documentId: "NIT 900.412.331-2",
    address: "Cra 24 # 31-18",
    neighborhood: "Nuevo Girón",
    city: "Girón",
    department: "Santander",
    segment: "Empresa / Iglesia",
    hue: 205,
    notes: "Pedidos recurrentes para fechas especiales y ministerios.",
  },
  {
    id: "c-marlene",
    fullName: "Marlene Castellanos",
    phone: "312 885 1044",
    documentId: "CC 63.489.210",
    address: "Calle 45 # 18-62 Apto 302",
    neighborhood: "Cañaveral",
    city: "Floridablanca",
    department: "Santander",
    segment: "Detal",
    hue: 348,
    notes: "Prefiere colores rojo y dorado.",
  },
  {
    id: "c-trigo",
    fullName: "La Sabrosura del Trigo",
    phone: "316 552 0861",
    documentId: "NIT 901.209.440-8",
    address: "Av. Los Caneyes # 12-40 Local 3",
    neighborhood: "Poblado",
    city: "Girón",
    department: "Santander",
    segment: "Mayorista",
    hue: 35,
    notes: "Llaveros publicitarios a color por lotes de 30+ unidades.",
  },
  {
    id: "c-karen",
    fullName: "Karen Sofía Delgado",
    phone: "301 774 2295",
    documentId: "CC 1.098.761.320",
    address: "Cra 33 # 52-19",
    neighborhood: "Cabecera del Llano",
    city: "Bucaramanga",
    department: "Santander",
    segment: "Detal",
    hue: 162,
  },
  {
    id: "c-nacional",
    fullName: "Nacional de Servicios S.A.S.",
    phone: "315 309 6612",
    documentId: "NIT 804.015.882-1",
    address: "Calle 36 # 15-32 Oficina 405",
    neighborhood: "Centro",
    city: "Bucaramanga",
    department: "Santander",
    segment: "Empresa / Iglesia",
    hue: 220,
    notes: "Requiere empaque en cartón kraft troquelado.",
  },
  {
    id: "c-clinica",
    fullName: "Clínica de Ropa El Detalle",
    phone: "318 602 4518",
    documentId: "CC 37.840.119",
    address: "Cra 15 # 8-22",
    neighborhood: "Centro",
    city: "Piedecuesta",
    department: "Santander",
    segment: "Detal",
    hue: 192,
  },
  {
    id: "c-andrea",
    fullName: "Andrea Paola Rincón",
    phone: "320 914 3380",
    documentId: "CC 1.095.812.004",
    address: "Calle 104 # 14B-28 Casa 12",
    neighborhood: "Provenza",
    city: "Bucaramanga",
    department: "Santander",
    segment: "Mayorista",
    hue: 280,
    notes: "Revendedora de detalles para Día de las Madres.",
  },
];

/* ── Seed Orders (100% realistic PIXEL CNC Colombia orders) ─────────────── */
function mkHistory(status: OrderStatus, placed: number, channel: OrderChannel): OrderEvent[] {
  const reach = FLOW.indexOf(status);
  return FLOW.slice(0, reach + 1).map((st, i) => ({
    status: st,
    ago: Math.max(1, Math.round(placed - i * (placed / (reach + 1.35)))),
    by: i === 0 ? (channel === "web" ? "Catálogo web" : "Josué (Manual)") : "Josué Molina",
  }));
}

export const SEED_ORDERS: Order[] = [
  {
    id: "#PC-1048",
    customerId: "c-betesda",
    customerName: "Iglesia Betesda Nuevo Girón",
    hue: 205,
    channel: "manual",
    deliveryType: "envio",
    paymentMethod: "Transferencia Bancolombia",
    paymentPaid: true,
    status: "produccion",
    placed: 28,
    shippingCost: 12000,
    lines: [
      {
        productId: "rosa-grande",
        name: "Rosa en Madera Grande (18 cm)",
        category: "Rosas y Madres",
        qty: 24,
        unitPrice: 7500,
        customNote: 'Corazón: "Mamá" · Base grabada: "Betesda Nuevo Girón"',
        hue: 12,
      },
      {
        productId: "llavero-corp",
        name: "Llavero Corporativo / Evento (MDF)",
        category: "Llaveros",
        qty: 20,
        unitPrice: 3200,
        customNote: 'Grabado: "Ministerio de Ujieres — Salmos 100:2"',
        hue: 196,
      },
    ],
    shipping: {
      fullName: "Iglesia Betesda Nuevo Girón",
      phone: "316 442 8910",
      documentId: "NIT 900.412.331-2",
      address: "Cra 24 # 31-18",
      neighborhood: "Nuevo Girón",
      city: "Girón",
      department: "Santander",
      carrier: "Domicilio local",
      packages: 2,
      fragile: true,
      notes: "Entregar en portería principal antes de las 5:00 p. m.",
    },
    history: mkHistory("produccion", 28, "manual"),
  },
  {
    id: "#PC-1047",
    customerId: "c-andrea",
    customerName: "Andrea Paola Rincón",
    hue: 280,
    channel: "web",
    deliveryType: "envio",
    paymentMethod: "Nequi",
    paymentPaid: true,
    status: "pendiente",
    placed: 75,
    shippingCost: 14000,
    lines: [
      {
        productId: "rosa-maceta",
        name: "Rosa Calada en Maceta MDF (12 cm)",
        category: "Rosas y Madres",
        qty: 12,
        unitPrice: 4700,
        customNote: 'Grabado: "FELIZ DÍA / Mamá"',
        hue: 34,
      },
      {
        productId: "rosa-pequena",
        name: "Rosa en Madera Pequeña (10 cm)",
        category: "Rosas y Madres",
        qty: 10,
        unitPrice: 3500,
        customNote: '6 con "Mamá" y 4 con "Abuela"',
        hue: 350,
      },
    ],
    shipping: {
      fullName: "Andrea Paola Rincón",
      phone: "320 914 3380",
      documentId: "CC 1.095.812.004",
      address: "Calle 104 # 14B-28 Casa 12",
      neighborhood: "Provenza",
      city: "Bucaramanga",
      department: "Santander",
      carrier: "Inter Rapidísimo",
      packages: 1,
      fragile: true,
      notes: "Llamar 10 min antes de llegar.",
    },
    history: mkHistory("pendiente", 75, "web"),
  },
  {
    id: "#PC-1046",
    customerId: "c-karen",
    customerName: "Karen Sofía Delgado",
    hue: 162,
    channel: "web",
    deliveryType: "envio",
    paymentMethod: "Nequi",
    paymentPaid: true,
    status: "listo",
    placed: 210,
    shippingCost: 11000,
    lines: [
      {
        productId: "llavero-foto",
        name: "Llavero Grabado Láser con Fotografía",
        category: "Llaveros",
        qty: 2,
        unitPrice: 12000,
        customNote: 'Foto retrato "Karen" + 2 dijes de corazón rojo',
        hue: 28,
      },
      {
        productId: "letras-cartulina",
        name: "Letras en Cartulina Metalizada",
        category: "Cartulina",
        qty: 1,
        unitPrice: 28000,
        customNote: '"Feliz Día Mamá" · Rojo espejo · Pared Mediano · Con mariposas',
        hue: 345,
      },
    ],
    shipping: {
      fullName: "Karen Sofía Delgado",
      phone: "301 774 2295",
      documentId: "CC 1.098.761.320",
      address: "Cra 33 # 52-19",
      neighborhood: "Cabecera del Llano",
      city: "Bucaramanga",
      department: "Santander",
      carrier: "Servientrega",
      guideNumber: "914820341",
      packages: 1,
      fragile: true,
      notes: "No doblar — contiene cartulina metalizada.",
    },
    history: mkHistory("listo", 210, "web"),
  },
  {
    id: "#PC-1045",
    customerId: "c-nacional",
    customerName: "Nacional de Servicios S.A.S.",
    hue: 220,
    channel: "manual",
    deliveryType: "envio",
    paymentMethod: "Transferencia Bancolombia",
    paymentPaid: true,
    status: "enviado",
    placed: 540,
    shippingCost: 16500,
    lines: [
      {
        productId: "llavero-corp",
        name: "Llavero Corporativo / Evento (MDF)",
        category: "Llaveros",
        qty: 50,
        unitPrice: 3200,
        customNote: "Logo tricolor + cartón kraft de exhibición",
        hue: 196,
      },
    ],
    shipping: {
      fullName: "Nacional de Servicios S.A.S.",
      phone: "315 309 6612",
      documentId: "NIT 804.015.882-1",
      address: "Calle 36 # 15-32 Oficina 405",
      neighborhood: "Centro",
      city: "Bucaramanga",
      department: "Santander",
      carrier: "Coordinadora",
      guideNumber: "0048829102",
      packages: 1,
      fragile: false,
      notes: "Recepción piso 4 — preguntar por Laura.",
    },
    history: mkHistory("enviado", 540, "manual"),
  },
  {
    id: "#PC-1044",
    customerId: "c-marlene",
    customerName: "Marlene Castellanos",
    hue: 348,
    channel: "web",
    deliveryType: "envio",
    paymentMethod: "Daviplata",
    paymentPaid: true,
    status: "entregado",
    placed: 1620,
    shippingCost: 12000,
    lines: [
      {
        productId: "letrero-hogar",
        name: "Letrero Decorativo Hogar con Apliques",
        category: "Letreros",
        qty: 1,
        unitPrice: 58000,
        customNote: '"Marlene — Dios nos Bendiga" · Rojo con aves doradas',
        hue: 4,
      },
      {
        productId: "portarretrato-familiar",
        name: "Portarretrato Familiar Láser + Frase Pared",
        category: "Letreros",
        qty: 1,
        unitPrice: 95000,
        customNote: '"Yo y mi casa serviremos a JEHOVÁ — Josué 24:15"',
        hue: 38,
      },
    ],
    shipping: {
      fullName: "Marlene Castellanos",
      phone: "312 885 1044",
      documentId: "CC 63.489.210",
      address: "Calle 45 # 18-62 Apto 302",
      neighborhood: "Cañaveral",
      city: "Floridablanca",
      department: "Santander",
      carrier: "Inter Rapidísimo",
      guideNumber: "7001928374",
      packages: 1,
      fragile: true,
      notes: "Dejar en portería si no contesta.",
    },
    history: mkHistory("entregado", 1620, "web"),
  },
  {
    id: "#PC-1043",
    customerId: "c-trigo",
    customerName: "La Sabrosura del Trigo",
    hue: 35,
    channel: "manual",
    deliveryType: "taller",
    paymentMethod: "Efectivo",
    paymentPaid: true,
    status: "entregado",
    placed: 2880,
    shippingCost: 0,
    lines: [
      {
        productId: "llavero-silueta",
        name: "Llavero Silueta / Celebración Multicolor",
        category: "Llaveros",
        qty: 35,
        unitPrice: 3500,
        customNote: "Redondo a color logo Masa Lista + números de pedido",
        hue: 165,
      },
    ],
    shipping: {
      fullName: "La Sabrosura del Trigo",
      phone: "316 552 0861",
      documentId: "NIT 901.209.440-8",
      address: "Av. Los Caneyes # 12-40 Local 3",
      neighborhood: "Poblado",
      city: "Girón",
      department: "Santander",
      carrier: "Recoge en taller",
      packages: 1,
      fragile: false,
    },
    history: mkHistory("entregado", 2880, "manual"),
  },
  {
    id: "#PC-1042",
    customerId: "c-clinica",
    customerName: "Clínica de Ropa El Detalle",
    hue: 192,
    channel: "manual",
    deliveryType: "taller",
    paymentMethod: "Nequi",
    paymentPaid: true,
    status: "entregado",
    placed: 4320,
    shippingCost: 0,
    lines: [
      {
        productId: "letrero-negocio",
        name: "Aviso Colgante para Negocio (MDF)",
        category: "Letreros",
        qty: 1,
        unitPrice: 68000,
        customNote: '"CLÍNICA DE ROPA" · Flecha azul rey con tijeras doradas',
        hue: 215,
      },
    ],
    shipping: {
      fullName: "Clínica de Ropa El Detalle",
      phone: "318 602 4518",
      documentId: "CC 37.840.119",
      address: "Cra 15 # 8-22",
      neighborhood: "Centro",
      city: "Piedecuesta",
      department: "Santander",
      carrier: "Recoge en taller",
      packages: 1,
      fragile: true,
    },
    history: mkHistory("entregado", 4320, "manual"),
  },
];

/* ── Historical Monthly Revenue Baseline (in thousands of COP) ──────────── */
export const MONTHS = ["Ene", "Feb", "Mar", "Abr", "May", "Jun", "Jul", "Ago", "Sep", "Oct", "Nov", "Dic"];
export const CURRENT_MONTH = 11; // Dic 2026 (0-indexed -> index 11 or 9; let's use index 9 Oct so Nov/Dic show forecast cleanly, or index 10 Nov!)
export const ACTIVE_MONTH_IDX = 9; // Oct (Nov/Dic = proyección)

export const MONTHLY_BASE_K: Record<OrderChannel, Record<"cur" | "prev", number[]>> = {
  web: {
    cur: [420, 510, 680, 590, 1140, 820, 740, 690, 920, 880, 1050, 1290],
    prev: [290, 340, 460, 410, 890, 610, 540, 520, 680, 640, 790, 980],
  },
  manual: {
    cur: [640, 710, 820, 760, 1480, 980, 890, 940, 1120, 1040, 1240, 1520],
    prev: [520, 580, 640, 610, 1180, 790, 730, 760, 880, 830, 990, 1210],
  },
};

/* Orders volume by day & time block (NOT website visits — actual incoming orders!) */
export const DAYS = ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"];
export const DAYPARTS = ["8 AM – 11 AM", "11 AM – 2 PM", "2 PM – 5 PM", "5 PM – 8 PM"];
export const DAYPART_SHORT = ["8–11a", "11–2p", "2–5p", "5–8p"];

export const ORDER_HEAT: Record<OrderChannel, number[][]> = {
  web: [
    [2, 3, 2, 4, 3, 6, 4],
    [4, 5, 6, 5, 7, 9, 5],
    [6, 5, 7, 8, 9, 11, 6],
    [8, 7, 9, 8, 10, 7, 8],
  ],
  manual: [
    [5, 4, 6, 5, 7, 10, 2],
    [7, 6, 8, 7, 9, 12, 3],
    [8, 9, 7, 10, 11, 9, 1],
    [3, 4, 5, 4, 6, 4, 0],
  ],
};
