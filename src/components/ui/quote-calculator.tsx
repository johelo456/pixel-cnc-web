"use client";

import { useMemo, useState } from "react";
import { motion } from "motion/react";
import {
  Calculator,
  Camera,
  Check,
  Clock,
  Copy,
  Layers,
  Plus,
  RotateCcw,
  Ruler,
  SlidersHorizontal,
  Sparkles,
  Trash2,
} from "lucide-react";
import { cop, num } from "@/lib/pixel-cnc-data";
import {
  DEFAULT_QUOTE_CONFIG,
  calculatePieceQuote,
  computeMaterialMetrics,
  formatConstantCop,
  type PrefillProductFromQuote,
  type PrefillQuoteLine,
  type QuoteCalculatorConfig,
  type QuoteMaterial,
} from "@/lib/quote-calculator";
import { FeatureHintTooltip } from "@/components/ui/update-tour-tooltip";

const EXPO: [number, number, number, number] = [0.16, 1, 0.3, 1];

interface QuoteCalculatorViewProps {
  config: QuoteCalculatorConfig;
  storeName: string;
  onChangeConfig: (next: QuoteCalculatorConfig) => void;
  onCreateOrderFromQuote: (quote: PrefillQuoteLine) => void;
  onCreateProductFromQuote: (productDraft: PrefillProductFromQuote) => void;
  toast: (text: string) => void;
}

export function QuoteCalculatorView({
  config,
  storeName,
  onChangeConfig,
  onCreateOrderFromQuote,
  onCreateProductFromQuote,
  toast,
}: QuoteCalculatorViewProps) {
  const [tab, setTab] = useState<"quote" | "constants">("quote");

  // Active piece inputs
  const [pieceName, setPieceName] = useState("");
  const [materialId, setMaterialId] = useState(
    config.materials[0]?.id ?? DEFAULT_QUOTE_CONFIG.materials[0].id,
  );
  const [widthCm, setWidthCm] = useState<number>(42);
  const [heightCm, setHeightCm] = useState<number>(50);
  const [laserMinutes, setLaserMinutes] = useState<number>(3);
  const [designCost, setDesignCost] = useState<number>(0);
  const [extrasPerUnit, setExtrasPerUnit] = useState<number>(0);
  const [qty, setQty] = useState<number>(1);
  const [copied, setCopied] = useState(false);

  // Expanded material in Constants tab
  const [expandedMatId, setExpandedMatId] = useState<string>(
    config.materials[0]?.id ?? "",
  );

  const safeMaterialId = config.materials.some((m) => m.id === materialId)
    ? materialId
    : config.materials[0]?.id ?? DEFAULT_QUOTE_CONFIG.materials[0].id;

  const quote = useMemo(
    () =>
      calculatePieceQuote(config, {
        pieceName,
        materialId: safeMaterialId,
        widthCm,
        heightCm,
        laserMinutes,
        designCost,
        extrasPerUnit,
        qty,
      }),
    [config, pieceName, safeMaterialId, widthCm, heightCm, laserMinutes, designCost, extrasPerUnit, qty],
  );

  const updateMaterial = (id: string, patch: Partial<QuoteMaterial>) => {
    onChangeConfig({
      ...config,
      materials: config.materials.map((m) => (m.id === id ? { ...m, ...patch } : m)),
    });
  };

  const addMaterial = () => {
    const newId = `mat-${Date.now().toString(36)}`;
    const newMat: QuoteMaterial = {
      id: newId,
      code: "MAT",
      name: "Nuevo material (ej: Triplex 4 mm)",
      category: "Letreros",
      sheetWidthCm: 244,
      sheetHeightCm: 122,
      wastePct: 20,
      sheetCost: 60000,
      cutCost: 8000,
      transportCost: 15000,
      storageCost: 20000,
    };
    onChangeConfig({
      ...config,
      materials: [...config.materials, newMat],
    });
    setExpandedMatId(newId);
    toast("Material nuevo agregado a las constantes");
  };

  const removeMaterial = (id: string) => {
    if (config.materials.length <= 1) return;
    const nextMats = config.materials.filter((m) => m.id !== id);
    onChangeConfig({ ...config, materials: nextMats });
    if (expandedMatId === id) setExpandedMatId(nextMats[0]?.id ?? "");
    toast("Material eliminado");
  };

  const handleCopyWhatsApp = async () => {
    const label = pieceName.trim() || `Pieza personalizada en ${quote.material.name}`;
    const lines = [
      `Hola! Te comparto la cotización de *${storeName}*:`,
      "",
      `• *Trabajo:* ${label}`,
      `• *Material:* ${quote.material.name}`,
      `• *Medidas:* ${widthCm} × ${heightCm} cm`,
      `• *Cantidad:* ${quote.qty} unidad(es)`,
      quote.qty > 1
        ? `• *Valor unitario:* ${cop(quote.suggestedUnitPrice)} COP`
        : null,
      `• *Total estimado:* *${cop(quote.suggestedTotal)} COP*`,
      "",
      "¿Te gustaría confirmarlo para pasarlo a corte láser?",
    ].filter(Boolean);

    try {
      await navigator.clipboard.writeText(lines.join("\n"));
      setCopied(true);
      toast("Cotización copiada lista para WhatsApp");
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      toast("No se pudo copiar automáticamente");
    }
  };

  const handleSendToNewOrder = () => {
    const cleanTitle = pieceName.trim()
      ? `${pieceName.trim()} (${quote.material.code})`
      : `Corte láser ${quote.material.name} (${widthCm}×${heightCm} cm)`;
    const noteParts = [
      `Medidas: ${widthCm}×${heightCm} cm (${num(quote.pieceAreaCm2)} cm²)`,
      `Material: ${quote.material.name}`,
      `Tiempo láser: ${quote.billedMinutes} min`,
      quote.designCost > 0 ? `Incluye diseño (${cop(quote.designCost)})` : null,
      quote.extrasPerUnit > 0 ? `Extras: ${cop(quote.extrasPerUnit)}/u` : null,
    ].filter(Boolean);

    onCreateOrderFromQuote({
      name: cleanTitle,
      category: quote.material.category || "Letreros",
      qty: quote.qty,
      unitPrice: quote.suggestedUnitPrice,
      customNote: noteParts.join(" · "),
    });
  };

  const handleSendToCatalogProduct = () => {
    const cleanName = pieceName.trim()
      ? pieceName.trim()
      : `Diseño en ${quote.material.name} (${widthCm}×${heightCm} cm)`;
    const dims = widthCm > 0 && heightCm > 0 ? `${widthCm} × ${heightCm} cm` : "";

    onCreateProductFromQuote({
      name: cleanName,
      category: quote.material.category || "Letreros",
      price: quote.suggestedUnitPrice,
      dimensions: dims,
      material: `${quote.material.name} corte láser`,
      description: `Pieza personalizada en ${quote.material.name}${dims ? ` de ${dims}` : ""}, fabricada con corte y grabado láser de precisión en ${storeName}.`,
      specifications: [
        `Material: ${quote.material.name}`,
        dims ? `Medidas: ${dims}` : "Medidas personalizables",
        "Corte y grabado láser de alta precisión",
        "Personalizable con nombre, logo o frase",
      ],
    });
  };

  const totalMaterialCost = quote.materialCostUnit * quote.qty;
  const totalMachineCost = quote.machineCostUnit * quote.qty;
  const totalExtrasCost = quote.extrasPerUnit * quote.qty;
  const roundingDiff = Math.max(0, quote.suggestedTotal - Math.round(quote.rawTotal));

  return (
    <div className="flex flex-col gap-4 pb-6">
      {/* Header switches */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="cb-well inline-grid grid-cols-2 rounded-full p-[3px]" role="tablist" aria-label="Modo del cotizador">
          <button
            type="button"
            role="tab"
            aria-selected={tab === "quote"}
            onClick={() => setTab("quote")}
            className={`inline-flex h-8 items-center justify-center gap-1.5 rounded-full px-4 text-[12.5px] font-semibold transition-colors ${
              tab === "quote"
                ? "bg-[var(--cb-glass-3)] shadow-[0_2px_8px_rgba(20,40,56,.1)] [.cb[data-theme=dark]_&]:bg-white/15"
                : "cb-muted hover:text-[var(--cb-text)]"
            }`}
          >
            <Calculator size={14} /> Cotizar pieza
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === "constants"}
            onClick={() => setTab("constants")}
            className={`inline-flex h-8 items-center justify-center gap-1.5 rounded-full px-4 text-[12.5px] font-semibold transition-colors ${
              tab === "constants"
                ? "bg-[var(--cb-glass-3)] shadow-[0_2px_8px_rgba(20,40,56,.1)] [.cb[data-theme=dark]_&]:bg-white/15"
                : "cb-muted hover:text-[var(--cb-text)]"
            }`}
          >
            <SlidersHorizontal size={14} /> Constantes del taller ({config.materials.length})
          </button>
        </div>

        <p className="cb-faint flex items-center gap-1.5 text-[12.5px]">
          <Sparkles size={14} />
          Solo uso interno · Minuto láser:{" "}
          <b className="text-[var(--cb-text)]">{cop(config.machineRatePerMin)}/min</b>
        </p>
      </div>

      {tab === "quote" ? (
        <div className="grid gap-4 xl:grid-cols-[minmax(0,1.25fr)_minmax(340px,0.9fr)]">
          {/* LEFT: Inputs */}
          <motion.section
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, ease: EXPO }}
            className="cb-pane grid content-start gap-5 p-5"
          >
            {/* 1. Material */}
            <div className="grid gap-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="flex items-center gap-2 text-[15px] font-bold">
                  <Layers size={16} className="cb-muted" />
                  1. Material de la pieza
                </h2>
                <button
                  type="button"
                  onClick={() => setTab("constants")}
                  className="text-xs font-semibold text-[var(--cb-primary-ink)] underline underline-offset-2"
                >
                  Ajustar costos de láminas
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {config.materials.map((m) => {
                  const active = m.id === safeMaterialId;
                  const met = computeMaterialMetrics(m);
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setMaterialId(m.id)}
                      className={`grid gap-0.5 rounded-2xl p-3 text-left transition-all ${
                        active
                          ? "bg-[var(--cb-pill)] text-[var(--cb-on-pill)] shadow-sm"
                          : "cb-well hover:bg-[var(--cb-glass-2)]"
                      }`}
                    >
                      <span className="flex items-center justify-between gap-1">
                        <b className="truncate text-[13px] font-bold">{m.code}</b>
                        <span
                          className={`rounded-full px-1.5 py-px text-[10px] font-bold ${
                            active ? "bg-white/20" : "bg-[var(--cb-surface)] cb-muted"
                          }`}
                        >
                          {formatConstantCop(met.costPerCm2)}
                        </span>
                      </span>
                      <span
                        className={`truncate text-[11.5px] ${
                          active ? "opacity-80" : "cb-faint"
                        }`}
                      >
                        {m.name}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 2. Medidas y cantidad */}
            <div className="grid gap-3 border-t border-[var(--cb-line)] pt-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="flex items-center gap-2 text-[15px] font-bold">
                  <Ruler size={16} className="cb-muted" />
                  2. Medidas y cantidad
                </h2>
                <span className="cb-well rounded-full px-2.5 py-0.5 text-xs font-semibold">
                  Área: {num(quote.pieceAreaCm2)} cm²
                </span>
              </div>

              <div className="grid grid-cols-3 gap-2.5">
                <label className="grid gap-1">
                  <span className="cb-muted text-xs font-semibold">Ancho (cm)</span>
                  <input
                    type="number"
                    inputMode="decimal"
                    min={0}
                    step={0.5}
                    placeholder="0"
                    className="cb-input font-semibold"
                    value={widthCm === 0 ? "" : widthCm}
                    onChange={(e) => setWidthCm(Math.max(0, Number(e.target.value) || 0))}
                  />
                </label>
                <label className="grid gap-1">
                  <span className="cb-muted text-xs font-semibold">Alto (cm)</span>
                  <input
                    type="number"
                    inputMode="decimal"
                    min={0}
                    step={0.5}
                    placeholder="0"
                    className="cb-input font-semibold"
                    value={heightCm === 0 ? "" : heightCm}
                    onChange={(e) => setHeightCm(Math.max(0, Number(e.target.value) || 0))}
                  />
                </label>
                <label className="grid gap-1">
                  <span className="cb-muted text-xs font-semibold">Cantidad</span>
                  <input
                    type="number"
                    inputMode="numeric"
                    min={1}
                    className="cb-input font-semibold"
                    value={qty}
                    onChange={(e) => setQty(Math.max(1, Math.round(Number(e.target.value) || 1)))}
                  />
                </label>
              </div>
            </div>

            {/* 3. Tiempo de máquina láser + diseño + extras */}
            <div className="grid gap-3 border-t border-[var(--cb-line)] pt-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="flex items-center gap-2 text-[15px] font-bold">
                  <Clock size={16} className="cb-muted" />
                  3. Tiempo láser (preview) y diseño
                </h2>
                <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-semibold cb-muted">
                  <input
                    type="checkbox"
                    checked={config.roundTimeUp}
                    onChange={(e) =>
                      onChangeConfig({ ...config, roundTimeUp: e.target.checked })
                    }
                    className="h-3.5 w-3.5 accent-[var(--cb-primary)]"
                  />
                  Redondear minutos arriba
                </label>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <label className="grid gap-1">
                  <span className="cb-muted text-xs font-semibold">
                    Tiempo estimado de corte/grabado (min)
                  </span>
                  <div className="flex items-center gap-2">
                    <input
                      type="number"
                      inputMode="decimal"
                      min={0}
                      step={0.5}
                      placeholder="0"
                      className="cb-input font-semibold"
                      value={laserMinutes === 0 ? "" : laserMinutes}
                      onChange={(e) => setLaserMinutes(Math.max(0, Number(e.target.value) || 0))}
                    />
                    <button
                      type="button"
                      title="Sumar 1 minuto de margen"
                      onClick={() => setLaserMinutes((m) => Math.max(0, Math.floor(m) + 1))}
                      className="cb-btn cb-btn-sm flex-none"
                    >
                      +1 min
                    </button>
                  </div>
                  <small className="cb-faint text-[11.5px]">
                    Se cobran <b>{quote.billedMinutes} min</b> × {cop(config.machineRatePerMin)}/min ={" "}
                    <b>{cop(quote.machineCostUnit)}</b> por pieza
                  </small>
                </label>

                <label className="grid gap-1">
                  <span className="cb-muted text-xs font-semibold">
                    Costo de diseño (una sola vez, COP)
                  </span>
                  <input
                    type="number"
                    inputMode="numeric"
                    min={0}
                    step={1000}
                    placeholder="0 (si el programa lo hace solo)"
                    className="cb-input font-semibold"
                    value={designCost === 0 ? "" : designCost}
                    onChange={(e) => setDesignCost(Math.max(0, Number(e.target.value) || 0))}
                  />
                  <div className="flex flex-wrap gap-1 pt-0.5">
                    {[0, 5000, 10000, 20000].map((val) => (
                      <button
                        key={val}
                        type="button"
                        onClick={() => setDesignCost(val)}
                        className={`rounded-full px-2 py-0.5 text-[11px] font-semibold transition-colors ${
                          designCost === val
                            ? "bg-[var(--cb-pill)] text-[var(--cb-on-pill)]"
                            : "cb-well cb-muted hover:text-[var(--cb-text)]"
                        }`}
                      >
                        {val === 0 ? "$0" : cop(val)}
                      </button>
                    ))}
                  </div>
                </label>

                <label className="grid gap-1">
                  <span className="cb-muted text-xs font-semibold">
                    Extras / acabados por pieza (COP)
                  </span>
                  <input
                    type="number"
                    inputMode="numeric"
                    min={0}
                    step={500}
                    placeholder="Pintura, cinta, argolla, empaque..."
                    className="cb-input"
                    value={extrasPerUnit === 0 ? "" : extrasPerUnit}
                    onChange={(e) => setExtrasPerUnit(Math.max(0, Number(e.target.value) || 0))}
                  />
                </label>

                <label className="grid gap-1">
                  <span className="cb-muted text-xs font-semibold">
                    Nombre de la pieza (opcional)
                  </span>
                  <input
                    className="cb-input"
                    placeholder="Ej: Número 5 cumpleaños, Letrero local..."
                    value={pieceName}
                    onChange={(e) => setPieceName(e.target.value)}
                  />
                </label>
              </div>
            </div>
          </motion.section>

          {/* RIGHT: Live Quote Result Card */}
          <motion.aside
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, ease: EXPO, delay: 0.05 }}
            className="cb-ocean flex flex-col justify-between gap-5 p-5"
          >
            <div className="grid gap-4">
              <div>
                <p className="cb-faint text-xs font-semibold uppercase tracking-wider">
                  Precio sugerido al cliente
                </p>
                <p className="mt-1 text-[38px] font-bold leading-none tracking-[-0.03em]">
                  {cop(quote.suggestedTotal)}
                  <span className="ml-1.5 text-base font-semibold opacity-75">COP</span>
                </p>
                {quote.qty > 1 && (
                  <p className="cb-muted mt-1.5 text-sm font-semibold">
                    {cop(quote.suggestedUnitPrice)} por unidad · {quote.qty} piezas
                  </p>
                )}
              </div>

              {/* Formula breakdown */}
              <div className="rounded-2xl bg-white/[0.08] p-4 text-[13px]">
                <p className="mb-2.5 text-[11px] font-bold uppercase tracking-wider opacity-70">
                  Desglose de la fórmula
                </p>
                <dl className="m-0 grid gap-2">
                  <div className="flex items-start justify-between gap-3">
                    <dt className="opacity-80">
                      Material ({quote.material.code})
                      <small className="block text-[11px] opacity-70">
                        {num(quote.pieceAreaCm2)} cm² × {formatConstantCop(quote.metrics.costPerCm2)}
                        {quote.qty > 1 ? ` × ${quote.qty}` : ""}
                      </small>
                    </dt>
                    <dd className="m-0 whitespace-nowrap font-semibold">
                      {cop(Math.round(totalMaterialCost))}
                    </dd>
                  </div>

                  <div className="flex items-start justify-between gap-3">
                    <dt className="opacity-80">
                      Máquina láser
                      <small className="block text-[11px] opacity-70">
                        {quote.billedMinutes} min × {cop(config.machineRatePerMin)}/min
                        {quote.qty > 1 ? ` × ${quote.qty}` : ""}
                      </small>
                    </dt>
                    <dd className="m-0 whitespace-nowrap font-semibold">
                      {cop(Math.round(totalMachineCost))}
                    </dd>
                  </div>

                  <div className="flex items-center justify-between gap-3">
                    <dt className="opacity-80">Diseño</dt>
                    <dd className="m-0 whitespace-nowrap font-semibold">
                      {quote.designCost > 0 ? cop(quote.designCost) : "$0"}
                    </dd>
                  </div>

                  {totalExtrasCost > 0 && (
                    <div className="flex items-center justify-between gap-3">
                      <dt className="opacity-80">Extras / acabados</dt>
                      <dd className="m-0 whitespace-nowrap font-semibold">
                        {cop(Math.round(totalExtrasCost))}
                      </dd>
                    </div>
                  )}

                  {roundingDiff > 0 && (
                    <div className="flex items-center justify-between gap-3 text-xs opacity-75">
                      <dt>Redondeo comercial (múltiplo {cop(config.priceRoundingStep)})</dt>
                      <dd className="m-0 whitespace-nowrap">+{cop(roundingDiff)}</dd>
                    </div>
                  )}
                </dl>
              </div>

              {/* Profit estimate (like the video's "aproximadamente la mitad es para ti") */}
              <div className="grid grid-cols-2 gap-2.5">
                <div className="rounded-2xl bg-white/[0.1] p-3">
                  <span className="block text-[11px] font-semibold opacity-75">
                    Ganancia aprox. ({config.profitSharePct}%)
                  </span>
                  <b className="mt-0.5 block text-[18px] font-bold text-[#8fe3c4]">
                    {cop(quote.estimatedProfit)}
                  </b>
                </div>
                <div className="rounded-2xl bg-white/[0.06] p-3">
                  <span className="block text-[11px] font-semibold opacity-75">
                    Reposición / gastos ({100 - config.profitSharePct}%)
                  </span>
                  <b className="mt-0.5 block text-[18px] font-bold">
                    {cop(quote.estimatedBaseCost)}
                  </b>
                </div>
              </div>
            </div>

            {/* Instant Actions */}
            <div className="grid gap-2 pt-2">
              <button
                type="button"
                onClick={handleSendToNewOrder}
                disabled={quote.suggestedTotal <= 0}
                className="flex h-11 w-full items-center justify-center gap-2 rounded-full bg-white text-[13.5px] font-bold text-[#121212] shadow-sm transition hover:bg-white/90 disabled:opacity-50"
              >
                <Plus size={16} /> Crear pedido con esta cotización
              </button>
              <FeatureHintTooltip
                badge="Nuevo"
                title="Publica esta pieza en la tienda"
                description="Abre el formulario de nuevo producto ya precargado con precio, medidas y material para que solo subas la foto."
                side="top"
              >
                <button
                  type="button"
                  onClick={handleSendToCatalogProduct}
                  disabled={quote.suggestedTotal <= 0}
                  className="flex h-10 w-full items-center justify-center gap-2 rounded-full bg-white/20 text-[13px] font-bold text-white ring-1 ring-white/25 transition hover:bg-white/30 disabled:opacity-50"
                >
                  <Camera size={15} /> Guardar como producto (subir foto)
                </button>
              </FeatureHintTooltip>
              <button
                type="button"
                onClick={() => void handleCopyWhatsApp()}
                disabled={quote.suggestedTotal <= 0}
                className="flex h-10 w-full items-center justify-center gap-2 rounded-full bg-white/10 text-[13px] font-semibold text-white/90 transition hover:bg-white/20 disabled:opacity-50"
              >
                {copied ? <Check size={15} /> : <Copy size={15} />}
                {copied ? "¡Copiada para WhatsApp!" : "Copiar cotización para WhatsApp"}
              </button>
            </div>
          </motion.aside>
        </div>
      ) : (
        /* TAB 2: CONSTANTES DEL TALLER (Fórmula exacta de la lámina) */
        <div className="grid gap-4">
          {/* Global workshop parameters */}
          <section className="cb-pane grid gap-4 p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="text-[16px] font-bold">Parámetros generales del taller</h2>
                <p className="cb-faint text-[12.5px]">
                  Define tu tarifa por minuto láser y cómo quieres redondear el precio final para el cliente.
                </p>
              </div>
              <button
                type="button"
                className="cb-btn cb-btn-sm"
                onClick={() => {
                  onChangeConfig(DEFAULT_QUOTE_CONFIG);
                  toast("Constantes base restablecidas");
                }}
              >
                <RotateCcw size={13} /> Restablecer base
              </button>
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              <label className="grid gap-1">
                <span className="cb-muted text-xs font-semibold">Valor minuto láser (COP/min)</span>
                <input
                  type="number"
                  inputMode="numeric"
                  min={0}
                  step={100}
                  className="cb-input font-semibold"
                  value={config.machineRatePerMin === 0 ? "" : config.machineRatePerMin}
                  onChange={(e) =>
                    onChangeConfig({
                      ...config,
                      machineRatePerMin: Math.max(0, Number(e.target.value) || 0),
                    })
                  }
                />
              </label>

              <label className="grid gap-1">
                <span className="cb-muted text-xs font-semibold">Redondeo del precio final</span>
                <select
                  className="cb-input"
                  value={config.priceRoundingStep}
                  onChange={(e) =>
                    onChangeConfig({
                      ...config,
                      priceRoundingStep: Number(e.target.value) as 0 | 500 | 1000,
                    })
                  }
                >
                  <option value={0}>Exacto (sin redondeo)</option>
                  <option value={500}>Al múltiplo de $500 superior</option>
                  <option value={1000}>Al múltiplo de $1.000 superior</option>
                </select>
              </label>

              <label className="grid gap-1">
                <span className="cb-muted text-xs font-semibold">Ganancia estimada (%)</span>
                <input
                  type="number"
                  inputMode="numeric"
                  min={10}
                  max={90}
                  className="cb-input font-semibold"
                  value={config.profitSharePct}
                  onChange={(e) =>
                    onChangeConfig({
                      ...config,
                      profitSharePct: Math.min(90, Math.max(10, Number(e.target.value) || 50)),
                    })
                  }
                />
              </label>
            </div>
          </section>

          {/* Materials & automatic constant per cm² */}
          <section className="cb-pane grid gap-4 p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-[16px] font-bold">Constantes de materiales (COP / cm²)</h2>
                <p className="cb-faint text-[12.5px]">
                  Fórmula automática: <b>(Lámina + Corte + Transporte + Almacenamiento) ÷ Área útil</b> (descontando % de desperdicio).
                </p>
              </div>
              <button type="button" className="cb-btn cb-btn-sm cb-btn-ink" onClick={addMaterial}>
                <Plus size={14} /> Agregar material
              </button>
            </div>

            <div className="grid gap-3">
              {config.materials.map((m) => {
                const met = computeMaterialMetrics(m);
                const open = expandedMatId === m.id;
                return (
                  <div key={m.id} className="cb-well overflow-hidden rounded-2xl">
                    <div
                      onClick={() => setExpandedMatId(open ? "" : m.id)}
                      className="flex cursor-pointer flex-wrap items-center justify-between gap-3 px-4 py-3 hover:bg-[var(--cb-surface-2)]"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="rounded-lg bg-[var(--cb-pill)] px-2 py-0.5 text-[11px] font-bold text-[var(--cb-on-pill)]">
                            {m.code}
                          </span>
                          <b className="truncate text-[14px] font-bold">{m.name}</b>
                        </div>
                        <small className="cb-faint mt-0.5 block text-xs">
                          Lámina {m.sheetWidthCm}×{m.sheetHeightCm} cm ({100 - m.wastePct}% útil ={" "}
                          {num(Math.round(met.usableAreaCm2))} cm²) · Costo total{" "}
                          {cop(met.totalSheetCost)}
                        </small>
                      </div>

                      <div className="flex items-center gap-2.5">
                        <span className="rounded-full bg-[var(--cb-up-soft)] px-3 py-1 text-[13px] font-bold text-[var(--cb-up)]">
                          {formatConstantCop(met.costPerCm2)}
                        </span>
                        {config.materials.length > 1 && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              removeMaterial(m.id);
                            }}
                            aria-label={`Eliminar ${m.name}`}
                            className="cb-btn cb-btn-ghost cb-btn-sm px-2 text-[var(--cb-down)]"
                          >
                            <Trash2 size={14} />
                          </button>
                        )}
                      </div>
                    </div>

                    {open && (
                      <div className="grid gap-3 border-t border-[var(--cb-line)] bg-[var(--cb-surface-2)] p-4 sm:grid-cols-3">
                        <label className="grid gap-1">
                          <span className="cb-faint text-[11px] font-semibold">Código corto</span>
                          <input
                            className="cb-input h-9 text-[13px]"
                            value={m.code}
                            onChange={(e) => updateMaterial(m.id, { code: e.target.value })}
                          />
                        </label>
                        <label className="grid gap-1 sm:col-span-2">
                          <span className="cb-faint text-[11px] font-semibold">Nombre del material</span>
                          <input
                            className="cb-input h-9 text-[13px]"
                            value={m.name}
                            onChange={(e) => updateMaterial(m.id, { name: e.target.value })}
                          />
                        </label>

                        <label className="grid gap-1">
                          <span className="cb-faint text-[11px] font-semibold">Largo lámina (cm)</span>
                          <input
                            type="number"
                            inputMode="numeric"
                            min={1}
                            className="cb-input h-9 text-[13px]"
                            value={m.sheetWidthCm}
                            onChange={(e) =>
                              updateMaterial(m.id, { sheetWidthCm: Math.max(1, Number(e.target.value) || 1) })
                            }
                          />
                        </label>
                        <label className="grid gap-1">
                          <span className="cb-faint text-[11px] font-semibold">Ancho lámina (cm)</span>
                          <input
                            type="number"
                            inputMode="numeric"
                            min={1}
                            className="cb-input h-9 text-[13px]"
                            value={m.sheetHeightCm}
                            onChange={(e) =>
                              updateMaterial(m.id, { sheetHeightCm: Math.max(1, Number(e.target.value) || 1) })
                            }
                          />
                        </label>
                        <label className="grid gap-1">
                          <span className="cb-faint text-[11px] font-semibold">% Desperdicio (ej: 20%)</span>
                          <input
                            type="number"
                            inputMode="numeric"
                            min={0}
                            max={80}
                            className="cb-input h-9 text-[13px]"
                            value={m.wastePct}
                            onChange={(e) =>
                              updateMaterial(m.id, {
                                wastePct: Math.min(80, Math.max(0, Number(e.target.value) || 0)),
                              })
                            }
                          />
                        </label>

                        <label className="grid gap-1">
                          <span className="cb-faint text-[11px] font-semibold">Costo lámina (COP)</span>
                          <input
                            type="number"
                            inputMode="numeric"
                            min={0}
                            step={1000}
                            placeholder="0"
                            className="cb-input h-9 text-[13px]"
                            value={m.sheetCost === 0 ? "" : m.sheetCost}
                            onChange={(e) =>
                              updateMaterial(m.id, { sheetCost: Math.max(0, Number(e.target.value) || 0) })
                            }
                          />
                        </label>
                        <label className="grid gap-1">
                          <span className="cb-faint text-[11px] font-semibold">Corte a medida máquina (COP)</span>
                          <input
                            type="number"
                            inputMode="numeric"
                            min={0}
                            step={500}
                            placeholder="0"
                            className="cb-input h-9 text-[13px]"
                            value={m.cutCost === 0 ? "" : m.cutCost}
                            onChange={(e) =>
                              updateMaterial(m.id, { cutCost: Math.max(0, Number(e.target.value) || 0) })
                            }
                          />
                        </label>
                        <label className="grid gap-1">
                          <span className="cb-faint text-[11px] font-semibold">Transporte / gasolina (COP)</span>
                          <input
                            type="number"
                            inputMode="numeric"
                            min={0}
                            step={500}
                            placeholder="0"
                            className="cb-input h-9 text-[13px]"
                            value={m.transportCost === 0 ? "" : m.transportCost}
                            onChange={(e) =>
                              updateMaterial(m.id, { transportCost: Math.max(0, Number(e.target.value) || 0) })
                            }
                          />
                        </label>
                        <label className="grid gap-1 sm:col-span-3">
                          <span className="cb-faint text-[11px] font-semibold">Almacenamiento / manejo (COP)</span>
                          <input
                            type="number"
                            inputMode="numeric"
                            min={0}
                            step={500}
                            placeholder="0"
                            className="cb-input h-9 text-[13px]"
                            value={m.storageCost === 0 ? "" : m.storageCost}
                            onChange={(e) =>
                              updateMaterial(m.id, { storageCost: Math.max(0, Number(e.target.value) || 0) })
                            }
                          />
                        </label>

                        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[var(--cb-surface)] px-3.5 py-2.5 text-xs sm:col-span-3">
                          <span className="cb-muted">
                            {cop(met.totalSheetCost)} ÷ {num(Math.round(met.usableAreaCm2))} cm² útiles
                          </span>
                          <b className="text-[13.5px] font-bold text-[var(--cb-up)]">
                            Constante = {formatConstantCop(met.costPerCm2)}
                          </b>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
