export interface QuoteMaterial {
  id: string;
  code: string;
  name: string;
  category: string;
  sheetWidthCm: number;
  sheetHeightCm: number;
  wastePct: number; // % desperdicio (por defecto 20%, es decir 80% utilizable)
  sheetCost: number; // Costo de la lámina (COP)
  cutCost: number; // Corte para dimensionar a la cama de la máquina (COP)
  transportCost: number; // Gasolina / transporte por lámina (COP)
  storageCost: number; // Valor de almacenamiento / manejo (COP)
}

export interface QuoteCalculatorConfig {
  machineRatePerMin: number; // Valor por minuto de corte/grabado láser (COP)
  roundTimeUp: boolean; // Redondear minutos hacia arriba (estándar láser)
  priceRoundingStep: 0 | 500 | 1000; // Redondeo final para precio limpio al cliente
  profitSharePct: number; // % de ganancia neta estimada (~50% según fórmula del taller)
  materials: QuoteMaterial[];
}

export interface MaterialMetrics {
  rawAreaCm2: number;
  usableAreaCm2: number;
  totalSheetCost: number;
  costPerCm2: number;
}

export interface PieceQuoteInput {
  pieceName: string;
  materialId: string;
  widthCm: number;
  heightCm: number;
  laserMinutes: number;
  designCost: number;
  extrasPerUnit: number;
  qty: number;
}

export interface PieceQuoteResult {
  material: QuoteMaterial;
  metrics: MaterialMetrics;
  pieceAreaCm2: number;
  billedMinutes: number;
  materialCostUnit: number;
  machineCostUnit: number;
  extrasPerUnit: number;
  designCost: number;
  qty: number;
  rawUnitPrice: number;
  rawTotal: number;
  suggestedTotal: number;
  suggestedUnitPrice: number;
  estimatedProfit: number;
  estimatedBaseCost: number;
}

export interface PrefillQuoteLine {
  name: string;
  category: string;
  qty: number;
  unitPrice: number;
  customNote: string;
}

export interface PrefillProductFromQuote {
  name: string;
  category: string;
  price: number;
  dimensions: string;
  material: string;
  description: string;
  specifications: string[];
}

export const QUOTE_CALC_STORAGE_KEY = "pixel_cnc_quote_calc_v1";

/**
 * Constantes iniciales calibradas para Colombia (COP), siguiendo exactamente
 * los 4 materiales principales del método (MDF, ATR, ACO, AES) + MDF 5.5mm y Cartulina.
 * Todos los valores de lámina, corte, transporte y almacenamiento son editables por el dueño.
 */
export const DEFAULT_QUOTE_CONFIG: QuoteCalculatorConfig = {
  machineRatePerMin: 1500,
  roundTimeUp: true,
  priceRoundingStep: 500,
  profitSharePct: 50,
  materials: [
    {
      id: "mdf-3mm",
      code: "MDF 3mm",
      name: "MDF 3 mm",
      category: "Letreros",
      sheetWidthCm: 244,
      sheetHeightCm: 122,
      wastePct: 20,
      sheetCost: 38000,
      cutCost: 6000,
      transportCost: 15000,
      storageCost: 20000,
    },
    {
      id: "mdf-55mm",
      code: "MDF 5.5mm",
      name: "MDF 5.5 mm",
      category: "Letreros",
      sheetWidthCm: 244,
      sheetHeightCm: 122,
      wastePct: 20,
      sheetCost: 62000,
      cutCost: 8000,
      transportCost: 15000,
      storageCost: 20000,
    },
    {
      id: "atr-3mm",
      code: "ATR 3mm",
      name: "Acrílico Transparente 3 mm",
      category: "Letreros",
      sheetWidthCm: 244,
      sheetHeightCm: 122,
      wastePct: 20,
      sheetCost: 240000,
      cutCost: 15000,
      transportCost: 15000,
      storageCost: 25000,
    },
    {
      id: "aco-3mm",
      code: "ACO 3mm",
      name: "Acrílico Color 3 mm",
      category: "Letreros",
      sheetWidthCm: 244,
      sheetHeightCm: 122,
      wastePct: 20,
      sheetCost: 295000,
      cutCost: 15000,
      transportCost: 15000,
      storageCost: 25000,
    },
    {
      id: "aes-3mm",
      code: "AES 3mm",
      name: "Acrílico Espejo 3 mm",
      category: "Letreros",
      sheetWidthCm: 244,
      sheetHeightCm: 122,
      wastePct: 20,
      sheetCost: 360000,
      cutCost: 15000,
      transportCost: 15000,
      storageCost: 25000,
    },
    {
      id: "cartulina",
      code: "CART",
      name: "Cartulina / Papel especial",
      category: "Cartulina",
      sheetWidthCm: 100,
      sheetHeightCm: 70,
      wastePct: 15,
      sheetCost: 4500,
      cutCost: 0,
      transportCost: 3000,
      storageCost: 2000,
    },
  ],
};

export function computeMaterialMetrics(mat: QuoteMaterial): MaterialMetrics {
  const w = Math.max(1, Number(mat.sheetWidthCm) || 0);
  const h = Math.max(1, Number(mat.sheetHeightCm) || 0);
  const waste = Math.min(90, Math.max(0, Number(mat.wastePct) || 0));
  const rawAreaCm2 = w * h;
  const usableAreaCm2 = rawAreaCm2 * (1 - waste / 100);
  const totalSheetCost =
    Math.max(0, Number(mat.sheetCost) || 0) +
    Math.max(0, Number(mat.cutCost) || 0) +
    Math.max(0, Number(mat.transportCost) || 0) +
    Math.max(0, Number(mat.storageCost) || 0);
  const costPerCm2 = usableAreaCm2 > 0 ? totalSheetCost / usableAreaCm2 : 0;

  return {
    rawAreaCm2,
    usableAreaCm2,
    totalSheetCost,
    costPerCm2,
  };
}

export function formatConstantCop(costPerCm2: number): string {
  return `$${costPerCm2.toLocaleString("es-CO", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}/cm²`;
}

export function calculatePieceQuote(
  config: QuoteCalculatorConfig,
  input: PieceQuoteInput,
): PieceQuoteResult {
  const material =
    config.materials.find((m) => m.id === input.materialId) ??
    config.materials[0] ??
    DEFAULT_QUOTE_CONFIG.materials[0];
  const metrics = computeMaterialMetrics(material);

  const widthCm = Math.max(0, Number(input.widthCm) || 0);
  const heightCm = Math.max(0, Number(input.heightCm) || 0);
  const qty = Math.max(1, Math.round(Number(input.qty) || 1));
  const rawMinutes = Math.max(0, Number(input.laserMinutes) || 0);
  const billedMinutes = config.roundTimeUp ? Math.ceil(rawMinutes) : rawMinutes;

  const pieceAreaCm2 = widthCm * heightCm;
  const materialCostUnit = pieceAreaCm2 * metrics.costPerCm2;
  const machineCostUnit = billedMinutes * Math.max(0, Number(config.machineRatePerMin) || 0);
  const extrasPerUnit = Math.max(0, Number(input.extrasPerUnit) || 0);
  const designCost = Math.max(0, Number(input.designCost) || 0);

  const unitProd = materialCostUnit + machineCostUnit + extrasPerUnit;
  const rawTotal = unitProd * qty + designCost;
  const rawUnitPrice = rawTotal / qty;

  const step = config.priceRoundingStep;
  const suggestedTotal =
    step > 0 && rawTotal > 0 ? Math.ceil(rawTotal / step) * step : Math.round(rawTotal);
  const suggestedUnitPrice = Math.round(suggestedTotal / qty);

  const profitPct = Math.min(95, Math.max(5, Number(config.profitSharePct) || 50));
  const estimatedProfit = Math.round(suggestedTotal * (profitPct / 100));
  const estimatedBaseCost = Math.max(0, suggestedTotal - estimatedProfit);

  return {
    material,
    metrics,
    pieceAreaCm2,
    billedMinutes,
    materialCostUnit,
    machineCostUnit,
    extrasPerUnit,
    designCost,
    qty,
    rawUnitPrice,
    rawTotal,
    suggestedTotal,
    suggestedUnitPrice,
    estimatedProfit,
    estimatedBaseCost,
  };
}

export function loadLocalQuoteConfig(): QuoteCalculatorConfig {
  if (typeof window === "undefined") return DEFAULT_QUOTE_CONFIG;
  try {
    const raw = window.localStorage.getItem(QUOTE_CALC_STORAGE_KEY);
    if (!raw) return DEFAULT_QUOTE_CONFIG;
    const parsed = JSON.parse(raw) as Partial<QuoteCalculatorConfig>;
    if (!parsed || !Array.isArray(parsed.materials) || parsed.materials.length === 0) {
      return DEFAULT_QUOTE_CONFIG;
    }
    return {
      machineRatePerMin: Number(parsed.machineRatePerMin) || DEFAULT_QUOTE_CONFIG.machineRatePerMin,
      roundTimeUp: parsed.roundTimeUp !== false,
      priceRoundingStep:
        parsed.priceRoundingStep === 0 ||
        parsed.priceRoundingStep === 500 ||
        parsed.priceRoundingStep === 1000
          ? parsed.priceRoundingStep
          : 500,
      profitSharePct: Number(parsed.profitSharePct) || 50,
      materials: parsed.materials,
    };
  } catch {
    return DEFAULT_QUOTE_CONFIG;
  }
}

export function saveLocalQuoteConfig(config: QuoteCalculatorConfig): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(QUOTE_CALC_STORAGE_KEY, JSON.stringify(config));
  } catch {
    // Ignore storage errors
  }
}
