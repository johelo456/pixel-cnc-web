export type OrderChannel = "web" | "manual";
export type Scope = "all" | OrderChannel;
export type OrderStatus = "pendiente" | "produccion" | "listo" | "enviado" | "entregado";
export type DeliveryType = "envio" | "taller";
export type ProductCategory = string;
export type PricingMode = "fixed" | "wholesale" | "quote";
export type DisplayStyle = "grid" | "promo" | "featured";

export const DEFAULT_CATEGORIES: string[] = [
  "Rosas y Madres",
  "Llaveros",
  "Letreros",
  "Cartulina",
];

export interface ProductVariant {
  id: string;
  label: string;
  dimensions?: string;
  price: number;
  originalPrice?: number;
  wholesalePrice?: number;
  minWholesale?: number;
  image?: string;
  realPhoto?: string;
}

export interface CatalogProduct {
  id: string;
  name: string;
  category: ProductCategory;
  description: string;
  pricingMode: PricingMode;
  displayStyle: DisplayStyle;
  price: number;
  originalPrice?: number;
  wholesalePrice?: number;
  minWholesale?: number;
  quoteNote?: string;
  customQuote?: boolean;
  image: string;
  gallery?: string[]; // Fotos adicionales del producto (hasta 8 fotos totales junto con image)
  realPhoto?: string;
  dimensions?: string;
  material?: string;
  leadTime?: string;
  badge?: string;
  specifications: string[];
  variants?: ProductVariant[];
  allowCustomText?: boolean;
  customTextLabel?: string;
  customTextPlaceholder?: string;
  allowPhotoRef?: boolean;
  rating?: number;
  soldCount?: number;
  active?: boolean;
  hue: number;
}

export interface OrderLine {
  productId?: string;
  name: string;
  category: ProductCategory;
  qty: number;
  unitPrice: number;
  customNote?: string;
  isQuote?: boolean;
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
  createdAt?: string; // ISO timestamp real del pedido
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

export interface AdminAuthConfig {
  username: string;
  password: string;
}

export const DEFAULT_ADMIN_AUTH: AdminAuthConfig = {
  username: "admin",
  password: "",
};

/* ── Formatters (COP) ───────────────────────────────────────────────────── */
export const cop = (n: number) => `$${Math.round(n).toLocaleString("es-CO")}`;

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

export const FLOW: OrderStatus[] = ["pendiente", "produccion", "listo", "enviado", "entregado"];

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
  "Inter Rapidísimo",
  "Servientrega",
  "Coordinadora",
  "TCC",
  "Envía",
  "Domicilio local",
  "Recoge en taller",
];

export const PAYMENTS = [
  "Nequi",
  "Daviplata",
  "Transferencia Bancolombia",
  "Contraentrega",
  "Efectivo en taller",
  "Acordar por WhatsApp",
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

/* ── Full Real PIXEL CNC Product Catalog (Unified sizes/variants) ──────── */
export const CATALOG_PRODUCTS: CatalogProduct[] = [
  {
    id: "rosa-madera",
    name: "Rosa en Madera con Corazón Grabado",
    category: "Rosas y Madres",
    description:
      "Corte láser en MDF pintado a mano con base estable. Disponible en dos tamaños (10 cm y 18 cm); personalizamos el corazón con el nombre o fecha especial que prefieras.",
    pricingMode: "wholesale",
    displayStyle: "promo",
    price: 5000,
    originalPrice: 6500,
    wholesalePrice: 3500,
    minWholesale: 6,
    image: "/images/productos/rosa_mama/01_tamanos.jpg",
    realPhoto: "/images/productos/rosa_mama/02_foto_real.jpg",
    dimensions: "10 cm y 18 cm",
    material: "MDF 3 mm pintado + base",
    leadTime: "Listo en 24h",
    badge: "Más vendido",
    specifications: [
      "Disponible en Pequeña (10 cm) y Grande (18 cm)",
      "Corazón grabable con cualquier nombre, frase o fecha",
      "Precio mayorista desde 6 unidades ($3.500 peq. / $7.500 gde.)",
      "Ideal para Día de las Madres, Amor y Amistad o iglesias",
    ],
    variants: [
      {
        id: "rosa-18cm",
        label: "Grande (18 cm)",
        dimensions: "18 cm de alto",
        price: 10000,
        originalPrice: 12500,
        wholesalePrice: 7500,
        minWholesale: 6,
        image: "/images/productos/rosa_mama/01_tamanos.jpg",
        realPhoto: "/images/productos/rosa_mama/02_foto_real.jpg",
      },
      {
        id: "rosa-10cm",
        label: "Pequeña (10 cm)",
        dimensions: "10 cm de alto",
        price: 5000,
        originalPrice: 6500,
        wholesalePrice: 3500,
        minWholesale: 6,
        image: "/images/productos/rosa_mama/01_tamanos.jpg",
        realPhoto: "/images/productos/rosa_mama/02_foto_real.jpg",
      },
    ],
    allowCustomText: true,
    customTextLabel: "Nombre o frase en el corazón",
    customTextPlaceholder: "Ej: Mamá, Abuela, Feliz Día...",
    rating: 4.9,
    soldCount: 435,
    active: true,
    hue: 12,
  },
  {
    id: "rosa-maceta",
    name: "Rosa Calada en Maceta MDF (12 cm) Personalizable",
    category: "Rosas y Madres",
    description:
      "Diseño delicado en madera natural con grabado láser de alta precisión en la maceta. Escribe tu frase y mira cómo luce.",
    pricingMode: "wholesale",
    displayStyle: "promo",
    price: 6000,
    originalPrice: 7500,
    wholesalePrice: 4700,
    minWholesale: 6,
    image: "/images/productos/rosa_maceta/01_estudio.jpg",
    realPhoto: "/images/productos/rosa_maceta/02_foto_real.jpg",
    dimensions: "12 cm de alto",
    material: "MDF natural 3 mm + base blanca",
    leadTime: "Listo en 24h",
    badge: "Promo 6+",
    specifications: [
      "Altura: 12 cm con acabado natural grabado a láser",
      "Frase 100% personalizable en la maceta",
      "Desde 6 unidades queda en $4.700 c/u",
      "Incluye foto real sin editar para garantizar calidad",
    ],
    allowCustomText: true,
    customTextLabel: "Frase grabada en la maceta",
    customTextPlaceholder: "Ej: FELIZ DÍA Mamá / Te amo Abuela",
    rating: 4.9,
    soldCount: 185,
    active: true,
    hue: 34,
  },
  {
    id: "pack-evento-madres",
    name: "Recordatorio Rosa + Tarjeta Troquelada para Eventos",
    category: "Rosas y Madres",
    description:
      "Lote de rosas grabadas en la base con el nombre de tu iglesia, empresa o evento + tarjeta kraft con mensaje especial.",
    pricingMode: "wholesale",
    displayStyle: "promo",
    price: 9500,
    originalPrice: 12000,
    wholesalePrice: 7000,
    minWholesale: 12,
    image: "/images/portadas/dia_madres.jpg",
    dimensions: "18 cm + tarjeta kraft",
    material: "MDF pintado + cartulina kraft",
    leadTime: "2–3 días hábiles",
    badge: "Lote Eventos",
    specifications: [
      "Base personalizada con logo o nombre de iglesia/empresa",
      "Incluye tarjeta kraft troquelada con versículo o frase",
      "Descuento mayorista a partir de 12 unidades ($7.000 c/u)",
      "Envíos empacados con protección a todo Colombia",
    ],
    allowCustomText: true,
    customTextLabel: "Nombre del evento / texto de tarjeta",
    customTextPlaceholder: "Ej: Iglesia Betesda — Proverbios 31:28",
    allowPhotoRef: true,
    rating: 5.0,
    soldCount: 310,
    active: true,
    hue: 355,
  },
  {
    id: "portarretrato-familiar",
    name: "Portarretrato Familiar Grabado Láser + Frase de Pared",
    category: "Letreros",
    description:
      "Grabamos tu fotografía familiar directamente en madera con altísimo detalle, acompañado de frase en corte láser para tu sala.",
    pricingMode: "quote",
    displayStyle: "featured",
    price: 95000,
    originalPrice: 115000,
    customQuote: true,
    quoteNote: "Se cotiza según tamaño del portarretrato (25–40 cm) y longitud de la frase de pared.",
    image: "/images/productos/letreros/03_portarretrato_familiar.jpg",
    dimensions: "A medida (desde 30 cm)",
    material: "MDF 6 mm / Madera natural",
    leadTime: "3–4 días hábiles",
    badge: "Estrella CNC",
    specifications: [
      "Grabado láser HD a partir de cualquier fotografía familiar",
      "Incluye letras cortadas para pared (ej. versículo o apellido)",
      "Acabado profesional listo para colgar o instalar",
      "Te enviamos montaje previo antes de cortar",
    ],
    allowCustomText: true,
    customTextLabel: "Frase para pared y medidas aproximadas",
    customTextPlaceholder: "Ej: Yo y mi casa serviremos a Jehová · 60 cm ancho",
    allowPhotoRef: true,
    rating: 5.0,
    soldCount: 64,
    active: true,
    hue: 38,
  },
  {
    id: "letrero-negocio",
    name: "Aviso Colgante Personalizado para Negocio (MDF)",
    category: "Letreros",
    description:
      "Haz destacar la fachada o vitrina de tu local con un aviso en relieve pintado con tus colores corporativos e ícono.",
    pricingMode: "quote",
    displayStyle: "featured",
    price: 65000,
    originalPrice: 78000,
    customQuote: true,
    quoteNote: "Cotizamos según dimensiones del aviso, número de tablas colgantes y complejidad del logo.",
    image: "/images/productos/letreros/01_clinica_ropa.jpg",
    dimensions: "A medida (ej. 35×55 cm)",
    material: "MDF 5.5 mm en capas + pintura",
    leadTime: "2–4 días hábiles",
    badge: "Negocios",
    specifications: [
      "Corte en relieve 3D con letras e íconos de tu oficio",
      "Pintura resistente y cuerda o herraje listo para colgar",
      "100% adaptable a salones, tiendas, cafeterías o consultorios",
      "Cotización rápida sin compromiso al enviar tu pedido",
    ],
    allowCustomText: true,
    customTextLabel: "Nombre del negocio, colores y medidas",
    customTextPlaceholder: "Ej: Clínica de Ropa · Azul y blanco · 40×60 cm",
    allowPhotoRef: true,
    rating: 4.9,
    soldCount: 88,
    active: true,
    hue: 215,
  },
  {
    id: "letrero-hogar",
    name: "Letrero Decorativo Hogar con Apliques Dorados",
    category: "Letreros",
    description:
      "Letrero colgante con caligrafía en relieve y siluetas metálicas doradas para entrada de casa o regalo de hogar.",
    pricingMode: "quote",
    displayStyle: "grid",
    price: 55000,
    customQuote: true,
    quoteNote: "El precio final depende del tamaño y cantidad de palabras o apliques dorados.",
    image: "/images/productos/letreros/02_marlene_hogar.jpg",
    dimensions: "A medida (30×48 cm)",
    material: "MDF pintado + aplique espejo",
    leadTime: "2–3 días hábiles",
    badge: "Cotizable",
    specifications: [
      "Personalizable con apellido, nombre y bendición del hogar",
      "Apliques de mariposas, aves o flores en dorado",
      "Colores a elección (rojo, negro, madera natural, blanco)",
    ],
    allowCustomText: true,
    customTextLabel: "Nombre / frase y color preferido",
    customTextPlaceholder: "Ej: Familia Molina — Dios nos bendiga · Rojo y dorado",
    rating: 4.9,
    soldCount: 73,
    active: true,
    hue: 4,
  },
  {
    id: "letras-cartulina",
    name: "Letras en Cartulina Metalizada + Mariposas 3D",
    category: "Cartulina",
    description:
      "Cortamos cualquier frase, nombre o mensaje en cartulina espejo metalizada para cumpleaños, grados, bodas y Día de las Madres.",
    pricingMode: "quote",
    displayStyle: "grid",
    price: 25000,
    customQuote: true,
    quoteNote: "Cotizamos según la cantidad de palabras, altura de la letra y si incluye mariposas o estrellas.",
    image: "/images/productos/letras_cartulina/01_muestra.jpg",
    dimensions: "Según frase (60–120 cm)",
    material: "Cartulina espejo / metalizada",
    leadTime: "Listo en 24h",
    badge: "Cualquier frase",
    specifications: [
      "Corte limpio en cartulina espejo roja, dorada, plateada o fucsia",
      "Opcional set de mariposas 3D a juego",
      "Escribe tu frase y te confirmamos el valor exacto",
    ],
    allowCustomText: true,
    customTextLabel: "Escribe la frase exacta y color",
    customTextPlaceholder: "Ej: Feliz Cumpleaños Sofía · Dorado espejo con mariposas",
    rating: 4.9,
    soldCount: 156,
    active: true,
    hue: 345,
  },
  {
    id: "llavero-foto",
    name: "Llavero Grabado Láser con Fotografía Real",
    category: "Llaveros",
    description:
      "Lleva siempre a tus seres queridos o mascotas grabados a láser con nitidez sobre madera y herraje metálico.",
    pricingMode: "wholesale",
    displayStyle: "grid",
    price: 12000,
    wholesalePrice: 8500,
    minWholesale: 6,
    image: "/images/productos/llaveros/08_foto_laser_karen.jpg",
    dimensions: "5.5 cm",
    material: "Madera + herraje metálico",
    leadTime: "Listo en 24–48h",
    badge: "Con tu foto",
    specifications: [
      "Grabado láser de retrato a partir de tu foto de WhatsApp",
      "Opción de incluir nombre o fecha al respaldo",
      "Descuento desde 6 unidades ($8.500 c/u)",
    ],
    allowCustomText: true,
    customTextLabel: "Nombre / mensaje al respaldo",
    customTextPlaceholder: "Ej: Karen · Te amo mucho",
    allowPhotoRef: true,
    rating: 5.0,
    soldCount: 132,
    active: true,
    hue: 28,
  },
  {
    id: "llavero-corp",
    name: "Llavero Corporativo con Logo de Empresa (Pack)",
    category: "Llaveros",
    description:
      "Merchandising duradero para tu marca. Grabado y corte en la silueta exacta de tu logotipo con opción de tarjeta kraft.",
    pricingMode: "wholesale",
    displayStyle: "grid",
    price: 4500,
    wholesalePrice: 3200,
    minWholesale: 12,
    image: "/images/productos/llaveros/05_corporativo_nacional.jpg",
    dimensions: "5–6 cm",
    material: "MDF / Acrílico + argolla",
    leadTime: "2–3 días hábiles",
    badge: "12+ a $3.200",
    specifications: [
      "Corte exacto con la forma del logo de tu empresa",
      "Desde 12 unidades a $3.200 c/u (ideal publicidad)",
      "Envía tu logo después de confirmar el pedido",
    ],
    allowCustomText: true,
    customTextLabel: "Nombre de empresa / uso (Empresa, Evento, Personal)",
    customTextPlaceholder: "Ej: Empresa — Nacional de Servicios · 50 uds",
    allowPhotoRef: true,
    rating: 4.9,
    soldCount: 420,
    active: true,
    hue: 196,
  },
  {
    id: "llavero-color",
    name: "Llavero Publicitario Full Color + Silueta Láser",
    category: "Llaveros",
    description:
      "Impresión nítida a todo color protegida sobre corte láser de precisión para negocios, panaderías y emprendimientos.",
    pricingMode: "wholesale",
    displayStyle: "grid",
    price: 5500,
    wholesalePrice: 3800,
    minWholesale: 12,
    image: "/images/productos/llaveros/01_empresa_color.jpg",
    dimensions: "5.5 cm",
    material: "Base MDF + acabado full color",
    leadTime: "2–3 días hábiles",
    badge: "Full Color",
    specifications: [
      "Colores vivos con acabado brillante duradero",
      "Desde 12 unidades a $3.800 c/u",
      "Perfecto para fidelizar clientes de negocios locales",
    ],
    allowCustomText: true,
    customTextLabel: "Texto o nombre del negocio",
    customTextPlaceholder: "Ej: Panadería / Tienda — adjunto logo",
    allowPhotoRef: true,
    rating: 4.9,
    soldCount: 215,
    active: true,
    hue: 22,
  },
  {
    id: "llavero-silueta-h",
    name: "Llavero Inicial o Emblema Troquelado",
    category: "Llaveros",
    description:
      "Corte de silueta minimalista con iniciales, símbolos profesionales o emblemas corporativos.",
    pricingMode: "wholesale",
    displayStyle: "grid",
    price: 4500,
    wholesalePrice: 3200,
    minWholesale: 12,
    image: "/images/productos/llaveros/02_empresa_silueta_h.jpg",
    dimensions: "5 cm",
    material: "MDF / Acrílico cortado a láser",
    leadTime: "Listo en 24–48h",
    badge: "Silueta",
    specifications: [
      "Corte limpio en cualquier letra o silueta",
      "Mayorista desde 12 unidades ($3.200 c/u)",
    ],
    allowCustomText: true,
    customTextLabel: "Inicial, letra o diseño deseado",
    customTextPlaceholder: "Ej: Inicial H / Logo propio",
    allowPhotoRef: true,
    rating: 4.8,
    soldCount: 110,
    active: true,
    hue: 205,
  },
  {
    id: "llavero-papa",
    name: "Llavero Celebración Especial (Papá / Cumpleaños)",
    category: "Llaveros",
    description:
      "Diseños temáticos listos para celebrar el Día del Padre, cumpleaños, aniversarios y grados con frase personalizada.",
    pricingMode: "wholesale",
    displayStyle: "grid",
    price: 5000,
    wholesalePrice: 3500,
    minWholesale: 12,
    image: "/images/productos/llaveros/03_celebracion_papa.jpg",
    dimensions: "5.5 cm",
    material: "MDF pintado / grabado",
    leadTime: "Listo en 24h",
    badge: "Celebración",
    specifications: [
      "Ideal para colegios, empresas e iglesias",
      "Desde 12 unidades a $3.500 c/u",
    ],
    allowCustomText: true,
    customTextLabel: "Ocasión y frase corta",
    customTextPlaceholder: "Ej: Feliz Día Papá · Te queremos",
    rating: 4.9,
    soldCount: 165,
    active: true,
    hue: 165,
  },
  {
    id: "llavero-personal",
    name: "Llavero Personaje / Mascota Silueta a Medida",
    category: "Llaveros",
    description:
      "Convertimos tu personaje favorito, dibujo o mascota en un llavero único cortado con la silueta exacta.",
    pricingMode: "wholesale",
    displayStyle: "grid",
    price: 5000,
    wholesalePrice: 3800,
    minWholesale: 6,
    image: "/images/productos/llaveros/04_personal_pollito.jpg",
    dimensions: "5.5 cm",
    material: "MDF + acabado color",
    leadTime: "Listo en 24–48h",
    badge: "Personal",
    specifications: [
      "Corte exacto de cualquier personaje o mascota",
      "Desde 6 unidades queda en $3.800 c/u",
    ],
    allowCustomText: true,
    customTextLabel: "Personaje, nombre o idea",
    customTextPlaceholder: "Ej: Perrito + nombre Max",
    allowPhotoRef: true,
    rating: 4.9,
    soldCount: 94,
    active: true,
    hue: 48,
  },
  {
    id: "llavero-evento",
    name: "Llavero Ministerio / Evento / Recordatorio Grupal",
    category: "Llaveros",
    description:
      "Recordatorios grabados a láser para congresos, ministerios, bautizos, matrimonios y reuniones especiales.",
    pricingMode: "wholesale",
    displayStyle: "grid",
    price: 4500,
    wholesalePrice: 3000,
    minWholesale: 12,
    image: "/images/productos/llaveros/06_evento_ujieres.jpg",
    dimensions: "5.5 cm",
    material: "MDF grabado láser",
    leadTime: "2 días hábiles",
    badge: "12+ a $3.000",
    specifications: [
      "Grabado limpio de texto, versículo y fecha del evento",
      "Súper económico por lote: $3.000 desde 12 unidades",
    ],
    allowCustomText: true,
    customTextLabel: "Nombre del evento, cita y fecha",
    customTextPlaceholder: "Ej: Ministerio de Ujieres · Salmos 100:2",
    rating: 5.0,
    soldCount: 280,
    active: true,
    hue: 32,
  },
  {
    id: "llavero-fe",
    name: "Llavero Siluetas de Fe y Regalos con Mensaje",
    category: "Llaveros",
    description:
      "Cruces, corazones, peces y siluetas inspiradoras grabadas en madera natural para regalar con propósito.",
    pricingMode: "wholesale",
    displayStyle: "grid",
    price: 5000,
    wholesalePrice: 3500,
    minWholesale: 12,
    image: "/images/productos/llaveros/07_siluetas_fe.jpg",
    dimensions: "5.5 cm",
    material: "Madera MDF natural 3 mm",
    leadTime: "Listo en 24h",
    badge: "Personalizable",
    specifications: [
      "Variedad de siluetas cortadas con láser de precisión",
      "Desde 12 unidades a $3.500 c/u",
    ],
    allowCustomText: true,
    customTextLabel: "Silueta y palabra grabada",
    customTextPlaceholder: "Ej: Corazón con palabra Fe / Nombre",
    rating: 4.9,
    soldCount: 148,
    active: true,
    hue: 15,
  },
];

export function unitPriceFor(
  prod: CatalogProduct,
  qty: number,
  variant?: ProductVariant,
): number {
  const basePrice = variant ? variant.price : prod.price;
  const wp = variant ? variant.wholesalePrice : prod.wholesalePrice;
  const minW = variant ? variant.minWholesale : prod.minWholesale;
  if (prod.pricingMode !== "quote" && wp && minW && qty >= minW) {
    return wp;
  }
  return basePrice;
}

export function minRetailPrice(prod: CatalogProduct): number {
  if (prod.variants && prod.variants.length > 0) {
    return Math.min(...prod.variants.map((v) => v.price));
  }
  return prod.price;
}

export function minWholesaleInfo(prod: CatalogProduct): { price: number; min: number } | null {
  if (prod.pricingMode !== "wholesale") return null;
  if (prod.variants && prod.variants.length > 0) {
    const withW = prod.variants.filter((v) => v.wholesalePrice && v.minWholesale);
    if (withW.length > 0) {
      const lowest = withW.reduce((a, b) => ((b.wholesalePrice ?? Infinity) < (a.wholesalePrice ?? Infinity) ? b : a));
      return { price: lowest.wholesalePrice!, min: lowest.minWholesale! };
    }
  }
  if (prod.wholesalePrice && prod.minWholesale) {
    return { price: prod.wholesalePrice, min: prod.minWholesale };
  }
  return null;
}

/* ── Order Calculations ─────────────────────────────────────────────────── */
export const orderSubtotal = (o: Order) => o.lines.reduce((s, l) => s + l.qty * l.unitPrice, 0);
export const orderTotal = (o: Order) => orderSubtotal(o) + (o.deliveryType === "envio" ? o.shippingCost : 0);
export const orderUnits = (o: Order) => o.lines.reduce((s, l) => s + l.qty, 0);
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

/* ── Seed Orders ────────────────────────────────────────────────────────── */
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
    paymentMethod: "Efectivo en taller",
    paymentPaid: true,
    status: "entregado",
    placed: 2880,
    shippingCost: 0,
    lines: [
      {
        productId: "llavero-color",
        name: "Llavero Publicitario Full Color + Silueta Láser",
        category: "Llaveros",
        qty: 35,
        unitPrice: 3800,
        customNote: "Redondo a color logo Masa Lista + números de pedido",
        hue: 22,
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
        name: "Aviso Colgante Personalizado para Negocio (MDF)",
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
export const ACTIVE_MONTH_IDX = 9;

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

export const DAYS = ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"];
export const DAYPARTS = ["12 AM – 8 AM", "8 AM – 12 PM", "12 PM – 6 PM", "6 PM – 12 AM"];
export const DAYPART_SHORT = ["0–8h", "8–12h", "12–6p", "6p–12a"];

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
