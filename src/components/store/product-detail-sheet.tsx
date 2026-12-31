"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  Camera,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Info,
  Minus,
  Plus,
  Ruler,
  ShieldCheck,
  ShoppingCart,
  Sparkles,
  Tag,
  X,
} from "lucide-react";
import { cop, unitPriceFor, type CatalogProduct, type ProductVariant } from "@/lib/pixel-cnc-data";

const EXPO: [number, number, number, number] = [0.16, 1, 0.3, 1];

interface ProductDetailSheetProps {
  product: CatalogProduct | null;
  onClose: () => void;
  onAdd: (product: CatalogProduct, qty: number, customNote: string, variant?: ProductVariant) => void;
}

export function ProductDetailSheet({ product, onClose, onAdd }: ProductDetailSheetProps) {
  const [qty, setQty] = useState(1);
  const [note, setNote] = useState("");
  const [photoIndex, setPhotoIndex] = useState(0);
  const [selectedVariantId, setSelectedVariantId] = useState<string>("");
  const touchStartXRef = useRef<number | null>(null);

  useEffect(() => {
    if (!product) return;
    setQty(1);
    setNote("");
    setPhotoIndex(0);
    setSelectedVariantId(product.variants?.[0]?.id ?? "");
  }, [product]);

  useEffect(() => {
    if (!product) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [product, onClose]);

  const activeVariant: ProductVariant | undefined = product?.variants?.length
    ? product.variants.find((v) => v.id === selectedVariantId) ?? product.variants[0]
    : undefined;

  const baseRetailPrice = activeVariant ? activeVariant.price : (product?.price ?? 0);
  const baseOriginalPrice = activeVariant ? activeVariant.originalPrice : product?.originalPrice;
  const wholesalePrice = activeVariant ? activeVariant.wholesalePrice : product?.wholesalePrice;
  const minWholesale = activeVariant ? activeVariant.minWholesale : product?.minWholesale;
  const unit = product ? unitPriceFor(product, qty, activeVariant) : 0;

  const isWholesaleApplied =
    !!product &&
    product.pricingMode === "wholesale" &&
    !!wholesalePrice &&
    !!minWholesale &&
    qty >= minWholesale;
  const savings = isWholesaleApplied ? (baseRetailPrice - unit) * qty : 0;
  const subtotal = unit * qty;

  const primaryPhoto = activeVariant?.image || product?.image || "";
  const realPhoto = activeVariant?.realPhoto || product?.realPhoto || "";

  const allPhotos = useMemo(() => {
    const list: { src: string; isReal?: boolean }[] = [];
    const seen = new Set<string>();
    const push = (src?: string, isReal = false) => {
      const clean = (src || "").trim();
      if (!clean || seen.has(clean)) return;
      seen.add(clean);
      list.push({ src: clean, isReal });
    };
    push(primaryPhoto, false);
    if (product?.gallery) {
      for (const g of product.gallery) push(g, false);
    }
    if (realPhoto) push(realPhoto, true);
    return list;
  }, [primaryPhoto, product?.gallery, realPhoto]);

  const safePhotoIdx = allPhotos.length > 0 ? Math.min(photoIndex, allPhotos.length - 1) : 0;
  const activePhotoObj = allPhotos[safePhotoIdx];
  const activeImg = activePhotoObj?.src || primaryPhoto;
  const realPhotoIdx = allPhotos.findIndex((p) => p.isReal);
  const isShowingReal = realPhotoIdx >= 0 && safePhotoIdx === realPhotoIdx;
  const activeDimensions = activeVariant?.dimensions || product?.dimensions;

  const goPhoto = (delta: number) => {
    if (allPhotos.length <= 1) return;
    setPhotoIndex((cur) => (cur + delta + allPhotos.length) % allPhotos.length);
  };

  return (
    <AnimatePresence>
      {product && (
        <div className="fixed inset-0 z-[70] flex items-end justify-center sm:items-center sm:p-4">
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
            aria-label={product.name}
            initial={{ y: "100%", opacity: 0.9 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: "100%", opacity: 0.9 }}
            transition={{ duration: 0.38, ease: EXPO }}
            className="relative z-10 flex max-h-[92dvh] w-full max-w-[540px] flex-col overflow-hidden rounded-t-[28px] bg-white text-[#14171a] shadow-2xl sm:rounded-[28px]"
          >
            {/* Mobile grab bar */}
            <div className="flex justify-center pt-2.5 pb-1 sm:hidden">
              <span className="h-1 w-10 rounded-full bg-black/15" />
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Cerrar"
              className="absolute right-3.5 top-3.5 z-20 grid h-9 w-9 place-items-center rounded-full bg-white/90 text-[#14171a] shadow-md backdrop-blur-sm hover:bg-white cursor-pointer"
            >
              <X size={18} />
            </button>

            <div className="no-scrollbar flex-1 overflow-y-auto">
              {/* Hero image + Multi-photo carousel & Presentación vs Foto real */}
              <div
                className="relative aspect-[4/3.4] w-full select-none bg-[#f5f5f4]"
                onTouchStart={(e) => {
                  touchStartXRef.current = e.touches[0]?.clientX ?? null;
                }}
                onTouchEnd={(e) => {
                  const startX = touchStartXRef.current;
                  touchStartXRef.current = null;
                  const endX = e.changedTouches[0]?.clientX;
                  if (startX == null || endX == null || allPhotos.length <= 1) return;
                  const dx = endX - startX;
                  if (Math.abs(dx) > 36) goPhoto(dx < 0 ? 1 : -1);
                }}
              >
                <img src={activeImg} alt={product.name} className="h-full w-full object-cover" />

                {product.badge && (
                  <span className="absolute left-3.5 top-3.5 rounded-full bg-[#F75A01] px-3 py-1 text-[11px] font-extrabold uppercase tracking-wide text-white shadow">
                    {product.badge}
                  </span>
                )}

                {allPhotos.length > 1 && (
                  <>
                    <span className="absolute left-3.5 bottom-3 rounded-full bg-black/70 px-2.5 py-0.5 text-[11px] font-bold text-white backdrop-blur-md">
                      {safePhotoIdx + 1} / {allPhotos.length}
                    </span>
                    <button
                      type="button"
                      onClick={() => goPhoto(-1)}
                      aria-label="Foto anterior"
                      className="absolute left-2.5 top-1/2 grid h-9 w-9 -translate-y-1/2 place-items-center rounded-full bg-white/88 text-[#14171a] shadow-md backdrop-blur-sm transition hover:bg-white cursor-pointer"
                    >
                      <ChevronLeft size={19} />
                    </button>
                    <button
                      type="button"
                      onClick={() => goPhoto(1)}
                      aria-label="Foto siguiente"
                      className="absolute right-2.5 top-1/2 grid h-9 w-9 -translate-y-1/2 place-items-center rounded-full bg-white/88 text-[#14171a] shadow-md backdrop-blur-sm transition hover:bg-white cursor-pointer"
                    >
                      <ChevronRight size={19} />
                    </button>
                  </>
                )}

                {realPhotoIdx >= 0 && (
                  <div className="absolute bottom-3 left-1/2 flex -translate-x-1/2 items-center gap-1 rounded-full bg-black/75 p-1 text-[11.5px] font-bold text-white backdrop-blur-md whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => setPhotoIndex(0)}
                      className={`whitespace-nowrap rounded-full px-3 py-1 transition cursor-pointer ${
                        !isShowingReal ? "bg-white text-[#14171a]" : "text-white/80 hover:text-white"
                      }`}
                    >
                      Presentación
                    </button>
                    <button
                      type="button"
                      onClick={() => setPhotoIndex(realPhotoIdx)}
                      className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full px-3 py-1 transition cursor-pointer ${
                        isShowingReal ? "bg-[#F75A01] text-white" : "text-white/80 hover:text-white"
                      }`}
                    >
                      <Sparkles size={11} /> Foto real
                    </button>
                  </div>
                )}
              </div>

              {/* Thumbnail strip when product has 2+ photos */}
              {allPhotos.length > 1 && (
                <div className="no-scrollbar flex gap-2 overflow-x-auto border-b border-black/[0.06] bg-[#fafaf9] px-4 py-2.5">
                  {allPhotos.map((ph, idx) => {
                    const active = idx === safePhotoIdx;
                    return (
                      <button
                        key={`${ph.src}-${idx}`}
                        type="button"
                        onClick={() => setPhotoIndex(idx)}
                        aria-label={`Ver foto ${idx + 1}`}
                        className={`relative h-14 w-14 flex-none overflow-hidden rounded-xl transition cursor-pointer ${
                          active
                            ? "ring-2 ring-[#F75A01] ring-offset-1"
                            : "opacity-70 ring-1 ring-black/10 hover:opacity-100"
                        }`}
                      >
                        <img src={ph.src} alt="" className="h-full w-full object-cover" />
                        {ph.isReal && (
                          <span className="absolute inset-x-0 bottom-0 bg-black/70 py-0.5 text-center text-[8.5px] font-extrabold uppercase text-white">
                            Real
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              )}

              {/* Details body */}
              <div className="grid gap-4 p-4 sm:p-5">
                {/* Title & Price */}
                <div className="flex flex-wrap items-end justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 text-xs font-bold text-[#F75A01]">
                      <Tag size={12} /> {product.category}
                    </div>
                    <h2 className="mt-1 text-[19px] sm:text-[21px] font-extrabold leading-tight tracking-tight">
                      {product.name}
                    </h2>
                  </div>

                  <div className="text-right flex-none">
                    {product.pricingMode === "quote" ? (
                      baseRetailPrice > 0 ? (
                        <>
                          <span className="block text-[10.5px] font-bold uppercase text-[#F75A01]">Cotizar · Desde</span>
                          <span className="text-[24px] font-extrabold leading-none">{cop(baseRetailPrice)}</span>
                        </>
                      ) : (
                        <>
                          <span className="block text-[10.5px] font-bold uppercase text-[#F75A01]">Bajo pedido</span>
                          <span className="text-[18px] font-extrabold leading-none">Consultar precio</span>
                        </>
                      )
                    ) : (
                      <>
                        <div className="flex items-baseline justify-end gap-1.5">
                          <span className="text-[24px] font-extrabold leading-none text-[#14171a]">{cop(unit)}</span>
                          {baseOriginalPrice && baseOriginalPrice > unit && (
                            <span className="text-xs font-semibold text-[#85888e] line-through">
                              {cop(baseOriginalPrice)}
                            </span>
                          )}
                        </div>
                        <span className="text-[11px] font-semibold text-[#63676c]">
                          {isWholesaleApplied ? "Precio mayorista c/u" : "Precio unitario COP"}
                        </span>
                      </>
                    )}
                  </div>
                </div>

                {/* Size / Variant Selector (when product has multiple sizes!) */}
                {product.variants && product.variants.length > 0 && (
                  <div className="grid gap-2">
                    <span className="text-xs font-extrabold uppercase tracking-wider text-[#63676c]">
                      Elige el tamaño / presentación
                    </span>
                    <div className="grid grid-cols-2 gap-2">
                      {product.variants.map((v) => {
                        const selected = v.id === activeVariant?.id;
                        return (
                          <button
                            key={v.id}
                            type="button"
                            onClick={() => {
                              setSelectedVariantId(v.id);
                              setPhotoIndex(0);
                            }}
                            className={`flex items-center gap-2.5 rounded-2xl p-2.5 text-left transition cursor-pointer ${
                              selected
                                ? "bg-[#14171a] text-white shadow-md ring-2 ring-[#F75A01]"
                                : "bg-[#f4f4f5] text-[#14171a] hover:bg-[#e8e8ea]"
                            }`}
                          >
                            {v.image && (
                              <img
                                src={v.image}
                                alt={v.label}
                                className="h-11 w-11 flex-none rounded-xl object-cover bg-white"
                              />
                            )}
                            <div className="min-w-0 flex-1 leading-tight">
                              <b className="block truncate text-[13px] font-extrabold">{v.label}</b>
                              <span className={`block mt-0.5 text-xs font-bold ${selected ? "text-amber-300" : "text-[#F75A01]"}`}>
                                {cop(v.price)}
                              </span>
                              {v.wholesalePrice && v.minWholesale && (
                                <span className={`block text-[10px] font-semibold ${selected ? "text-white/75" : "text-emerald-700"}`}>
                                  {v.minWholesale}+ a {cop(v.wholesalePrice)}
                                </span>
                              )}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Wholesale Quick Tier CTA */}
                {product.pricingMode === "wholesale" && wholesalePrice && minWholesale && (
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-emerald-50 px-3.5 py-2.5 ring-1 ring-emerald-200/80">
                    <div className="text-xs">
                      <b className="block font-bold text-emerald-900">
                        {isWholesaleApplied
                          ? `¡Precio mayorista aplicado! Ahorras ${cop(savings)}`
                          : `Mayorista desde ${minWholesale} uds: ${cop(wholesalePrice)} c/u`}
                      </b>
                      <span className="text-emerald-800/80">
                        Ideal para regalos de familia, iglesias, eventos o reventa.
                      </span>
                    </div>
                    {!isWholesaleApplied && (
                      <button
                        type="button"
                        onClick={() => setQty(minWholesale)}
                        className="rounded-full bg-emerald-700 px-3 py-1 text-[11.5px] font-bold text-white hover:bg-emerald-800 cursor-pointer"
                      >
                        Llevar {minWholesale}
                      </button>
                    )}
                  </div>
                )}

                {/* Quote explanation banner */}
                {product.pricingMode === "quote" && (
                  <div className="flex gap-2.5 rounded-2xl bg-orange-50 px-3.5 py-3 text-xs text-[#7c2d12] ring-1 ring-orange-200/80">
                    <Info size={16} className="mt-0.5 flex-none text-[#F75A01]" />
                    <div>
                      <b className="block font-bold text-[#9a3412]">¿Cómo se cotiza este producto?</b>
                      <p className="mt-0.5 leading-relaxed">
                        {product.quoteNote ||
                          "Agrega tu idea y medidas al pedido sin pagar nada aún; el taller te confirma el precio exacto por WhatsApp antes de cortar."}
                      </p>
                    </div>
                  </div>
                )}

                {/* Short description + quick facts */}
                <p className="text-[13.5px] leading-relaxed text-[#4b4f56]">{product.description}</p>

                <div className="flex flex-wrap gap-2 text-[11.5px] font-semibold text-[#4b4f56]">
                  {activeDimensions && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#f4f4f5] px-2.5 py-1">
                      <Ruler size={12} className="text-[#F75A01]" /> {activeDimensions}
                    </span>
                  )}
                  {product.leadTime && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#f4f4f5] px-2.5 py-1">
                      <Clock size={12} className="text-[#F75A01]" /> {product.leadTime}
                    </span>
                  )}
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#f4f4f5] px-2.5 py-1">
                    <ShieldCheck size={12} className="text-emerald-600" /> Taller PIXEL CNC
                  </span>
                </div>

                {/* Live Personalization Input + Wood/Laser Preview */}
                {product.allowCustomText && (
                  <div className="grid gap-2 rounded-2xl border border-black/10 bg-[#fafaf9] p-3.5">
                    <label className="grid gap-1.5">
                      <span className="text-xs font-bold text-[#14171a]">
                        {product.customTextLabel || "Personaliza tu texto / frase (opcional)"}
                      </span>
                      <input
                        className="h-10 w-full rounded-xl border border-black/15 bg-white px-3 text-sm font-medium outline-none focus:border-[#F75A01] focus:ring-2 focus:ring-[#F75A01]/15"
                        placeholder={product.customTextPlaceholder || "Escribe el nombre, frase o medidas..."}
                        value={note}
                        onChange={(e) => setNote(e.target.value)}
                      />
                    </label>

                    {note.trim() && (
                      <div className="rounded-xl border border-amber-900/20 bg-gradient-to-br from-[#e7c598] via-[#d7ab74] to-[#c99559] px-4 py-3 text-center shadow-inner">
                        <span className="block text-[10px] font-bold uppercase tracking-widest text-amber-950/60">
                          Vista previa de grabado láser
                        </span>
                        <p
                          className="mt-1 break-words text-[18px] font-extrabold tracking-tight text-[#43230d]"
                          style={{ textShadow: "0 1px 0 rgba(255,255,255,0.28)" }}
                        >
                          {note}
                        </p>
                      </div>
                    )}

                    {product.allowPhotoRef && (
                      <p className="inline-flex items-center gap-1.5 text-[11.5px] font-medium text-[#5f6368]">
                        <Camera size={13} className="text-[#F75A01] flex-none" />
                        ¿Lleva fotografía o logo? Al finalizar tu pedido te abrimos WhatsApp para enviarnos la imagen.
                      </p>
                    )}
                  </div>
                )}

                {/* Specs bullets */}
                {product.specifications.length > 0 && (
                  <ul className="grid gap-1.5 text-[12.5px] text-[#4b4f56]">
                    {product.specifications.map((sp, i) => (
                      <li key={i} className="flex items-start gap-2">
                        <Check size={14} className="mt-0.5 flex-none text-emerald-600" strokeWidth={2.5} />
                        <span>{sp}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>

            {/* Sticky Bottom Add-to-Cart Bar */}
            <div className="flex items-center gap-3 border-t border-black/[0.08] bg-white px-4 py-3.5 pb-[max(14px,env(safe-area-inset-bottom))]">
              <div className="flex items-center gap-1 rounded-full bg-[#f4f4f5] p-1">
                <button
                  type="button"
                  onClick={() => setQty((q) => Math.max(1, q - 1))}
                  aria-label="Restar unidad"
                  className="grid h-9 w-9 place-items-center rounded-full bg-white text-[#14171a] shadow-sm hover:bg-black hover:text-white transition cursor-pointer"
                >
                  <Minus size={15} />
                </button>
                <span className="min-w-8 text-center text-sm font-extrabold">{qty}</span>
                <button
                  type="button"
                  onClick={() => setQty((q) => q + 1)}
                  aria-label="Sumar unidad"
                  className="grid h-9 w-9 place-items-center rounded-full bg-white text-[#14171a] shadow-sm hover:bg-[#F75A01] hover:text-white transition cursor-pointer"
                >
                  <Plus size={15} />
                </button>
              </div>

              <button
                type="button"
                onClick={() => {
                  onAdd(product, qty, note.trim(), activeVariant);
                  onClose();
                }}
                className="flex h-11 flex-1 items-center justify-center gap-2 rounded-full bg-[#F75A01] px-4 text-sm font-extrabold text-white shadow-lg shadow-orange-500/25 transition hover:bg-[#d94600] active:scale-[0.98] cursor-pointer"
              >
                <ShoppingCart size={16} />
                <span>
                  {product.pricingMode === "quote"
                    ? "Añadir a cotización"
                    : `Agregar · ${cop(subtotal)}`}
                </span>
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
