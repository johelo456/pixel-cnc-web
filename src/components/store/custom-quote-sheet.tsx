"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Camera, Check, Layers, Ruler, Send, ShoppingCart, Sparkles, Trash2, X } from "lucide-react";
import type { CatalogProduct } from "@/lib/pixel-cnc-data";
import { compressImageFile } from "@/lib/store-sync";

const EXPO: [number, number, number, number] = [0.16, 1, 0.3, 1];

const PROJECT_TYPES = [
  "Aviso / Letrero",
  "Llavero con logo o foto",
  "Decoración hogar / evento",
  "Letras en cartulina",
  "Trofeo / Placa",
  "Otro diseño CNC",
];

const MATERIALS = [
  "MDF pintado",
  "MDF natural",
  "Acrílico",
  "Cartulina espejo",
  "Asesórame el mejor",
];

interface CustomQuoteSheetProps {
  open: boolean;
  onClose: () => void;
  onAddCustomRequest: (product: CatalogProduct, qty: number, customNote: string, openCheckoutNow: boolean) => void;
}

export function CustomQuoteSheet({ open, onClose, onAddCustomRequest }: CustomQuoteSheetProps) {
  const [projectType, setProjectType] = useState(PROJECT_TYPES[0]);
  const [material, setMaterial] = useState(MATERIALS[0]);
  const [dimensions, setDimensions] = useState("");
  const [qty, setQty] = useState(1);
  const [details, setDetails] = useState("");
  const [refImage, setRefImage] = useState<string>("");
  const [uploading, setUploading] = useState(false);
  const [err, setErr] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    setErr("");
  }, [open]);

  const handlePhoto = async (file: File | undefined) => {
    if (!file) return;
    setUploading(true);
    try {
      const dataUrl = await compressImageFile(file, 720, 0.75);
      setRefImage(dataUrl);
    } catch {
      setErr("No se pudo leer la imagen de referencia.");
    } finally {
      setUploading(false);
    }
  };

  const submit = (openCheckoutNow: boolean) => {
    if (!details.trim()) {
      setErr("Cuéntanos brevemente tu idea, frase o especificaciones para poder cotizarte.");
      return;
    }

    const categoryMap: Record<string, string> = {
      "Aviso / Letrero": "Letreros",
      "Llavero con logo o foto": "Llaveros",
      "Letras en cartulina": "Cartulina",
    };

    const customProd: CatalogProduct = {
      id: `custom-${Date.now().toString(36)}`,
      name: `Diseño a medida · ${projectType}`,
      category: categoryMap[projectType] || "Letreros",
      description: details.trim(),
      pricingMode: "quote",
      displayStyle: "grid",
      price: 0,
      customQuote: true,
      quoteNote: "Cotización personalizada enviada por el cliente.",
      image: refImage || "/images/logo_pixel_cnc_hd.png",
      dimensions: dimensions.trim() || "A definir",
      material,
      specifications: [
        `Tipo: ${projectType}`,
        `Material: ${material}`,
        dimensions.trim() ? `Medidas aprox.: ${dimensions.trim()}` : "Medidas por definir",
      ],
      allowCustomText: true,
      hue: 24,
    };

    const summaryNote = [
      `Material: ${material}`,
      dimensions.trim() ? `Medidas: ${dimensions.trim()}` : "",
      `Idea: ${details.trim()}`,
      refImage ? "(Cliente adjuntó imagen de referencia)" : "",
    ]
      .filter(Boolean)
      .join(" · ");

    onAddCustomRequest(customProd, Math.max(1, qty), summaryNote, openCheckoutNow);
    setDetails("");
    setDimensions("");
    setQty(1);
    setRefImage("");
    onClose();
  };

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[75] flex items-end justify-center sm:items-center sm:p-4">
          <motion.div
            className="absolute inset-0 bg-black/55 backdrop-blur-[4px]"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
          />

          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label="Cotizar diseño a medida"
            initial={{ y: "100%", opacity: 0.92 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: "100%", opacity: 0.92 }}
            transition={{ duration: 0.38, ease: EXPO }}
            className="relative z-10 flex max-h-[92dvh] w-full max-w-[540px] flex-col overflow-hidden rounded-t-[28px] bg-white text-[#14171a] shadow-2xl sm:rounded-[28px]"
          >
            {/* Header */}
            <div className="flex items-center justify-between border-b border-black/[0.08] px-5 py-4">
              <div className="flex items-center gap-2.5">
                <span className="grid h-9 w-9 place-items-center rounded-xl bg-[#F75A01] text-white">
                  <Sparkles size={18} />
                </span>
                <div>
                  <h2 className="text-[18px] font-extrabold leading-tight">Cotizar diseño a medida</h2>
                  <p className="text-[11.5px] font-medium text-[#63676c]">
                    Cuéntanos tus especificaciones y te cotizamos sin compromiso
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Cerrar"
                className="grid h-9 w-9 place-items-center rounded-full text-[#63676c] hover:bg-black/5 cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            {/* Form body */}
            <div className="no-scrollbar grid flex-1 content-start gap-4 overflow-y-auto p-4 sm:p-5">
              {/* 1. Tipo de proyecto */}
              <div className="grid gap-2">
                <span className="text-xs font-extrabold uppercase tracking-wider text-[#63676c]">
                  1. ¿Qué deseas fabricar?
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {PROJECT_TYPES.map((t) => {
                    const active = projectType === t;
                    return (
                      <button
                        key={t}
                        type="button"
                        onClick={() => setProjectType(t)}
                        className={`inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-bold transition cursor-pointer ${
                          active
                            ? "bg-[#14171a] text-white shadow-sm"
                            : "bg-[#f4f4f5] text-[#4b4f56] hover:bg-[#e7e7ea]"
                        }`}
                      >
                        {active && <Check size={12} strokeWidth={2.8} />}
                        {t}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 2. Material preferido */}
              <div className="grid gap-2">
                <span className="inline-flex items-center gap-1 text-xs font-extrabold uppercase tracking-wider text-[#63676c]">
                  <Layers size={12} className="text-[#F75A01]" /> 2. Material preferido
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {MATERIALS.map((m) => {
                    const active = material === m;
                    return (
                      <button
                        key={m}
                        type="button"
                        onClick={() => setMaterial(m)}
                        className={`rounded-full px-3 py-1.5 text-xs font-bold transition cursor-pointer ${
                          active
                            ? "bg-[#F75A01] text-white shadow-sm"
                            : "bg-orange-50/70 text-[#7c2d12] hover:bg-orange-100/80"
                        }`}
                      >
                        {m}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 3. Medidas & Cantidad */}
              <div className="grid grid-cols-2 gap-3 min-w-0">
                <label className="grid gap-1 min-w-0">
                  <span className="inline-flex items-center gap-1 text-xs font-bold text-[#4b4f56]">
                    <Ruler size={12} className="text-[#F75A01]" /> Medidas aprox.
                  </span>
                  <input
                    className="h-10 w-full min-w-0 rounded-xl border border-black/15 px-3 text-sm font-medium outline-none focus:border-[#F75A01]"
                    placeholder="Ej: 40 × 30 cm"
                    value={dimensions}
                    onChange={(e) => setDimensions(e.target.value)}
                  />
                </label>
                <label className="grid gap-1 min-w-0">
                  <span className="text-xs font-bold text-[#4b4f56]">Cantidad de piezas</span>
                  <input
                    type="number"
                    min={1}
                    className="h-10 w-full min-w-0 rounded-xl border border-black/15 px-3 text-sm font-bold outline-none focus:border-[#F75A01]"
                    value={qty}
                    onChange={(e) => setQty(Math.max(1, Number(e.target.value) || 1))}
                  />
                </label>
              </div>

              {/* 4. Especificaciones / Descripción */}
              <label className="grid gap-1.5">
                <span className="text-xs font-bold text-[#4b4f56]">
                  Especificaciones, frase, colores o fecha límite *
                </span>
                <textarea
                  rows={3}
                  className="w-full rounded-2xl border border-black/15 p-3 text-sm font-medium outline-none focus:border-[#F75A01]"
                  placeholder="Ej: Necesito un letrero para barbería con logo y texto 'Barbería Elite' en negro y dorado, para entregar el viernes..."
                  value={details}
                  onChange={(e) => setDetails(e.target.value)}
                />
              </label>

              {/* 5. Foto de referencia / Boceto */}
              <div className="grid gap-2">
                <span className="text-xs font-bold text-[#4b4f56]">
                  Foto de referencia, logo o boceto (opcional)
                </span>
                <input
                  ref={fileRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => handlePhoto(e.target.files?.[0])}
                />
                {refImage ? (
                  <div className="flex items-center gap-3 rounded-2xl border border-black/10 bg-[#fafaf9] p-2.5">
                    <img src={refImage} alt="Referencia" className="h-16 w-16 rounded-xl object-cover" />
                    <div className="min-w-0 flex-1 text-xs">
                      <b className="block font-bold">Imagen adjunta</b>
                      <span className="text-[#63676c]">Se incluirá en tu solicitud de cotización.</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setRefImage("")}
                      className="grid h-8 w-8 place-items-center rounded-full text-red-600 hover:bg-red-50 cursor-pointer"
                      aria-label="Quitar imagen"
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    disabled={uploading}
                    onClick={() => fileRef.current?.click()}
                    className="flex h-11 w-full items-center justify-center gap-2 rounded-2xl border border-dashed border-black/20 bg-[#fafaf9] text-xs font-bold text-[#4b4f56] hover:border-[#F75A01] hover:text-[#F75A01] transition cursor-pointer"
                  >
                    <Camera size={15} />
                    {uploading ? "Cargando imagen..." : "Subir foto o logo desde tu celular / PC"}
                  </button>
                )}
              </div>

              {err && (
                <p className="rounded-xl bg-red-50 px-3 py-2 text-xs font-bold text-red-700 ring-1 ring-red-200">
                  {err}
                </p>
              )}
            </div>

            {/* Footer Actions */}
            <div className="grid grid-cols-1 gap-2 border-t border-black/[0.08] bg-[#fbfaf8] p-4 pb-[max(14px,env(safe-area-inset-bottom))] sm:grid-cols-2">
              <button
                type="button"
                onClick={() => submit(false)}
                className="inline-flex h-11 items-center justify-center gap-1.5 rounded-full border border-black/15 bg-white px-4 text-xs font-extrabold text-[#14171a] hover:bg-black/5 cursor-pointer"
              >
                <ShoppingCart size={15} /> Añadir al carrito
              </button>
              <button
                type="button"
                onClick={() => submit(true)}
                className="inline-flex h-11 items-center justify-center gap-1.5 rounded-full bg-[#F75A01] px-4 text-xs font-extrabold text-white shadow-md shadow-orange-500/20 hover:bg-[#d94600] cursor-pointer"
              >
                <Send size={14} /> Enviar cotización ahora
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
