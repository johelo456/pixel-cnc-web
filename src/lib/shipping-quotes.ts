export interface ColombiaDepartment {
  code: string; // Envia 2-digit state code
  name: string;
  cities: string[];
}

export const COLOMBIA_DEPARTMENTS: ColombiaDepartment[] = [
  { code: "SN", name: "Santander", cities: ["Bucaramanga", "Girón", "Floridablanca", "Piedecuesta", "Barrancabermeja", "San Gil", "Socorro", "Málaga", "Barbosa", "Lebrija"] },
  { code: "DC", name: "Bogotá D.C.", cities: ["Bogotá"] },
  { code: "AN", name: "Antioquia", cities: ["Medellín", "Bello", "Envigado", "Itagüí", "Sabaneta", "Rionegro", "Apartadó", "Turbo", "Caucasia", "La Estrella"] },
  { code: "VC", name: "Valle del Cauca", cities: ["Cali", "Palmira", "Buenaventura", "Tuluá", "Cartago", "Buga", "Jamundí", "Yumbo"] },
  { code: "AT", name: "Atlántico", cities: ["Barranquilla", "Soledad", "Malambo", "Sabanalarga", "Puerto Colombia"] },
  { code: "CN", name: "Cundinamarca", cities: ["Soacha", "Chía", "Zipaquirá", "Facatativá", "Fusagasugá", "Girardot", "Mosquera", "Madrid", "Funza", "Cajicá"] },
  { code: "BL", name: "Bolívar", cities: ["Cartagena", "Magangué", "Turbaco", "Arjona", "El Carmen de Bolívar"] },
  { code: "NS", name: "Norte de Santander", cities: ["Cúcuta", "Ocaña", "Villa del Rosario", "Los Patios", "Pamplona"] },
  { code: "RI", name: "Risaralda", cities: ["Pereira", "Dosquebradas", "Santa Rosa de Cabal", "La Virginia"] },
  { code: "CL", name: "Caldas", cities: ["Manizales", "La Dorada", "Chinchiná", "Villamaría"] },
  { code: "QU", name: "Quindío", cities: ["Armenia", "Calarcá", "Montenegro", "La Tebaida", "Quimbaya"] },
  { code: "TO", name: "Tolima", cities: ["Ibagué", "Espinal", "Melgar", "Honda", "Mariquita"] },
  { code: "ME", name: "Meta", cities: ["Villavicencio", "Acacías", "Granada", "Puerto López"] },
  { code: "BY", name: "Boyacá", cities: ["Tunja", "Duitama", "Sogamoso", "Chiquinquirá", "Paipa"] },
  { code: "HU", name: "Huila", cities: ["Neiva", "Pitalito", "Garzón", "La Plata"] },
  { code: "MA", name: "Magdalena", cities: ["Santa Marta", "Ciénaga", "Fundación", "El Banco"] },
  { code: "CE", name: "Cesar", cities: ["Valledupar", "Aguachica", "Agustín Codazzi", "Bosconia"] },
  { code: "CO", name: "Córdoba", cities: ["Montería", "Lorica", "Sahagún", "Cereté", "Montelíbano"] },
  { code: "SU", name: "Sucre", cities: ["Sincelejo", "Corozal", "San Marcos", "Tolú"] },
  { code: "NA", name: "Nariño", cities: ["Pasto", "Ipiales", "Tumaco", "Túquerres"] },
  { code: "CU", name: "Cauca", cities: ["Popayán", "Santander de Quilichao", "Puerto Tejada"] },
  { code: "CS", name: "Casanare", cities: ["Yopal", "Aguazul", "Villanueva", "Paz de Ariporo"] },
  { code: "LG", name: "La Guajira", cities: ["Riohacha", "Maicao", "Uribia", "Fonseca"] },
  { code: "CA", name: "Caquetá", cities: ["Florencia", "San Vicente del Caguán"] },
  { code: "AR", name: "Arauca", cities: ["Arauca", "Saravena", "Tame"] },
  { code: "PU", name: "Putumayo", cities: ["Mocoa", "Puerto Asís", "Orito"] },
  { code: "CH", name: "Chocó", cities: ["Quibdó", "Istmina"] },
  { code: "SA", name: "San Andrés y Providencia", cities: ["San Andrés", "Providencia"] },
  { code: "AM", name: "Amazonas", cities: ["Leticia"] },
  { code: "GA", name: "Guaviare", cities: ["San José del Guaviare"] },
  { code: "GU", name: "Guainía", cities: ["Inírida"] },
  { code: "VA", name: "Vaupés", cities: ["Mitú"] },
  { code: "VI", name: "Vichada", cities: ["Puerto Carreño"] },
];

export function normalizeDepartmentName(raw: string): string {
  const clean = (raw || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
  if (!clean) return "Santander";
  if (clean.includes("bogot") || clean === "dc" || clean === "d.c.") return "Bogotá D.C.";
  const match = COLOMBIA_DEPARTMENTS.find((d) => {
    const dn = d.name
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase();
    return dn === clean || d.code.toLowerCase() === clean || dn.startsWith(clean);
  });
  return match ? match.name : raw.trim() || "Santander";
}

export function getCitiesForDepartment(departmentName: string): string[] {
  const normalized = normalizeDepartmentName(departmentName);
  return COLOMBIA_DEPARTMENTS.find((d) => d.name === normalized)?.cities ?? [];
}

export interface ShippingQuoteItemInput {
  category?: string;
  dimensions?: string;
  qty: number;
  unitPrice: number;
}

export interface EstimatedPackage {
  weightKg: number;
  lengthCm: number;
  widthCm: number;
  heightCm: number;
  declaredValue: number;
}

/**
 * Calcula un peso y volumen realista para empaques de corte láser (MDF, acrílico, cartulina)
 * respetando mínimos operativos de transportadoras colombianas (mín. 1 kg, valor declarado mín. $10.000).
 */
export function estimatePackageFromItems(items: ShippingQuoteItemInput[]): EstimatedPackage {
  let totalUnits = 0;
  let estWeight = 0;
  let maxLen = 20;
  let maxWid = 15;
  let totalValue = 0;

  for (const it of items) {
    const qty = Math.max(1, Number(it.qty) || 1);
    const unitPrice = Math.max(0, Number(it.unitPrice) || 0);
    const cat = (it.category || "").toLowerCase();
    totalUnits += qty;
    totalValue += qty * unitPrice;

    // Parse optional dimensions like "40 x 30 cm" or "18 cm"
    const dims = (it.dimensions || "").match(/\d+/g)?.map(Number).filter((n) => n >= 5 && n <= 120) ?? [];
    if (dims.length >= 2) {
      maxLen = Math.max(maxLen, Math.min(80, Math.max(dims[0], dims[1]) + 4));
      maxWid = Math.max(maxWid, Math.min(60, Math.min(dims[0], dims[1]) + 4));
    } else if (dims.length === 1) {
      maxLen = Math.max(maxLen, Math.min(60, dims[0] + 4));
    }

    if (cat.includes("letrer") || cat.includes("portarretrato")) {
      estWeight += qty * 0.55;
      maxLen = Math.max(maxLen, 38);
      maxWid = Math.max(maxWid, 28);
    } else if (cat.includes("cartulina")) {
      estWeight += qty * 0.25;
      maxLen = Math.max(maxLen, 32);
      maxWid = Math.max(maxWid, 24);
    } else if (cat.includes("llaver")) {
      estWeight += qty * 0.04;
    } else if (cat.includes("rosa") || cat.includes("madre")) {
      estWeight += qty * 0.09;
      maxLen = Math.max(maxLen, 22);
      maxWid = Math.max(maxWid, 16);
    } else {
      estWeight += qty * 0.18;
    }
  }

  // Caja protectora + burbuja + cartón
  const boxTareKg = 0.2;
  const weightKg = Math.max(1, Math.min(30, Math.ceil(estWeight + boxTareKg)));

  // Altura crece suavemente según cantidad de piezas
  let heightCm = 10;
  if (totalUnits > 60) heightCm = 28;
  else if (totalUnits > 25) heightCm = 22;
  else if (totalUnits > 10) heightCm = 16;
  else if (totalUnits > 4) heightCm = 12;

  return {
    weightKg,
    lengthCm: Math.round(maxLen),
    widthCm: Math.round(maxWid),
    heightCm,
    declaredValue: Math.max(10000, Math.round(totalValue || 30000)),
  };
}

export interface CarrierQuote {
  carrierCode: string;
  carrierName: string;
  service: string;
  serviceLabel: string;
  totalPrice: number;
  basePrice: number;
  insurance: number;
  currency: string;
  deliveryEstimate: string;
  deliveryDays: number | null;
  recommended?: boolean;
}

export interface ShippingQuoteRequest {
  originCity?: string;
  originDepartment?: string;
  destinationCity: string;
  destinationDepartment: string;
  weightKg: number;
  lengthCm: number;
  widthCm: number;
  heightCm: number;
  declaredValue: number;
}

export interface ShippingQuoteResponse {
  ok: boolean;
  configured?: boolean;
  error?: string;
  message?: string;
  cached?: boolean;
  origin?: { city: string; state: string; dane: string };
  destination?: { city: string; state: string; dane: string };
  quotes: CarrierQuote[];
}

export async function fetchLiveShippingQuotes(
  payload: ShippingQuoteRequest,
  signal?: AbortSignal,
): Promise<ShippingQuoteResponse> {
  try {
    const res = await fetch("/api/shipping/quote", {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify(payload),
      signal,
    });
    const data = (await res.json()) as ShippingQuoteResponse;
    if (!res.ok) {
      return {
        ok: false,
        error: data?.error || `http_${res.status}`,
        message: data?.message || "No se pudo cotizar el envío en este momento.",
        quotes: [],
      };
    }
    return {
      ...data,
      quotes: Array.isArray(data?.quotes) ? data.quotes : [],
    };
  } catch (err) {
    if (err instanceof DOMException && err.name === "AbortError") {
      return { ok: false, error: "aborted", quotes: [] };
    }
    return {
      ok: false,
      error: "network_error",
      message: "Sin conexión con el cotizador de envíos.",
      quotes: [],
    };
  }
}
