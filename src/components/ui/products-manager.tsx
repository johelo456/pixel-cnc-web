"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  BellRing,
  Camera,
  Check,
  ChevronLeft,
  ChevronRight,
  Eye,
  EyeOff,
  Flame,
  ImagePlus,
  LayoutGrid,
  Lock,
  MapPin,
  Pencil,
  Plus,
  Ruler,
  Search,
  Sparkles,
  Star,
  Tag,
  Trash2,
  Truck,
  X,
} from "lucide-react";
import {
  cop,
  minRetailPrice,
  minWholesaleInfo,
  type CatalogProduct,
  type DisplayStyle,
  type PricingMode,
  type ProductVariant,
} from "@/lib/pixel-cnc-data";
import { uploadProductImageSmart } from "@/lib/supabase-api";
import type { PrefillProductFromQuote } from "@/lib/quote-calculator";
import { FeatureHintTooltip } from "@/components/ui/update-tour-tooltip";
import {
  COLOMBIA_DEPARTMENTS,
  NATIONAL_CARRIER_OPTIONS,
  getCapitalForDepartment,
  getCitiesForDepartment,
  normalizeCityForDepartment,
  normalizeDepartmentName,
  resolveMunicipalityInDepartment,
  type ProductShippingRule,
  type ProductShippingRulesMap,
} from "@/lib/shipping-quotes";

const EXPO: [number, number, number, number] = [0.16, 1, 0.3, 1];

const DISPLAY_STYLE_META: Record<
  DisplayStyle,
  { label: string; short: string; desc: string; icon: typeof Flame }
> = {
  grid: {
    label: "Cuadrícula Temu",
    short: "Cuadrícula",
    desc: "Tarjeta compacta 2 columnas en el feed infinito (estilo Temu).",
    icon: LayoutGrid,
  },
  promo: {
    label: "Promoción Naranja",
    short: "Promo destacada",
    desc: "Tarjeta naranja interactiva (item-card) en el carrusel superior de promos.",
    icon: Flame,
  },
  featured: {
    label: "Ficha Estrella",
    short: "Destacado",
    desc: "Tarjeta horizontal detallada (product-card-1) con lista de especificaciones.",
    icon: Star,
  },
};

const PRICING_MODE_META: Record<PricingMode, { label: string; desc: string }> = {
  fixed: {
    label: "Precio fijo",
    desc: "Un solo precio unitario en COP.",
  },
  wholesale: {
    label: "Detal + Mayorista",
    desc: "Baja automáticamente a partir de X unidades.",
  },
  quote: {
    label: "Por cotización",
    desc: "Precio base referencial + nota de cómo se cotiza.",
  },
};

interface ProductsManagerProps {
  products: CatalogProduct[];
  categories: string[];
  shippingRules?: ProductShippingRulesMap;
  defaultOriginCity?: string;
  defaultOriginDepartment?: string;
  prefillProduct?: PrefillProductFromQuote | null;
  onClearPrefillProduct?: () => void;
  onSaveProduct: (
    product: CatalogProduct,
    options?: {
      isNew?: boolean;
      notifyCustomers?: boolean;
      shippingRule?: ProductShippingRule | null;
    },
  ) => void;
  onDeleteProduct: (id: string) => void;
  onToggleActive: (id: string) => void;
  onAddCategory: (name: string) => void;
  onRemoveCategory: (name: string) => void;
  toast: (msg: string) => void;
}

function emptyProduct(defaultCat: string): CatalogProduct {
  return {
    id: `prod-${Date.now().toString(36)}`,
    name: "",
    category: defaultCat,
    description: "",
    pricingMode: "wholesale",
    displayStyle: "grid",
    price: 10000,
    wholesalePrice: 7500,
    minWholesale: 6,
    quoteNote: "",
    customQuote: false,
    image: "/images/productos/rosa_mama/01_tamanos.jpg",
    realPhoto: "",
    dimensions: "",
    material: "MDF 3 mm corte láser",
    leadTime: "Listo en 24–48h",
    badge: "Nuevo",
    specifications: ["Corte láser de alta precisión", "Personalizable a gusto del cliente"],
    allowCustomText: true,
    customTextLabel: "Frase o nombre personalizado",
    customTextPlaceholder: "Ej: Nombre, fecha o dedicatoria...",
    allowPhotoRef: false,
    rating: 4.9,
    soldCount: 15,
    active: true,
    hue: Math.floor(Math.random() * 340),
  };
}

export function ProductsManager({
  products,
  categories,
  shippingRules = {},
  defaultOriginCity = "Girón",
  defaultOriginDepartment = "Santander",
  prefillProduct,
  onClearPrefillProduct,
  onSaveProduct,
  onDeleteProduct,
  onToggleActive,
  onAddCategory,
  onRemoveCategory,
  toast,
}: ProductsManagerProps) {
  const [catFilter, setCatFilter] = useState<string>("Todas");
  const [styleFilter, setStyleFilter] = useState<"all" | DisplayStyle | "unpriced">("all");
  const [visibleLimit, setVisibleLimit] = useState(36);
  const [q, setQ] = useState("");
  const [newCatName, setNewCatName] = useState("");
  const [showNewCat, setShowNewCat] = useState(false);
  const [editing, setEditing] = useState<{ data: CatalogProduct; isNew: boolean } | null>(null);

  /* Si viene una pieza desde el Cotizador Láser, abrir el editor precargado para subir foto y publicar */
  useEffect(() => {
    if (!prefillProduct) return;
    const matchedCat =
      categories.find((c) => c.toLowerCase() === prefillProduct.category.toLowerCase()) ||
      categories[0] ||
      prefillProduct.category ||
      "Letreros";
    const base = emptyProduct(matchedCat);
    const wholesaleSuggested =
      prefillProduct.price >= 2000
        ? Math.max(500, Math.floor((prefillProduct.price * 0.85) / 500) * 500)
        : undefined;
    setEditing({
      isNew: true,
      data: {
        ...base,
        name: prefillProduct.name,
        category: matchedCat,
        price: prefillProduct.price,
        pricingMode: wholesaleSuggested ? "wholesale" : "fixed",
        wholesalePrice: wholesaleSuggested,
        minWholesale: wholesaleSuggested ? 6 : undefined,
        dimensions: prefillProduct.dimensions,
        material: prefillProduct.material,
        description: prefillProduct.description,
        specifications: prefillProduct.specifications,
        image: "/images/logo_pixel_cnc_hd.png",
        soldCount: 0,
      },
    });
    onClearPrefillProduct?.();
  }, [prefillProduct, categories, onClearPrefillProduct]);

  const filtered = products.filter(
    (p) =>
      (catFilter === "Todas" || p.category === catFilter) &&
      (styleFilter === "all" ||
        (styleFilter === "unpriced" ? minRetailPrice(p) <= 0 : p.displayStyle === styleFilter)) &&
      (!q.trim() ||
        `${p.name} ${p.category} ${p.badge || ""} ${p.material || ""} ${p.description || ""}`
          .toLowerCase()
          .includes(q.trim().toLowerCase())),
  );

  useEffect(() => {
    setVisibleLimit(36);
  }, [catFilter, styleFilter, q]);

  const unpricedCount = products.filter((p) => minRetailPrice(p) <= 0).length;
  const visibleItems = filtered.slice(0, visibleLimit);

  const promoCount = products.filter((p) => p.displayStyle === "promo" && p.active !== false).length;
  const featuredCount = products.filter((p) => p.displayStyle === "featured" && p.active !== false).length;
  const quoteCount = products.filter((p) => p.pricingMode === "quote").length;

  const submitCategory = () => {
    const clean = newCatName.trim();
    if (!clean) return;
    if (categories.some((c) => c.toLowerCase() === clean.toLowerCase())) {
      toast("Esa categoría ya existe");
      return;
    }
    onAddCategory(clean);
    setNewCatName("");
    setShowNewCat(false);
    toast(`Categoría "${clean}" añadida`);
  };

  return (
    <div className="flex flex-col gap-4 pb-6">
      {/* KPI summary strip */}
      <section className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <div className="cb-tile cb-sky grid gap-1 rounded-[22px] px-5 py-4">
          <p className="cb-muted text-xs font-semibold">Productos en catálogo</p>
          <p className="text-[24px] font-bold leading-tight">{products.length}</p>
          <p className="cb-faint text-xs">{products.filter((p) => p.active !== false).length} visibles en tienda</p>
        </div>
        <div className="cb-pane grid gap-1 rounded-[22px] px-5 py-4">
          <p className="cb-muted text-xs font-semibold">Promos Naranja (Carrusel)</p>
          <p className="text-[24px] font-bold leading-tight">{promoCount}</p>
          <p className="cb-faint text-xs">Tarjeta promocional item-card</p>
        </div>
        <div className="cb-pane grid gap-1 rounded-[22px] px-5 py-4">
          <p className="cb-muted text-xs font-semibold">Fichas Estrella</p>
          <p className="text-[24px] font-bold leading-tight">{featuredCount}</p>
          <p className="cb-faint text-xs">Detalle completo product-card-1</p>
        </div>
        <div className="cb-pane grid gap-1 rounded-[22px] px-5 py-4">
          <p className="cb-muted text-xs font-semibold">Cotizables a medida</p>
          <p className="text-[24px] font-bold leading-tight">{quoteCount}</p>
          <p className="cb-faint text-xs">{categories.length} categorías activas</p>
        </div>
      </section>

      {/* Categories manager bar */}
      <section className="cb-pane grid gap-3 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Tag size={15} className="cb-muted" />
            <h2 className="text-sm font-bold">Categorías de la tienda</h2>
          </div>
          {!showNewCat ? (
            <button type="button" className="cb-btn cb-btn-sm" onClick={() => setShowNewCat(true)}>
              <Plus size={14} /> Nueva categoría
            </button>
          ) : (
            <div className="flex items-center gap-1.5">
              <input
                className="cb-input h-8 w-44 rounded-full px-3 text-xs"
                placeholder="Ej: Navidad, Acrílico..."
                value={newCatName}
                onChange={(e) => setNewCatName(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && submitCategory()}
                autoFocus
              />
              <button type="button" className="cb-btn cb-btn-ink cb-btn-sm" onClick={submitCategory}>
                <Check size={13} /> Crear
              </button>
              <button
                type="button"
                className="cb-btn cb-btn-ghost cb-btn-sm px-2"
                onClick={() => {
                  setShowNewCat(false);
                  setNewCatName("");
                }}
              >
                <X size={14} />
              </button>
            </div>
          )}
        </div>

        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => setCatFilter("Todas")}
            className={`h-8 rounded-full px-3.5 text-xs font-semibold transition-colors ${
              catFilter === "Todas"
                ? "bg-[var(--cb-pill)] text-[var(--cb-on-pill)]"
                : "cb-muted bg-[var(--cb-glass-2)] shadow-[inset_0_0_0_1px_var(--cb-line)] hover:text-[var(--cb-text)]"
            }`}
          >
            Todas ({products.length})
          </button>
          {categories.map((cat) => {
            const count = products.filter((p) => p.category === cat).length;
            const active = catFilter === cat;
            return (
              <div
                key={cat}
                className={`inline-flex h-8 items-center gap-1 rounded-full pl-3 pr-2 text-xs font-semibold transition-colors ${
                  active
                    ? "bg-[var(--cb-pill)] text-[var(--cb-on-pill)]"
                    : "cb-muted bg-[var(--cb-glass-2)] shadow-[inset_0_0_0_1px_var(--cb-line)] hover:text-[var(--cb-text)]"
                }`}
              >
                <button type="button" onClick={() => setCatFilter(cat)} className="cursor-pointer">
                  {cat} <span className="opacity-70">({count})</span>
                </button>
                {count === 0 && (
                  <button
                    type="button"
                    aria-label={`Eliminar categoría ${cat}`}
                    onClick={() => {
                      onRemoveCategory(cat);
                      if (catFilter === cat) setCatFilter("Todas");
                      toast(`Categoría "${cat}" eliminada`);
                    }}
                    className="ml-0.5 grid h-4 w-4 place-items-center rounded-full hover:bg-black/15"
                  >
                    <X size={11} />
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Toolbar: display style filter + search + Add Product CTA */}
      <div className="flex flex-wrap items-center gap-2.5">
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              ["all", "Todos los formatos"],
              ...(unpricedCount > 0 ? ([["unpriced", `Sin precio (${unpricedCount})`]] as const) : []),
              ["promo", "Promos naranja"],
              ["featured", "Fichas estrella"],
              ["grid", "Cuadrícula Temu"],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setStyleFilter(id)}
              className={`h-8 rounded-full px-3 text-xs font-semibold transition-colors ${
                styleFilter === id
                  ? "bg-[var(--cb-pill)] text-[var(--cb-on-pill)]"
                  : "cb-muted bg-[var(--cb-glass-2)] shadow-[inset_0_0_0_1px_var(--cb-line)] hover:text-[var(--cb-text)]"
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <label className="relative ml-auto min-w-0 flex-[1_1_200px] sm:max-w-[270px]">
          <span className="sr-only">Buscar producto</span>
          <Search size={15} className="cb-faint pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            className="cb-input rounded-full pl-9"
            placeholder="Buscar producto o categoría..."
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
        </label>

        <button
          type="button"
          className="cb-btn cb-btn-ink"
          onClick={() => setEditing({ isNew: true, data: emptyProduct(categories[0] || "Rosas y Madres") })}
        >
          <Plus size={16} /> Añadir producto
        </button>
      </div>

      {/* Products list grid */}
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {visibleItems.map((p) => {
          const styleInfo = DISPLAY_STYLE_META[p.displayStyle];
          const StyleIcon = styleInfo.icon;
          const hidden = p.active === false;
          const retail = minRetailPrice(p);
          return (
            <motion.article
              key={p.id}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              className={`cb-pane flex flex-col gap-3 p-3.5 transition-opacity ${hidden ? "opacity-55" : ""}`}
            >
              <div className="flex gap-3">
                <div className="relative h-20 w-20 flex-none overflow-hidden rounded-2xl bg-[var(--cb-well)]">
                  <img src={p.image} alt={p.name} loading="lazy" className="h-full w-full object-cover" />
                  {p.displayStyle === "promo" && (
                    <span className="absolute bottom-1 left-1 rounded-md bg-[#F75A01] px-1.5 py-0.5 text-[9.5px] font-extrabold text-white shadow">
                      PROMO
                    </span>
                  )}
                  {p.gallery && p.gallery.length > 0 && (
                    <span className="absolute right-1 top-1 inline-flex items-center gap-0.5 rounded-full bg-black/70 px-1.5 py-0.5 text-[9.5px] font-bold text-white">
                      <Camera size={9} /> {1 + p.gallery.length}
                    </span>
                  )}
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="cb-well rounded-full px-2 py-0.5 text-[10.5px] font-semibold">
                      {p.category}
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10.5px] font-bold ${
                        p.displayStyle === "promo"
                          ? "bg-[#F75A01]/15 text-[#c93e00]"
                          : p.displayStyle === "featured"
                            ? "bg-[var(--cb-primary-soft)] text-[var(--cb-primary-ink)]"
                            : "cb-well cb-muted"
                      }`}
                    >
                      <StyleIcon size={11} />
                      {styleInfo.short}
                    </span>
                  </div>

                  <h3 className="mt-1 line-clamp-2 text-[14px] font-bold leading-snug">{p.name}</h3>

                  <div className="mt-1 flex flex-wrap items-baseline gap-x-2 gap-y-0.5 text-xs">
                    {p.pricingMode === "quote" ? (
                      <span className="font-bold text-[#c93e00]">
                        {retail > 0 ? `Cotizable · desde ${cop(retail)}` : "Sin precio · Por cotizar"}
                      </span>
                    ) : (
                      <>
                        <b className="text-[14px]">
                          {p.variants && p.variants.length > 1 ? `Desde ${cop(retail)}` : cop(retail)}
                        </b>
                        {(() => {
                          const w = minWholesaleInfo(p);
                          return w ? (
                            <span className="text-[11px] font-semibold text-[var(--cb-up)]">
                              {w.min}+ desde {cop(w.price)}
                            </span>
                          ) : null;
                        })()}
                      </>
                    )}
                    {p.variants && p.variants.length > 0 && (
                      <span className="cb-well inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold">
                        <Ruler size={10} /> {p.variants.length} tamaños
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {p.pricingMode === "quote" && p.quoteNote && (
                <p className="cb-well cb-muted line-clamp-2 rounded-xl px-2.5 py-1.5 text-[11.5px]">
                  <b>Cotización:</b> {p.quoteNote}
                </p>
              )}

              {(() => {
                const rule = shippingRules[p.id];
                if (!rule) return null;
                const hasCustomOrigin = Boolean(rule.useCustomOrigin && rule.originCity);
                const hasCarrierFilter = Array.isArray(rule.allowedCarriers) && rule.allowedCarriers.length > 0;
                if (!hasCustomOrigin && !hasCarrierFilter && !rule.weightKg) return null;
                return (
                  <div className="cb-well flex flex-wrap items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-[11px]">
                    <MapPin size={12} className="flex-none text-[#F75A01]" />
                    <span className="font-semibold">
                      {hasCustomOrigin
                        ? `Sale de ${rule.originCity}${rule.supplierLabel ? ` (${rule.supplierLabel})` : ""}`
                        : `Sale de ${defaultOriginCity}`}
                    </span>
                    {hasCarrierFilter && (
                      <span className="rounded-full bg-[var(--cb-primary-soft)] px-2 py-px text-[10px] font-bold text-[var(--cb-primary-ink)]">
                        Solo {rule.allowedCarriers!.join(", ")}
                      </span>
                    )}
                    {rule.weightKg ? (
                      <span className="cb-faint text-[10.5px]">· {rule.weightKg} kg/u</span>
                    ) : null}
                  </div>
                );
              })()}

              <div className="mt-auto flex items-center justify-between gap-2 border-t border-[var(--cb-line)] pt-2.5">
                <button
                  type="button"
                  onClick={() => onToggleActive(p.id)}
                  className="cb-muted inline-flex items-center gap-1.5 rounded-full px-2 py-1 text-xs font-semibold hover:bg-[var(--cb-well)] hover:text-[var(--cb-text)]"
                >
                  {hidden ? <EyeOff size={13} /> : <Eye size={13} />}
                  {hidden ? "Oculto" : "Visible"}
                </button>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    className="cb-btn cb-btn-sm"
                    onClick={() => setEditing({ isNew: false, data: p })}
                  >
                    <Pencil size={13} /> Editar
                  </button>
                  <button
                    type="button"
                    aria-label={`Eliminar ${p.name}`}
                    className="cb-btn cb-btn-ghost cb-btn-sm px-2 text-[var(--cb-down)]"
                    onClick={() => {
                      onDeleteProduct(p.id);
                      toast(`Producto "${p.name}" eliminado`);
                    }}
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
            </motion.article>
          );
        })}
      </div>

      {visibleItems.length < filtered.length && (
        <div className="flex justify-center pt-2">
          <button
            type="button"
            className="cb-btn"
            onClick={() => setVisibleLimit((n) => n + 36)}
          >
            Mostrar más productos ({visibleItems.length} de {filtered.length})
          </button>
        </div>
      )}

      {!filtered.length && (
        <div className="cb-pane cb-muted grid place-items-center gap-1.5 py-12 text-center">
          <b className="text-[var(--cb-text)]">No hay productos en este filtro</b>
          <span className="text-xs">Añade un nuevo producto o cambia la categoría seleccionada.</span>
        </div>
      )}

      {/* Product Editor Sliding Drawer */}
      <ProductEditorSheet
        open={!!editing}
        isNew={editing?.isNew ?? true}
        initial={editing?.data ?? null}
        initialShippingRule={editing?.data ? (shippingRules[editing.data.id] ?? null) : null}
        defaultOriginCity={defaultOriginCity}
        defaultOriginDepartment={defaultOriginDepartment}
        categories={categories}
        onClose={() => setEditing(null)}
        onAddCategory={onAddCategory}
        onSave={(prod, notifyCustomers, shippingRule) => {
          const wasNew = Boolean(editing?.isNew);
          onSaveProduct(prod, { isNew: wasNew, notifyCustomers, shippingRule });
          setEditing(null);
          if (!wasNew || !notifyCustomers) {
            toast(wasNew ? `"${prod.name}" añadido a la tienda` : `"${prod.name}" actualizado`);
          }
        }}
      />
    </div>
  );
}

/* ── Product Create / Edit Sliding Sheet ────────────────────────────────── */
function ProductEditorSheet({
  open,
  isNew,
  initial,
  initialShippingRule,
  defaultOriginCity,
  defaultOriginDepartment,
  categories,
  onClose,
  onAddCategory,
  onSave,
}: {
  open: boolean;
  isNew: boolean;
  initial: CatalogProduct | null;
  initialShippingRule: ProductShippingRule | null;
  defaultOriginCity: string;
  defaultOriginDepartment: string;
  categories: string[];
  onClose: () => void;
  onAddCategory: (name: string) => void;
  onSave: (prod: CatalogProduct, notifyCustomers: boolean, shippingRule: ProductShippingRule | null) => void;
}) {
  const [draft, setDraft] = useState<CatalogProduct | null>(initial);
  const [specsText, setSpecsText] = useState("");
  const [quickCat, setQuickCat] = useState("");
  const [uploading, setUploading] = useState(false);
  const [notifyCustomers, setNotifyCustomers] = useState(true);
  const [useCustomOrigin, setUseCustomOrigin] = useState(false);
  const [originDept, setOriginDept] = useState("Bogotá D.C.");
  const [originCity, setOriginCity] = useState("Bogotá");
  const [supplierLabel, setSupplierLabel] = useState("");
  const [allowedCarriers, setAllowedCarriers] = useState<string[]>([]);
  const [unitWeightText, setUnitWeightText] = useState("");
  const [urlInput, setUrlInput] = useState("");
  const [err, setErr] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);
  const galleryRef = useRef<HTMLInputElement>(null);
  const realFileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (initial) {
      setDraft(initial);
      setSpecsText((initial.specifications || []).join("\n"));
      setNotifyCustomers(isNew);
      const r = initialShippingRule;
      setUseCustomOrigin(Boolean(r?.useCustomOrigin && r?.originCity));
      const dept = normalizeDepartmentName(r?.originDepartment || "Bogotá D.C.");
      setOriginDept(dept);
      setOriginCity(normalizeCityForDepartment(dept, r?.originCity || getCapitalForDepartment(dept)));
      setSupplierLabel(r?.supplierLabel || "");
      setAllowedCarriers(Array.isArray(r?.allowedCarriers) ? r.allowedCarriers : []);
      setUnitWeightText(r?.weightKg && r.weightKg > 0 ? String(r.weightKg) : "");
      setUrlInput("");
      setErr("");
      setQuickCat("");
    }
  }, [initial, initialShippingRule, isNew]);

  const MAX_PRODUCT_PHOTOS = 8;

  const getDraftPhotos = (d: CatalogProduct): string[] => {
    const out: string[] = [];
    const seen = new Set<string>();
    const add = (u?: string) => {
      const clean = (u || "").trim();
      if (!clean || seen.has(clean)) return;
      seen.add(clean);
      out.push(clean);
    };
    add(d.image);
    for (const g of d.gallery || []) add(g);
    return out;
  };

  const applyDraftPhotos = (photos: string[]) => {
    setDraft((prev) => {
      if (!prev) return prev;
      const unique = Array.from(new Set(photos.map((u) => u.trim()).filter(Boolean))).slice(0, MAX_PRODUCT_PHOTOS);
      if (unique.length === 0) {
        return { ...prev, image: "/images/logo_pixel_cnc_hd.png", gallery: undefined };
      }
      return {
        ...prev,
        image: unique[0],
        gallery: unique.length > 1 ? unique.slice(1) : undefined,
      };
    });
  };

  const handleUpload = async (file: File | undefined, field: "image" | "realPhoto") => {
    if (!file || !draft) return;
    setUploading(true);
    setErr("");
    try {
      const url = await uploadProductImageSmart(file);
      if (field === "realPhoto") {
        setDraft((prev) => (prev ? { ...prev, realPhoto: url } : prev));
      } else {
        const current = getDraftPhotos(draft);
        const rest = current.slice(1).filter((u) => u !== url);
        applyDraftPhotos([url, ...rest]);
      }
    } catch {
      setErr("No se pudo procesar la imagen. Intenta con otra foto JPG o PNG.");
    } finally {
      setUploading(false);
    }
  };

  const handleUploadMultiPhotos = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0 || !draft) return;
    const current = getDraftPhotos(draft);
    const isDefaultPlaceholder =
      current.length === 1 &&
      (current[0] === "/images/productos/rosa_mama/01_tamanos.jpg" ||
        current[0] === "/images/logo_pixel_cnc_hd.png") &&
      isNew;
    const base = isDefaultPlaceholder ? [] : current;
    const remainingSlots = Math.max(0, MAX_PRODUCT_PHOTOS - base.length);
    if (remainingSlots === 0) {
      setErr(`Máximo ${MAX_PRODUCT_PHOTOS} fotos por producto. Elimina alguna para agregar otra.`);
      return;
    }
    const files = Array.from(fileList).slice(0, remainingSlots);
    setUploading(true);
    setErr("");
    try {
      const uploaded = await Promise.all(files.map((f) => uploadProductImageSmart(f)));
      applyDraftPhotos([...base, ...uploaded]);
    } catch {
      setErr("No se pudieron procesar algunas imágenes. Intenta con JPG, PNG o WebP.");
    } finally {
      setUploading(false);
    }
  };

  const moveDraftPhoto = (idx: number, delta: number) => {
    if (!draft) return;
    const list = getDraftPhotos(draft);
    const nextIdx = idx + delta;
    if (nextIdx < 0 || nextIdx >= list.length) return;
    const copy = [...list];
    const [moved] = copy.splice(idx, 1);
    copy.splice(nextIdx, 0, moved);
    applyDraftPhotos(copy);
  };

  const setDraftCoverPhoto = (idx: number) => {
    if (!draft || idx <= 0) return;
    const list = getDraftPhotos(draft);
    const copy = [...list];
    const [picked] = copy.splice(idx, 1);
    applyDraftPhotos([picked, ...copy]);
  };

  const removeDraftPhoto = (idx: number) => {
    if (!draft) return;
    const list = getDraftPhotos(draft);
    applyDraftPhotos(list.filter((_, i) => i !== idx));
  };

  const handleUploadVariantPhoto = async (variantId: string, file: File | undefined) => {
    if (!file || !draft) return;
    setUploading(true);
    try {
      const url = await uploadProductImageSmart(file);
      setDraft({
        ...draft,
        variants: (draft.variants || []).map((v) => (v.id === variantId ? { ...v, image: url } : v)),
      });
    } catch {
      setErr("No se pudo procesar la foto del tamaño.");
    } finally {
      setUploading(false);
    }
  };

  const addVariant = () => {
    if (!draft) return;
    const list = draft.variants || [];
    const next: ProductVariant = {
      id: `var-${Date.now().toString(36)}-${list.length}`,
      label: list.length === 0 ? "Grande (18 cm)" : list.length === 1 ? "Pequeña (10 cm)" : `Tamaño ${list.length + 1}`,
      price: draft.price,
      wholesalePrice: draft.pricingMode === "wholesale" ? draft.wholesalePrice : undefined,
      minWholesale: draft.pricingMode === "wholesale" ? (draft.minWholesale ?? 6) : undefined,
      image: draft.image,
    };
    setDraft({ ...draft, variants: [...list, next] });
  };

  const updateVariant = (id: string, patch: Partial<ProductVariant>) => {
    if (!draft) return;
    setDraft({
      ...draft,
      variants: (draft.variants || []).map((v) => (v.id === id ? { ...v, ...patch } : v)),
    });
  };

  const removeVariant = (id: string) => {
    if (!draft) return;
    setDraft({
      ...draft,
      variants: (draft.variants || []).filter((v) => v.id !== id),
    });
  };

  const handleSubmit = () => {
    if (!draft) return;
    if (!draft.name.trim()) {
      setErr("Escribe el nombre del producto.");
      return;
    }
    if (draft.price < 0) {
      setErr("El precio debe ser válido.");
      return;
    }
    const specs = specsText
      .split("\n")
      .map((s) => s.trim())
      .filter(Boolean);

    const cleanVariants = (draft.variants || []).filter((v) => v.label.trim());
    const minVarPrice = cleanVariants.length ? Math.min(...cleanVariants.map((v) => v.price)) : draft.price;

    const parsedWeight = Number(unitWeightText.replace(",", "."));
    const cleanWeight = Number.isFinite(parsedWeight) && parsedWeight > 0 ? Math.min(50, parsedWeight) : undefined;
    const cleanCarriers = allowedCarriers.filter(Boolean);
    const resolvedOrigin = useCustomOrigin ? resolveMunicipalityInDepartment(originDept, originCity) : null;

    const nextShippingRule: ProductShippingRule | null =
      useCustomOrigin || cleanCarriers.length > 0 || cleanWeight || supplierLabel.trim()
        ? {
            useCustomOrigin,
            originDepartment: useCustomOrigin ? (resolvedOrigin?.departmentName || originDept) : undefined,
            originCity: useCustomOrigin ? (resolvedOrigin?.name || originCity) : undefined,
            originDane: useCustomOrigin ? resolvedOrigin?.dane8 : undefined,
            allowedCarriers: cleanCarriers.length > 0 ? cleanCarriers : undefined,
            weightKg: cleanWeight,
            supplierLabel: useCustomOrigin && supplierLabel.trim() ? supplierLabel.trim() : undefined,
          }
        : null;

    onSave(
      {
        ...draft,
        name: draft.name.trim(),
        price: minVarPrice,
        variants: cleanVariants.length ? cleanVariants : undefined,
        description: draft.description.trim() || "Corte y grabado láser profesional PIXEL CNC.",
        customQuote: draft.pricingMode === "quote",
        specifications: specs.length ? specs : ["Corte láser de precisión", "Personalizable"],
      },
      isNew && notifyCustomers && draft.active !== false,
      nextShippingRule,
    );
  };

  const toggleAllowedCarrier = (carrierName: string) => {
    setAllowedCarriers((prev) =>
      prev.includes(carrierName) ? prev.filter((c) => c !== carrierName) : [...prev, carrierName],
    );
  };

  return (
    <AnimatePresence>
      {open && draft && (
        <div className="fixed inset-0 z-[80]">
          <motion.div
            className="absolute inset-0 bg-[rgba(14,24,32,.36)] backdrop-blur-[6px] [.cb[data-theme=dark]_&]:bg-black/60"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
          />
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label={isNew ? "Nuevo producto" : "Editar producto"}
            className="cb-float absolute bottom-3 right-3 top-3 flex w-[min(580px,calc(100vw-24px))] flex-col overflow-hidden rounded-[28px] max-sm:inset-0 max-sm:w-full max-sm:rounded-none"
            initial={{ x: "105%" }}
            animate={{ x: 0 }}
            exit={{ x: "105%" }}
            transition={{ duration: 0.45, ease: EXPO }}
          >
            <div className="flex items-center justify-between border-b border-[var(--cb-line)] px-5 py-4">
              <div>
                <h2 className="text-[19px] font-bold tracking-[-0.02em]">
                  {isNew ? "Añadir nuevo producto" : "Editar producto"}
                </h2>
                <p className="cb-faint text-xs">Los cambios aparecen al instante en la tienda del cliente.</p>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Cerrar"
                className="cb-muted grid h-9 w-9 place-items-center rounded-full hover:bg-[var(--cb-well)]"
              >
                <X size={18} />
              </button>
            </div>

            <div className="cb-scroll grid flex-1 content-start gap-5 overflow-y-auto p-5">
              {/* 1. Fotos del producto (Galería múltiple hasta 8 fotos) */}
              <section className="grid gap-3">
                {(() => {
                  const photos = getDraftPhotos(draft);
                  return (
                    <>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <h3 className="text-xs font-bold uppercase tracking-wider cb-muted">
                            1. Fotos del producto ({photos.length}/{MAX_PRODUCT_PHOTOS})
                          </h3>
                          <p className="cb-faint text-[11px]">
                            Puedes seleccionar varias fotos a la vez. La primera es la portada en la tienda.
                          </p>
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          <input
                            ref={galleryRef}
                            type="file"
                            accept="image/*"
                            multiple
                            className="hidden"
                            onChange={(e) => {
                              void handleUploadMultiPhotos(e.target.files);
                              e.target.value = "";
                            }}
                          />
                          <button
                            type="button"
                            className="cb-btn cb-btn-sm cb-btn-ink"
                            onClick={() => galleryRef.current?.click()}
                            disabled={uploading || photos.length >= MAX_PRODUCT_PHOTOS}
                          >
                            <ImagePlus size={14} /> {uploading ? "Subiendo..." : "Subir fotos"}
                          </button>
                          <input
                            ref={realFileRef}
                            type="file"
                            accept="image/*"
                            className="hidden"
                            onChange={(e) => {
                              void handleUpload(e.target.files?.[0], "realPhoto");
                              e.target.value = "";
                            }}
                          />
                          <button
                            type="button"
                            className="cb-btn cb-btn-ghost cb-btn-sm"
                            onClick={() => realFileRef.current?.click()}
                            disabled={uploading}
                          >
                            <Sparkles size={13} /> {draft.realPhoto ? "Cambiar foto real" : "+ Foto real"}
                          </button>
                        </div>
                      </div>

                      {/* Thumbnail gallery grid */}
                      <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
                        {photos.map((url, idx) => (
                          <div
                            key={`${url}-${idx}`}
                            className={`group relative aspect-square overflow-hidden rounded-2xl bg-[var(--cb-well)] ring-1 ${
                              idx === 0 ? "ring-2 ring-[#F75A01]" : "ring-[var(--cb-line-2)]"
                            }`}
                          >
                            <img src={url} alt={`Foto ${idx + 1}`} className="h-full w-full object-cover" />
                            {idx === 0 ? (
                              <span className="absolute left-1.5 top-1.5 rounded-full bg-[#F75A01] px-2 py-0.5 text-[9.5px] font-extrabold text-white shadow">
                                Portada
                              </span>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setDraftCoverPhoto(idx)}
                                title="Usar como foto portada"
                                className="absolute left-1.5 top-1.5 rounded-full bg-black/70 px-2 py-0.5 text-[9.5px] font-bold text-white backdrop-blur-sm hover:bg-[#F75A01]"
                              >
                                Portada
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => removeDraftPhoto(idx)}
                              aria-label={`Eliminar foto ${idx + 1}`}
                              className="absolute right-1.5 top-1.5 grid h-6 w-6 place-items-center rounded-full bg-black/70 text-white hover:bg-red-600"
                            >
                              <X size={12} />
                            </button>
                            {photos.length > 1 && (
                              <div className="absolute inset-x-1.5 bottom-1.5 flex items-center justify-between gap-1">
                                <button
                                  type="button"
                                  disabled={idx === 0}
                                  onClick={() => moveDraftPhoto(idx, -1)}
                                  aria-label="Mover foto a la izquierda"
                                  className="grid h-6 w-6 place-items-center rounded-full bg-black/65 text-white disabled:opacity-30 hover:bg-black"
                                >
                                  <ChevronLeft size={13} />
                                </button>
                                <span className="rounded-full bg-black/60 px-1.5 py-px text-[9.5px] font-bold text-white">
                                  {idx + 1}
                                </span>
                                <button
                                  type="button"
                                  disabled={idx === photos.length - 1}
                                  onClick={() => moveDraftPhoto(idx, 1)}
                                  aria-label="Mover foto a la derecha"
                                  className="grid h-6 w-6 place-items-center rounded-full bg-black/65 text-white disabled:opacity-30 hover:bg-black"
                                >
                                  <ChevronRight size={13} />
                                </button>
                              </div>
                            )}
                          </div>
                        ))}

                        {photos.length < MAX_PRODUCT_PHOTOS && (
                          <button
                            type="button"
                            disabled={uploading}
                            onClick={() => galleryRef.current?.click()}
                            className="cb-well flex aspect-square flex-col items-center justify-center gap-1 rounded-2xl border border-dashed border-[var(--cb-line-2)] text-center text-[11px] font-semibold cb-muted transition hover:border-[#F75A01] hover:text-[#F75A01]"
                          >
                            <Plus size={18} />
                            <span>{uploading ? "Subiendo..." : "Añadir fotos"}</span>
                          </button>
                        )}
                      </div>

                      {/* Optional paste URL + replace cover */}
                      <div className="flex flex-wrap items-center gap-1.5">
                        <input
                          ref={fileRef}
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={(e) => {
                            void handleUpload(e.target.files?.[0], "image");
                            e.target.value = "";
                          }}
                        />
                        <input
                          className="cb-input h-9 flex-1 text-xs"
                          placeholder="O pega URL de otra foto y pulsa +"
                          value={urlInput}
                          onChange={(e) => setUrlInput(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter" && urlInput.trim()) {
                              e.preventDefault();
                              applyDraftPhotos([...photos, urlInput.trim()]);
                              setUrlInput("");
                            }
                          }}
                        />
                        <button
                          type="button"
                          disabled={!urlInput.trim() || photos.length >= MAX_PRODUCT_PHOTOS}
                          onClick={() => {
                            if (!urlInput.trim()) return;
                            applyDraftPhotos([...photos, urlInput.trim()]);
                            setUrlInput("");
                          }}
                          className="cb-btn cb-btn-sm px-3"
                          title="Agregar foto por URL"
                        >
                          <Plus size={14} /> Añadir URL
                        </button>
                      </div>

                      {draft.realPhoto && (
                        <div className="cb-well flex items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-xs">
                          <div className="flex items-center gap-2 min-w-0">
                            <img src={draft.realPhoto} alt="Foto real" className="h-9 w-9 rounded-lg object-cover" />
                            <span className="truncate font-semibold">Foto real sin editar activa</span>
                          </div>
                          <button
                            type="button"
                            onClick={() => setDraft({ ...draft, realPhoto: undefined })}
                            className="cb-muted text-[11px] font-bold hover:text-[var(--cb-down)]"
                          >
                            Quitar
                          </button>
                        </div>
                      )}
                    </>
                  );
                })()}
              </section>

              {/* 2. Información y Categoría */}
              <section className="grid gap-3 border-t border-[var(--cb-line)] pt-4">
                <h3 className="text-xs font-bold uppercase tracking-wider cb-muted">2. Datos básicos y categoría</h3>
                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="grid gap-1 sm:col-span-2">
                    <span className="cb-muted text-xs font-semibold">Nombre del producto *</span>
                    <input
                      className="cb-input"
                      placeholder="Ej: Rosa en Madera Grande (18 cm)"
                      value={draft.name}
                      onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                    />
                  </label>

                  <label className="grid gap-1">
                    <span className="cb-muted text-xs font-semibold">Categoría</span>
                    <select
                      className="cb-input"
                      value={draft.category}
                      onChange={(e) => setDraft({ ...draft, category: e.target.value })}
                    >
                      {categories.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </label>

                  <div className="grid gap-1">
                    <span className="cb-muted text-xs font-semibold">¿Crear categoría nueva?</span>
                    <div className="flex gap-1.5">
                      <input
                        className="cb-input h-10 text-xs"
                        placeholder="Ej: Trofeos"
                        value={quickCat}
                        onChange={(e) => setQuickCat(e.target.value)}
                      />
                      <button
                        type="button"
                        className="cb-btn px-3"
                        onClick={() => {
                          const c = quickCat.trim();
                          if (!c) return;
                          onAddCategory(c);
                          setDraft({ ...draft, category: c });
                          setQuickCat("");
                        }}
                      >
                        <Plus size={14} />
                      </button>
                    </div>
                  </div>

                  <label className="grid gap-1 sm:col-span-2">
                    <span className="cb-muted text-xs font-semibold">Descripción corta</span>
                    <textarea
                      rows={2}
                      className="cb-input h-auto py-2.5 text-[13px]"
                      placeholder="Explica brevemente el material, acabado o uso ideal..."
                      value={draft.description}
                      onChange={(e) => setDraft({ ...draft, description: e.target.value })}
                    />
                  </label>

                  <label className="grid gap-1">
                    <span className="cb-muted text-xs font-semibold">Medidas / Tamaño</span>
                    <input
                      className="cb-input h-9 text-xs"
                      placeholder="Ej: 18 cm / A medida"
                      value={draft.dimensions || ""}
                      onChange={(e) => setDraft({ ...draft, dimensions: e.target.value })}
                    />
                  </label>

                  <label className="grid gap-1">
                    <span className="cb-muted text-xs font-semibold">Etiqueta destacada</span>
                    <input
                      className="cb-input h-9 text-xs"
                      placeholder="Ej: Más vendido, Promo 6+, Nuevo"
                      value={draft.badge || ""}
                      onChange={(e) => setDraft({ ...draft, badge: e.target.value })}
                    />
                  </label>
                </div>
              </section>

              {/* 3. Cómo y dónde se muestra en la tienda (Selector de Tarjeta!) */}
              <section className="grid gap-2.5 border-t border-[var(--cb-line)] pt-4">
                <div>
                  <h3 className="text-xs font-bold uppercase tracking-wider cb-muted">
                    3. Diseño y ubicación en la tienda cliente
                  </h3>
                  <p className="cb-faint text-[11.5px]">
                    Elige qué formato de tarjeta usar para destacar o promocionar este producto.
                  </p>
                </div>
                <div className="grid gap-2 sm:grid-cols-3">
                  {(["grid", "promo", "featured"] as DisplayStyle[]).map((style) => {
                    const meta = DISPLAY_STYLE_META[style];
                    const Icon = meta.icon;
                    const selected = draft.displayStyle === style;
                    return (
                      <button
                        key={style}
                        type="button"
                        onClick={() => setDraft({ ...draft, displayStyle: style })}
                        className={`flex flex-col items-start gap-1.5 rounded-2xl p-3 text-left transition-all ${
                          selected
                            ? style === "promo"
                              ? "bg-gradient-to-br from-[#ff6a14] to-[#d94600] text-white shadow-md"
                              : "bg-[var(--cb-pill)] text-[var(--cb-on-pill)] shadow-sm"
                            : "cb-well hover:bg-[var(--cb-glass-3)]"
                        }`}
                      >
                        <div className="flex w-full items-center justify-between">
                          <Icon size={16} />
                          {selected && <Check size={14} strokeWidth={2.8} />}
                        </div>
                        <b className="text-[13px] font-bold leading-tight">{meta.label}</b>
                        <span className={`text-[11px] leading-snug ${selected ? "opacity-90" : "cb-faint"}`}>
                          {meta.desc}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </section>

              {/* 4. Precios y cómo se cotiza */}
              <section className="grid gap-3 border-t border-[var(--cb-line)] pt-4">
                <h3 className="text-xs font-bold uppercase tracking-wider cb-muted">4. Precios y cotización (COP)</h3>
                <div className="grid grid-cols-3 gap-2">
                  {(["fixed", "wholesale", "quote"] as PricingMode[]).map((mode) => {
                    const active = draft.pricingMode === mode;
                    return (
                      <button
                        key={mode}
                        type="button"
                        onClick={() => setDraft({ ...draft, pricingMode: mode, customQuote: mode === "quote" })}
                        className={`rounded-2xl p-2.5 text-left transition-all ${
                          active
                            ? "bg-[var(--cb-pill)] text-[var(--cb-on-pill)]"
                            : "cb-well hover:bg-[var(--cb-glass-3)]"
                        }`}
                      >
                        <b className="block text-xs font-bold">{PRICING_MODE_META[mode].label}</b>
                        <span className={`block mt-0.5 text-[10.5px] leading-tight ${active ? "opacity-80" : "cb-faint"}`}>
                          {PRICING_MODE_META[mode].desc}
                        </span>
                      </button>
                    );
                  })}
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="grid gap-1">
                    <span className="cb-muted text-xs font-semibold">
                      {draft.pricingMode === "quote" ? "Precio base referencial (Desde COP)" : "Precio detal (COP) *"}
                    </span>
                    <input
                      type="number"
                      step={500}
                      min={0}
                      className="cb-input"
                      value={draft.price}
                      onChange={(e) => setDraft({ ...draft, price: Math.max(0, Number(e.target.value) || 0) })}
                    />
                  </label>

                  <label className="grid gap-1">
                    <span className="cb-muted text-xs font-semibold">Precio tachado anterior (Opcional)</span>
                    <input
                      type="number"
                      step={500}
                      min={0}
                      className="cb-input"
                      placeholder="Ej: 12500 (para mostrar % oferta)"
                      value={draft.originalPrice || ""}
                      onChange={(e) =>
                        setDraft({ ...draft, originalPrice: e.target.value ? Number(e.target.value) : undefined })
                      }
                    />
                  </label>

                  {draft.pricingMode === "wholesale" && (
                    <>
                      <label className="grid gap-1">
                        <span className="cb-muted text-xs font-semibold">Precio mayorista (COP)</span>
                        <input
                          type="number"
                          step={500}
                          min={0}
                          className="cb-input"
                          value={draft.wholesalePrice ?? ""}
                          onChange={(e) =>
                            setDraft({ ...draft, wholesalePrice: Number(e.target.value) || 0 })
                          }
                        />
                      </label>
                      <label className="grid gap-1">
                        <span className="cb-muted text-xs font-semibold">A partir de cuántas unidades</span>
                        <input
                          type="number"
                          min={2}
                          className="cb-input"
                          value={draft.minWholesale ?? 6}
                          onChange={(e) =>
                            setDraft({ ...draft, minWholesale: Math.max(2, Number(e.target.value) || 6) })
                          }
                        />
                      </label>
                    </>
                  )}

                  {draft.pricingMode === "quote" && (
                    <label className="grid gap-1 sm:col-span-2">
                      <span className="cb-muted text-xs font-semibold">¿Cómo se cotiza este producto?</span>
                      <textarea
                        rows={2}
                        className="cb-input h-auto py-2 text-xs"
                        placeholder="Ej: Se cotiza según medidas en cm, cantidad de letras, material y colores..."
                        value={draft.quoteNote || ""}
                        onChange={(e) => setDraft({ ...draft, quoteNote: e.target.value })}
                      />
                    </label>
                  )}
                </div>
              </section>

              {/* 5. Tamaños / Variantes con foto propia (opcional) */}
              <section className="grid gap-3 border-t border-[var(--cb-line)] pt-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-xs font-bold uppercase tracking-wider cb-muted">
                      5. Tamaños o presentaciones (con foto propia)
                    </h3>
                    <p className="cb-faint text-[11.5px]">
                      Úsalo si este producto viene en varios tamaños (ej. 10 cm y 18 cm) con precios o fotos distintas.
                    </p>
                  </div>
                  <button type="button" className="cb-btn cb-btn-sm" onClick={addVariant}>
                    <Plus size={14} /> Añadir tamaño
                  </button>
                </div>

                {(draft.variants || []).length > 0 && (
                  <div className="grid gap-2.5">
                    {(draft.variants || []).map((v, idx) => (
                      <div key={v.id} className="cb-well grid gap-2.5 rounded-2xl p-3">
                        <div className="flex items-center gap-2.5">
                          <label className="relative h-14 w-14 flex-none cursor-pointer overflow-hidden rounded-xl bg-black/5 ring-1 ring-[var(--cb-line-2)]">
                            <img
                              src={v.image || draft.image}
                              alt={v.label}
                              className="h-full w-full object-cover"
                            />
                            <span
                              title="Cambiar foto de este tamaño"
                              className="absolute inset-0 grid place-items-center bg-black/35 text-white opacity-0 transition hover:opacity-100"
                            >
                              <Camera size={14} />
                            </span>
                            <input
                              type="file"
                              accept="image/*"
                              className="hidden"
                              onChange={(e) => handleUploadVariantPhoto(v.id, e.target.files?.[0])}
                            />
                          </label>

                          <div className="min-w-0 flex-1 grid gap-1.5 sm:grid-cols-2">
                            <input
                              className="cb-input h-9 text-xs font-semibold"
                              placeholder={`Nombre tamaño ${idx + 1} (Ej: Grande 18 cm)`}
                              value={v.label}
                              onChange={(e) => updateVariant(v.id, { label: e.target.value })}
                            />
                            <div className="flex items-center gap-1.5">
                              <input
                                type="number"
                                step={500}
                                min={0}
                                className="cb-input h-9 text-xs font-semibold"
                                placeholder="Precio detal COP"
                                value={v.price}
                                onChange={(e) =>
                                  updateVariant(v.id, { price: Math.max(0, Number(e.target.value) || 0) })
                                }
                              />
                              <button
                                type="button"
                                aria-label="Eliminar tamaño"
                                onClick={() => removeVariant(v.id)}
                                className="cb-btn cb-btn-ghost cb-btn-sm px-2 text-[var(--cb-down)]"
                              >
                                <Trash2 size={14} />
                              </button>
                            </div>
                          </div>
                        </div>

                        <div className="grid gap-2 sm:grid-cols-3">
                          {draft.pricingMode === "wholesale" && (
                            <>
                              <label className="grid gap-0.5">
                                <span className="cb-faint text-[10.5px] font-semibold">Mayorista (COP)</span>
                                <input
                                  type="number"
                                  step={500}
                                  min={0}
                                  className="cb-input h-8 text-xs"
                                  value={v.wholesalePrice ?? ""}
                                  onChange={(e) =>
                                    updateVariant(v.id, { wholesalePrice: Number(e.target.value) || 0 })
                                  }
                                />
                              </label>
                              <label className="grid gap-0.5">
                                <span className="cb-faint text-[10.5px] font-semibold">Mín. mayorista</span>
                                <input
                                  type="number"
                                  min={2}
                                  className="cb-input h-8 text-xs"
                                  value={v.minWholesale ?? 6}
                                  onChange={(e) =>
                                    updateVariant(v.id, { minWholesale: Math.max(2, Number(e.target.value) || 6) })
                                  }
                                />
                              </label>
                            </>
                          )}
                          <div className={`grid gap-0.5 ${draft.pricingMode === "wholesale" ? "" : "sm:col-span-3"}`}>
                            <span className="cb-faint text-[10.5px] font-semibold">Foto de este tamaño</span>
                            <label className="cb-btn cb-btn-sm h-8 w-full cursor-pointer text-[11px]">
                              <Camera size={12} /> Subir foto tamaño
                              <input
                                type="file"
                                accept="image/*"
                                className="hidden"
                                onChange={(e) => handleUploadVariantPhoto(v.id, e.target.files?.[0])}
                              />
                            </label>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>

              {/* 6. Personalización y Especificaciones */}
              <section className="grid gap-3 border-t border-[var(--cb-line)] pt-4">
                <h3 className="text-xs font-bold uppercase tracking-wider cb-muted">6. Personalización del cliente</h3>
                <div className="flex flex-wrap gap-4">
                  <label className="flex cursor-pointer items-center gap-2 text-xs font-semibold">
                    <input
                      type="checkbox"
                      checked={!!draft.allowCustomText}
                      onChange={(e) => setDraft({ ...draft, allowCustomText: e.target.checked })}
                      className="h-4 w-4 accent-[var(--cb-primary)]"
                    />
                    Permitir frase / nombre grabado
                  </label>
                  <label className="flex cursor-pointer items-center gap-2 text-xs font-semibold">
                    <input
                      type="checkbox"
                      checked={!!draft.allowPhotoRef}
                      onChange={(e) => setDraft({ ...draft, allowPhotoRef: e.target.checked })}
                      className="h-4 w-4 accent-[var(--cb-primary)]"
                    />
                    Cliente puede enviar foto/logo
                  </label>
                </div>

                {draft.allowCustomText && (
                  <label className="grid gap-1">
                    <span className="cb-muted text-xs font-semibold">Pregunta para el cliente</span>
                    <input
                      className="cb-input h-9 text-xs"
                      placeholder="Ej: Escribe el nombre en el corazón"
                      value={draft.customTextLabel || ""}
                      onChange={(e) => setDraft({ ...draft, customTextLabel: e.target.value })}
                    />
                  </label>
                )}

                <label className="grid gap-1">
                  <span className="cb-muted text-xs font-semibold">
                    Especificaciones / puntos clave (1 por línea — visibles en Ficha Estrella y Detalle)
                  </span>
                  <textarea
                    rows={3}
                    className="cb-input h-auto py-2 text-xs"
                    placeholder={"Corte láser en MDF 3 mm\nBase incluida\nEnvíos a todo Colombia"}
                    value={specsText}
                    onChange={(e) => setSpecsText(e.target.value)}
                  />
                </label>
              </section>

              {/* 7. Origen de envío y transportadoras del proveedor (100% PRIVADO) */}
              <section className="grid gap-3 border-t border-[var(--cb-line)] pt-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider cb-muted">
                      <Truck size={13} /> 7. Origen de envío y proveedor
                    </h3>
                    <p className="cb-faint text-[11.5px]">
                      Define desde qué municipio sale este producto y qué transportadoras acepta su proveedor.
                    </p>
                  </div>
                  <span className="inline-flex items-center gap-1 rounded-full bg-[var(--cb-up-soft)] px-2.5 py-0.5 text-[10.5px] font-bold text-[var(--cb-up)]">
                    <Lock size={10} /> Privado · invisible al cliente
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setUseCustomOrigin(false)}
                    className={`rounded-2xl p-2.5 text-left transition-all ${
                      !useCustomOrigin
                        ? "bg-[var(--cb-pill)] text-[var(--cb-on-pill)]"
                        : "cb-well hover:bg-[var(--cb-glass-3)]"
                    }`}
                  >
                    <b className="block text-xs font-bold">Taller principal</b>
                    <span className={`block mt-0.5 text-[10.5px] ${!useCustomOrigin ? "opacity-80" : "cb-faint"}`}>
                      {defaultOriginCity}, {defaultOriginDepartment}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setUseCustomOrigin(true)}
                    className={`rounded-2xl p-2.5 text-left transition-all ${
                      useCustomOrigin
                        ? "bg-[var(--cb-pill)] text-[var(--cb-on-pill)]"
                        : "cb-well hover:bg-[var(--cb-glass-3)]"
                    }`}
                  >
                    <b className="block text-xs font-bold">Otro proveedor / ciudad</b>
                    <span className={`block mt-0.5 text-[10.5px] ${useCustomOrigin ? "opacity-80" : "cb-faint"}`}>
                      Ej: Proveedor en Bogotá u otro municipio
                    </span>
                  </button>
                </div>

                {useCustomOrigin && (
                  <div className="cb-well grid gap-2.5 rounded-2xl p-3 sm:grid-cols-2">
                    <label className="grid gap-1">
                      <span className="cb-muted text-xs font-semibold">Departamento de salida</span>
                      <select
                        className="cb-input h-9 text-xs"
                        value={normalizeDepartmentName(originDept)}
                        onChange={(e) => {
                          const nextDept = e.target.value;
                          setOriginDept(nextDept);
                          setOriginCity(getCapitalForDepartment(nextDept));
                        }}
                      >
                        {COLOMBIA_DEPARTMENTS.map((d) => (
                          <option key={d.code} value={d.name}>
                            {d.name}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="grid gap-1">
                      <span className="cb-muted text-xs font-semibold">Municipio de salida</span>
                      <select
                        className="cb-input h-9 text-xs"
                        value={normalizeCityForDepartment(originDept, originCity)}
                        onChange={(e) => setOriginCity(e.target.value)}
                      >
                        {getCitiesForDepartment(originDept).map((c) => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="grid gap-1 sm:col-span-2">
                      <span className="cb-muted text-xs font-semibold">Referencia interna de proveedor (opcional)</span>
                      <input
                        className="cb-input h-9 text-xs"
                        placeholder="Ej: Proveedor perfumes Bogotá (solo visible para ti)"
                        value={supplierLabel}
                        onChange={(e) => setSupplierLabel(e.target.value)}
                      />
                    </label>
                  </div>
                )}

                <div className="grid gap-1.5">
                  <span className="cb-muted text-xs font-semibold">
                    Transportadoras habilitadas para este producto
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={() => setAllowedCarriers([])}
                      className={`h-8 rounded-full px-3 text-xs font-semibold transition-colors ${
                        allowedCarriers.length === 0
                          ? "bg-[var(--cb-pill)] text-[var(--cb-on-pill)]"
                          : "cb-well cb-muted hover:text-[var(--cb-text)]"
                      }`}
                    >
                      Todas disponibles
                    </button>
                    {NATIONAL_CARRIER_OPTIONS.map((cName) => {
                      const active = allowedCarriers.includes(cName);
                      return (
                        <button
                          key={cName}
                          type="button"
                          onClick={() => toggleAllowedCarrier(cName)}
                          className={`inline-flex h-8 items-center gap-1 rounded-full px-3 text-xs font-semibold transition-colors ${
                            active
                              ? "bg-[#F75A01] text-white shadow-sm"
                              : "cb-well cb-muted hover:text-[var(--cb-text)]"
                          }`}
                        >
                          {active && <Check size={12} strokeWidth={2.8} />}
                          {cName}
                        </button>
                      );
                    })}
                  </div>
                  <p className="cb-faint text-[11px]">
                    {allowedCarriers.length === 0
                      ? "El cliente verá todas las transportadoras con cobertura (ordenadas de menor a mayor precio)."
                      : `Solo se cotizará y mostrará: ${allowedCarriers.join(", ")}.`}
                  </p>
                </div>

                <label className="grid gap-1 sm:max-w-[240px]">
                  <span className="cb-muted text-xs font-semibold">Peso aproximado por unidad (kg, opcional)</span>
                  <input
                    type="number"
                    step="0.1"
                    min="0.1"
                    max="50"
                    className="cb-input h-9 text-xs"
                    placeholder="Automático (ej: 0.4 para perfume)"
                    value={unitWeightText}
                    onChange={(e) => setUnitWeightText(e.target.value)}
                  />
                </label>
              </section>

              {isNew && (
                <FeatureHintTooltip
                  badge="Push"
                  title="Aviso automático a tus clientes"
                  description="Envía una notificación nativa en celular y PC a todos los clientes que activaron alertas cuando realizaron un pedido."
                  side="top"
                >
                  <label className="cb-well flex cursor-pointer items-start gap-2.5 rounded-2xl p-3.5 text-xs">
                    <input
                      type="checkbox"
                      checked={notifyCustomers}
                      onChange={(e) => setNotifyCustomers(e.target.checked)}
                      className="mt-0.5 h-4 w-4 accent-[var(--cb-primary)]"
                    />
                    <span>
                      <b className="inline-flex items-center gap-1.5 text-[13px] font-bold">
                        <BellRing size={14} className="text-[var(--cb-up)]" /> Notificar por Push a clientes al publicar
                      </b>
                      <small className="cb-faint mt-0.5 block text-[11.5px]">
                        Envía una alerta automática a todos los clientes que activaron notificaciones al realizar un pedido.
                      </small>
                    </span>
                  </label>
                </FeatureHintTooltip>
              )}

              {err && (
                <p className="rounded-2xl bg-[var(--cb-down-soft)] px-3.5 py-2.5 text-xs font-semibold text-[var(--cb-down)]">
                  {err}
                </p>
              )}
            </div>

            <div className="flex items-center justify-end gap-2 border-t border-[var(--cb-line)] px-5 py-3.5">
              <button type="button" className="cb-btn cb-btn-ghost" onClick={onClose}>
                Cancelar
              </button>
              <button type="button" className="cb-btn cb-btn-ink" onClick={handleSubmit}>
                <Check size={15} /> {isNew ? "Publicar en tienda" : "Guardar cambios"}
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
