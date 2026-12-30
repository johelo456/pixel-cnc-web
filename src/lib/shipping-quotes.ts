import { COLOMBIA_DIVIPOLA, type ColombiaDepartmentData } from "@/lib/colombia-dane";

export interface ColombiaDepartment {
  code: string; // Envia 2-digit state code
  name: string;
  capital: string;
  cities: string[];
  municipalities: ReadonlyArray<readonly [string, string]>;
}

export const COLOMBIA_DEPARTMENTS: ColombiaDepartment[] = COLOMBIA_DIVIPOLA.map((d: ColombiaDepartmentData) => ({
  code: d.code,
  name: d.name,
  capital: d.capital,
  cities: d.municipalities.map((m) => m[0]),
  municipalities: d.municipalities,
}));

function cleanKey(raw: string): string {
  return (raw || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[.,]/g, " ")
    .replace(/\s+/g, " ")
    .toLowerCase()
    .trim();
}

export function normalizeDepartmentName(raw: string): string {
  const clean = cleanKey(raw);
  if (!clean) return "Santander";
  if (clean.includes("bogot") || clean === "dc" || clean === "d c") return "Bogotá D.C.";
  const match = COLOMBIA_DEPARTMENTS.find((d) => {
    const dn = cleanKey(d.name);
    return dn === clean || d.code.toLowerCase() === clean || dn.startsWith(clean);
  });
  return match ? match.name : "Santander";
}

export function getDepartmentMeta(departmentName: string): ColombiaDepartment {
  const normalized = normalizeDepartmentName(departmentName);
  return COLOMBIA_DEPARTMENTS.find((d) => d.name === normalized) ?? COLOMBIA_DEPARTMENTS[0];
}

export function getCitiesForDepartment(departmentName: string): string[] {
  return getDepartmentMeta(departmentName).cities;
}

export function getCapitalForDepartment(departmentName: string): string {
  const meta = getDepartmentMeta(departmentName);
  return meta.capital || meta.cities[0] || "";
}

/**
 * Encuentra el municipio exacto dentro del departamento (insensible a tildes/mayúsculas)
 * y retorna su nombre oficial, código DANE de 8 dígitos y código de departamento de Envia.com.
 */
export function resolveMunicipalityInDepartment(
  departmentName: string,
  cityName: string,
): { name: string; dane8: string; stateCode: string; departmentName: string } | null {
  const dept = getDepartmentMeta(departmentName);
  const target = cleanKey(cityName);
  if (!target) return null;

  const exact = dept.municipalities.find(([name]) => cleanKey(name) === target);
  if (exact) {
    return {
      name: exact[0],
      dane8: `${exact[1]}000`,
      stateCode: dept.code,
      departmentName: dept.name,
    };
  }

  // Alias comunes (ej: "Bogotá D.C." -> "Bogotá", "Cartagena de Indias" -> "Cartagena")
  const partial = dept.municipalities.find(([name]) => {
    const k = cleanKey(name);
    return target.startsWith(k) || k.startsWith(target);
  });
  if (partial) {
    return {
      name: partial[0],
      dane8: `${partial[1]}000`,
      stateCode: dept.code,
      departmentName: dept.name,
    };
  }

  return null;
}

/**
 * Normaliza el nombre de ciudad contra el catálogo del departamento para que el <select>
 * siempre seleccione la opción correcta aunque un registro antiguo tenga texto sin tildes.
 */
export function normalizeCityForDepartment(departmentName: string, cityName: string): string {
  const match = resolveMunicipalityInDepartment(departmentName, cityName);
  return match ? match.name : getCapitalForDepartment(departmentName);
}

export const NATIONAL_CARRIER_OPTIONS = [
  "Inter Rapidísimo",
  "Servientrega",
  "Coordinadora",
  "TCC",
  "Envía",
] as const;

export interface ProductShippingRule {
  useCustomOrigin?: boolean;
  originDepartment?: string;
  originCity?: string;
  originDane?: string;
  allowedCarriers?: string[]; // vacío o undefined = todas las transportadoras
  weightKg?: number;
  supplierLabel?: string;
}

export type ProductShippingRulesMap = Record<string, ProductShippingRule>;

const LOCAL_SHIPPING_RULES_KEY = "pixel_cnc_product_shipping_rules_v1";

export function loadLocalProductShippingRules(): ProductShippingRulesMap {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(LOCAL_SHIPPING_RULES_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? (parsed as ProductShippingRulesMap) : {};
  } catch {
    return {};
  }
}

export function saveLocalProductShippingRules(rules: ProductShippingRulesMap): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(LOCAL_SHIPPING_RULES_KEY, JSON.stringify(rules));
  } catch {
    // ignore storage errors
  }
}

export interface ShippingQuoteItemInput {
  productId?: string;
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

  const boxTareKg = 0.2;
  const weightKg = Math.max(1, Math.min(30, Math.ceil(estWeight + boxTareKg)));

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
  originDane?: string;
  destinationCity: string;
  destinationDepartment: string;
  destinationDane?: string;
  weightKg?: number;
  lengthCm?: number;
  widthCm?: number;
  heightCm?: number;
  declaredValue?: number;
  items?: ShippingQuoteItemInput[];
  allowedCarriers?: string[];
}

export interface ShippingQuoteResponse {
  ok: boolean;
  configured?: boolean;
  error?: string;
  message?: string;
  cached?: boolean;
  allowLocalMetroDelivery?: boolean;
  shipmentGroups?: number;
  destination?: { city: string; state: string; dane: string };
  quotes: CarrierQuote[];
}

export async function fetchLiveShippingQuotes(
  payload: ShippingQuoteRequest,
  signal?: AbortSignal,
): Promise<ShippingQuoteResponse> {
  try {
    const originResolved =
      payload.originCity || payload.originDepartment
        ? resolveMunicipalityInDepartment(
            payload.originDepartment || "Santander",
            payload.originCity || "Girón",
          )
        : null;
    const destResolved = resolveMunicipalityInDepartment(
      payload.destinationDepartment,
      payload.destinationCity,
    );

    const enrichedPayload: ShippingQuoteRequest = {
      ...payload,
      originCity: originResolved?.name || payload.originCity,
      originDepartment: originResolved?.departmentName || payload.originDepartment,
      originDane: payload.originDane || originResolved?.dane8,
      destinationCity: destResolved?.name || payload.destinationCity,
      destinationDepartment: destResolved?.departmentName || payload.destinationDepartment,
      destinationDane: payload.destinationDane || destResolved?.dane8,
    };

    const res = await fetch("/api/shipping/quote", {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify(enrichedPayload),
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
