"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  Check,
  ChevronRight,
  Flame,
  Home,
  Search,
  ShieldCheck,
  ShoppingCart,
  SlidersHorizontal,
  Sparkles,
  Star,
  Truck,
  X,
} from "lucide-react";
import {
  CATALOG_PRODUCTS,
  DEFAULT_CATEGORIES,
  DEFAULT_SENDER,
  cop,
  minRetailPrice,
  minWholesaleInfo,
  unitPriceFor,
  type CatalogProduct,
  type ProductVariant,
  type SenderConfig,
} from "@/lib/pixel-cnc-data";
import { STORE_EVENT, STORE_KEY, loadPixelStore } from "@/lib/store-sync";
import { fetchPublicStorefrontFromCloud } from "@/lib/supabase-api";
import { OrderItemCard } from "@/components/ui/item-card";
import { ProductCard } from "@/components/ui/product-card-1";
import ProductList, { type ProductItem } from "@/components/ui/shadcn-studio-product-list-01";
import { ProductDetailSheet } from "@/components/store/product-detail-sheet";
import { CartCheckoutSheet, type CartItem } from "@/components/store/cart-checkout-sheet";
import { CustomQuoteSheet } from "@/components/store/custom-quote-sheet";

type QuickFilter = "all" | "wholesale" | "quote" | "cheap" | "liked";

const BATCH_SIZE = 10;
const norm = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();

export function PixelStorefront() {
  const [products, setProducts] = useState<CatalogProduct[]>(CATALOG_PRODUCTS);
  const [categories, setCategories] = useState<string[]>(DEFAULT_CATEGORIES);
  const [sender, setSender] = useState<SenderConfig>(DEFAULT_SENDER);

  const [activeCategory, setActiveCategory] = useState<string>("Todo");
  const [quickFilter, setQuickFilter] = useState<QuickFilter>("all");
  const [search, setSearch] = useState("");
  const [likedIds, setLikedIds] = useState<Record<string, boolean>>({});
  const [visibleCount, setVisibleCount] = useState(BATCH_SIZE);

  const [cart, setCart] = useState<CartItem[]>([]);
  const [cartOpen, setCartOpen] = useState(false);
  const [customQuoteOpen, setCustomQuoteOpen] = useState(false);
  const [inspectProduct, setInspectProduct] = useState<CatalogProduct | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const sentinelRef = useRef<HTMLDivElement>(null);
  const promosRef = useRef<HTMLElement>(null);
  const logoTapsRef = useRef<number[]>([]);

  /* Acceso oculto por teclado en PC (Ctrl+Shift+A o Alt+Shift+A) — 0 botones visibles en la tienda */
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.altKey) && e.shiftKey && e.key.toLowerCase() === "a") {
        e.preventDefault();
        window.location.href = "/admin/";
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const handleBrandLogoTap = () => {
    const now = Date.now();
    const recent = [...logoTapsRef.current.filter((t) => now - t < 2400), now];
    logoTapsRef.current = recent;
    if (recent.length >= 5) {
      logoTapsRef.current = [];
      window.location.href = "/admin/";
      return;
    }
    setActiveCategory("Todo");
    setQuickFilter("all");
    setSearch("");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  /* Live sync with Supabase cloud + local fallback */
  useEffect(() => {
    const hydrateLocal = () => {
      const s = loadPixelStore();
      setProducts(s.products);
      setCategories(s.categories);
      setSender(s.sender);
    };
    hydrateLocal();

    let active = true;
    fetchPublicStorefrontFromCloud().then((cloud) => {
      if (!active || !cloud) return;
      setProducts(cloud.products);
      setCategories(cloud.categories);
      setSender(cloud.sender);
    });

    const onStorage = (e: StorageEvent) => {
      if (e.key === STORE_KEY) hydrateLocal();
    };
    window.addEventListener("storage", onStorage);
    window.addEventListener(STORE_EVENT, hydrateLocal);
    return () => {
      active = false;
      window.removeEventListener("storage", onStorage);
      window.removeEventListener(STORE_EVENT, hydrateLocal);
    };
  }, []);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    window.setTimeout(() => {
      setToastMsg((cur) => (cur === msg ? null : cur));
    }, 2200);
  }, []);

  const visibleCatalog = useMemo(() => products.filter((p) => p.active !== false), [products]);

  /* Products filtered by category, accent-insensitive search & quick pills */
  const filteredProducts = useMemo(() => {
    const q = norm(search.trim());
    let list = visibleCatalog.filter((p) => {
      // When typing a search query, search across ALL categories so nothing is hidden
      if (!q && activeCategory !== "Todo" && p.category !== activeCategory) return false;
      if (q) {
        const haystack = norm(
          [
            p.name,
            p.category,
            p.description,
            p.badge || "",
            p.material || "",
            p.dimensions || "",
            ...(p.specifications || []),
            ...(p.variants || []).map((v) => `${v.label} ${v.dimensions || ""}`),
          ].join(" "),
        );
        const words = q.split(/\s+/).filter(Boolean);
        if (!words.every((w) => haystack.includes(w))) return false;
      }
      if (quickFilter === "wholesale" && p.pricingMode !== "wholesale") return false;
      if (quickFilter === "quote" && p.pricingMode !== "quote") return false;
      if (quickFilter === "liked" && !likedIds[p.id]) return false;
      return true;
    });
    if (quickFilter === "cheap") {
      list = [...list].sort((a, b) => minRetailPrice(a) - minRetailPrice(b));
    }
    return list;
  }, [visibleCatalog, activeCategory, search, quickFilter, likedIds]);

  /* Promo & Featured spotlight products chosen in Admin */
  const promoProducts = useMemo(
    () =>
      visibleCatalog.filter(
        (p) =>
          p.displayStyle === "promo" &&
          (activeCategory === "Todo" || p.category === activeCategory) &&
          !search.trim() &&
          quickFilter === "all",
      ),
    [visibleCatalog, activeCategory, search, quickFilter],
  );

  const featuredProducts = useMemo(
    () =>
      visibleCatalog.filter(
        (p) =>
          p.displayStyle === "featured" &&
          (activeCategory === "Todo" || p.category === activeCategory) &&
          !search.trim() &&
          quickFilter === "all",
      ),
    [visibleCatalog, activeCategory, search, quickFilter],
  );

  /* Infinite-scroll batch observer */
  useEffect(() => {
    setVisibleCount(BATCH_SIZE);
  }, [activeCategory, quickFilter, search]);

  useEffect(() => {
    const el = sentinelRef.current;
    if (!el) return;
    const io = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setVisibleCount((prev) => Math.min(filteredProducts.length, prev + BATCH_SIZE));
        }
      },
      { rootMargin: "220px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [filteredProducts.length]);

  /* Cart helpers (variant-aware!) */
  const addToCart = useCallback(
    (product: CatalogProduct, qty = 1, customNote = "", variant?: ProductVariant) => {
      const vId = variant?.id ?? "";
      const key = `${product.id}::${vId}::${customNote}`;
      setCart((prev) => {
        const idx = prev.findIndex((i) => i.key === key);
        if (idx >= 0) {
          return prev.map((item, i) => (i === idx ? { ...item, qty: item.qty + qty } : item));
        }
        return [...prev, { key, product, variant, qty, customNote }];
      });
      const label = variant ? `${product.name.slice(0, 24)} (${variant.label})` : product.name.slice(0, 32);
      showToast(`Añadido: ${label}`);
    },
    [showToast],
  );

  const setProductCartQty = useCallback(
    (product: CatalogProduct, nextQty: number) => {
      // If product has multiple sizes and user taps + from 0, open size picker so they pick the exact size!
      const currentTotal = cart.filter((i) => i.product.id === product.id).reduce((s, i) => s + i.qty, 0);
      if (product.variants && product.variants.length > 1 && currentTotal === 0 && nextQty > 0) {
        setInspectProduct(product);
        return;
      }
      const defaultVar = product.variants?.[0];
      const key = `${product.id}::${defaultVar?.id ?? ""}::`;
      setCart((prev) => {
        const existing = prev.find((i) => i.product.id === product.id);
        if (nextQty <= 0) {
          return prev.filter((i) => i.product.id !== product.id);
        }
        if (existing) {
          return prev.map((i) => (i.key === existing.key ? { ...i, qty: nextQty } : i));
        }
        return [...prev, { key, product, variant: defaultVar, qty: nextQty, customNote: "" }];
      });
    },
    [cart],
  );

  const cartQtyById = useMemo(() => {
    const map: Record<string, number> = {};
    cart.forEach((it) => {
      map[it.product.id] = (map[it.product.id] ?? 0) + it.qty;
    });
    return map;
  }, [cart]);

  const totalItems = cart.reduce((s, it) => s + it.qty, 0);
  const totalCop = cart.reduce((s, it) => s + unitPriceFor(it.product, it.qty, it.variant) * it.qty, 0);
  const likedCount = Object.values(likedIds).filter(Boolean).length;

  /* Map CatalogProduct -> ProductList item */
  const gridItems: ProductItem[] = useMemo(
    () =>
      filteredProducts.slice(0, visibleCount).map((p) => {
        const hasMultiple = (p.variants?.length ?? 0) > 1;
        const lowestPrice = minRetailPrice(p);
        const wInfo = minWholesaleInfo(p);
        return {
          id: p.id,
          image: p.image,
          imgAlt: p.name,
          name: p.name,
          price: lowestPrice,
          pricePrefix: hasMultiple && p.pricingMode !== "quote" ? "Desde" : undefined,
          originalPrice: hasMultiple ? undefined : p.originalPrice,
          isQuote: p.pricingMode === "quote",
          wholesaleLabel: wInfo ? `${wInfo.min}+ desde ${cop(wInfo.price)}` : undefined,
          soldText: p.soldCount ? `${p.soldCount}+ vendidos` : undefined,
          saleTag: p.badge,
          hasRealPhoto: !!p.realPhoto,
          photoCount: 1 + (p.gallery?.length || 0) + (p.realPhoto ? 1 : 0),
          badges: [
            hasMultiple ? `${p.variants!.length} tamaños` : p.category,
            p.allowCustomText ? "Personalizable" : p.dimensions || p.material || "Envío nacional",
          ],
        };
      }),
    [filteredProducts, visibleCount],
  );

  const toggleLike = (id: string) => {
    setLikedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const openCart = () => {
    setToastMsg(null);
    setCartOpen(true);
  };

  return (
    <div className="min-h-[100dvh] w-full overflow-x-clip bg-[#f4f4f5] text-[#14171a] pb-[136px] sm:pb-14">
      {/* ── Sticky Mobile-First Temu Header (ZERO Admin links!) ─────────── */}
      <header className="sticky top-0 z-40 bg-white/95 shadow-[0_2px_14px_-6px_rgba(0,0,0,0.12)] backdrop-blur-md">
        <div className="bg-gradient-to-r from-[#ff6a14] via-[#F75A01] to-[#d94600] px-3 py-2.5 sm:px-5">
          <div className="mx-auto flex max-w-6xl items-center gap-2.5 sm:gap-3.5">
            {/* Brand logo (1 tap resets catalog; 5 rapid taps opens private /admin/ inside installed PWA) */}
            <button
              type="button"
              onClick={handleBrandLogoTap}
              className="flex flex-none items-center gap-2 cursor-pointer"
            >
              <span className="grid h-9 w-9 place-items-center rounded-xl bg-[#151515] p-1.5 shadow-sm ring-1 ring-white/20">
                <img src="/images/logo_pixel_cnc.svg" alt={sender.storeName} className="h-full w-full object-contain" />
              </span>
              <span className="hidden text-left leading-none text-white sm:block">
                <b className="block text-[15px] font-extrabold tracking-tight">{sender.storeName}</b>
                <small className="text-[10.5px] font-semibold text-white/85">Corte Láser &amp; CNC</small>
              </span>
            </button>

            {/* Instant Search Pill */}
            <label className="relative flex-1">
              <span className="sr-only">Buscar productos</span>
              <Search
                size={16}
                className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[#63676c]"
              />
              <input
                type="text"
                inputMode="search"
                enterKeyHint="search"
                autoComplete="off"
                value={search}
                onChange={(e) => {
                  const val = e.target.value;
                  setSearch(val);
                  if (val.trim() && activeCategory !== "Todo") setActiveCategory("Todo");
                }}
                placeholder="Buscar rosas, llaveros, letreros, cartulina..."
                className="h-10 w-full rounded-full bg-white pl-10 pr-10 text-[13.5px] font-medium text-[#14171a] shadow-inner outline-none placeholder:text-[#85888e] focus:ring-2 focus:ring-black/15"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch("")}
                  aria-label="Limpiar búsqueda"
                  className="absolute right-2.5 top-1/2 grid h-6 w-6 -translate-y-1/2 place-items-center rounded-full bg-black/10 text-[#14171a] cursor-pointer"
                >
                  <X size={13} />
                </button>
              )}
            </label>

            {/* Cart button only (no admin link in storefront!) */}
            <button
              type="button"
              onClick={openCart}
              aria-label="Abrir mi pedido"
              className="relative inline-flex h-10 items-center gap-1.5 rounded-full bg-[#14171a] px-3 sm:px-4 text-xs font-extrabold text-white shadow-sm hover:bg-black cursor-pointer"
            >
              <ShoppingCart size={16} />
              <span className="hidden sm:inline">{totalItems > 0 ? cop(totalCop) : "Mi pedido"}</span>
              {totalItems > 0 && (
                <span className="grid min-w-[19px] h-[19px] place-items-center rounded-full bg-[#F75A01] px-1 text-[10.5px] font-extrabold text-white">
                  {totalItems}
                </span>
              )}
            </button>
          </div>
        </div>

        {/* Horizontal Scrollable Category Tabs (Live from Admin!) */}
        <div className="border-b border-black/[0.06] bg-white">
          <div className="no-scrollbar mx-auto flex max-w-6xl items-center gap-1.5 overflow-x-auto px-3 py-2 sm:px-5">
            {["Todo", ...categories].map((cat) => {
              const active = activeCategory === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setActiveCategory(cat)}
                  className={`relative flex-none rounded-full px-3.5 py-1.5 text-[12.5px] font-bold transition-all cursor-pointer ${
                    active
                      ? "bg-[#14171a] text-white shadow-sm"
                      : "bg-[#f4f4f5] text-[#4b4f56] hover:bg-[#e8e8ea] hover:text-[#14171a]"
                  }`}
                >
                  {cat}
                </button>
              );
            })}
          </div>
        </div>

        {/* Trust strip */}
        <div className="bg-[#fff7f2] border-b border-orange-100/80 px-3 py-1.5 text-[11px] font-semibold text-[#9a3412]">
          <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 overflow-x-auto no-scrollbar whitespace-nowrap">
            <span className="inline-flex items-center gap-1">
              <Truck size={13} className="text-[#F75A01]" /> Envíos a toda Colombia
            </span>
            <span className="inline-flex items-center gap-1">
              <ShieldCheck size={13} className="text-emerald-600" /> Pides hoy sin tarjeta · Pagas al coordinar
            </span>
            <span className="inline-flex items-center gap-1">
              <Sparkles size={13} className="text-[#F75A01]" /> Fotos reales del taller
            </span>
          </div>
        </div>
      </header>

      {/* ── Main Content Feed ───────────────────────────────────────────── */}
      <main className="mx-auto grid w-full max-w-6xl min-w-0 gap-4 px-3 pt-3.5 sm:gap-6 sm:px-5 sm:pt-5">
        {/* TOP BANNER: Fabricación a medida (opens CustomQuoteSheet directly!) */}
        {!search.trim() && (
          <section aria-label="Fabricación a medida" className="min-w-0">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 rounded-[24px] bg-[#14171a] px-4 py-4 sm:px-5 sm:py-4 text-white shadow-md">
              <div className="min-w-0">
                <span className="inline-flex items-center gap-1 rounded-full bg-[#F75A01] px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wide">
                  <Sparkles size={10} /> Fabricación a medida
                </span>
                <h2 className="mt-1.5 text-[15.5px] sm:text-[18px] font-extrabold leading-snug">
                  ¿Tienes una idea diferente para cortar o grabar en láser?
                </h2>
                <p className="mt-0.5 text-[12px] text-white/75 leading-relaxed">
                  Hacemos avisos, trofeos, llaveros con tu logo y decoración personalizada. Déjanos tus especificaciones
                  y te cotizamos rápido.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCustomQuoteOpen(true)}
                className="inline-flex flex-none items-center gap-1.5 rounded-full bg-white px-4 py-2.5 text-xs font-extrabold text-[#14171a] shadow-sm hover:bg-[#F75A01] hover:text-white transition cursor-pointer"
              >
                Cotizar diseño <ChevronRight size={14} />
              </button>
            </div>
          </section>
        )}

        {/* SECTION 1: Promociones Destacadas (item-card.tsx) */}
        {promoProducts.length > 0 && (
          <section ref={promosRef} aria-label="Promociones destacadas" className="grid min-w-0 gap-2">
            <div className="flex items-center justify-between gap-2 min-w-0">
              <div className="flex items-center gap-1.5 min-w-0">
                <span className="grid h-6 w-6 flex-none place-items-center rounded-lg bg-[#F75A01] text-white">
                  <Flame size={14} />
                </span>
                <h2 className="truncate text-[15px] sm:text-[18px] font-extrabold tracking-tight">
                  Ofertas y más pedidos
                </h2>
              </div>
              <span className="flex-none text-[11px] font-semibold text-[#63676c]">
                Toca + para pedir
              </span>
            </div>

            <div className="no-scrollbar -mx-3 flex snap-x snap-mandatory gap-2.5 overflow-x-auto px-3 pb-1 sm:mx-0 sm:grid sm:grid-cols-2 sm:overflow-visible sm:px-0 lg:grid-cols-3">
              {promoProducts.map((p) => {
                const hasMultiple = (p.variants?.length ?? 0) > 1;
                const lowest = minRetailPrice(p);
                const wInfo = minWholesaleInfo(p);
                return (
                  <div key={p.id} className="w-[82vw] max-w-[325px] flex-none snap-start sm:w-auto sm:max-w-none">
                    <OrderItemCard
                      imageUrl={p.image}
                      imageAlt={p.name}
                      title={p.name}
                      priceLabel={
                        p.pricingMode === "quote"
                          ? `Cotizar desde ${cop(lowest)}`
                          : `${hasMultiple ? "Desde " : ""}${cop(lowest)}${wInfo ? ` · ${wInfo.min}+ desde ${cop(wInfo.price)}` : ""}`
                      }
                      details={[
                        [hasMultiple ? `${p.variants!.length} tamaños` : p.dimensions, p.leadTime]
                          .filter(Boolean)
                          .join(" · ") || p.category,
                      ]}
                      promoPill={p.badge || "Ver detalle"}
                      quantity={cartQtyById[p.id] ?? 0}
                      onQuantityChange={(nextQty) => setProductCartQty(p, nextQty)}
                      onCardClick={() => setInspectProduct(p)}
                    />
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* SECTION 2: Endless Temu 2-Column Product Grid (shadcn-studio-product-list-01.tsx) */}
        <section aria-label="Catálogo completo" className="grid min-w-0 gap-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2 min-w-0">
            <div className="flex items-center gap-2">
              <h2 className="text-[15.5px] sm:text-[18px] font-extrabold tracking-tight">
                {search.trim()
                  ? `Resultados para "${search.trim()}"`
                  : activeCategory === "Todo"
                    ? "Explora todo el catálogo"
                    : activeCategory}
              </h2>
              <span className="rounded-full bg-black/[0.06] px-2 py-0.5 text-[11px] font-bold text-[#4b4f56]">
                {filteredProducts.length}
              </span>
            </div>

            <div className="no-scrollbar flex max-w-full items-center gap-1.5 overflow-x-auto">
              <SlidersHorizontal size={13} className="text-[#63676c] flex-none" />
              {(
                [
                  ["all", "Destacados"],
                  ["wholesale", "Mayorista 6+"],
                  ["quote", "Cotizables"],
                  ["cheap", "Menor precio"],
                  ["liked", `Favoritos${likedCount ? ` (${likedCount})` : ""}`],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setQuickFilter(id)}
                  className={`flex-none rounded-full px-2.5 py-1 text-[11.5px] font-bold transition cursor-pointer ${
                    quickFilter === id
                      ? "bg-[#F75A01] text-white"
                      : "bg-white text-[#4b4f56] ring-1 ring-black/10 hover:text-[#14171a]"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <ProductList
            products={gridItems}
            likedIds={likedIds}
            cartQtyById={cartQtyById}
            onToggleLike={toggleLike}
            onSelect={(id) => {
              const found = visibleCatalog.find((p) => p.id === id);
              if (found) setInspectProduct(found);
            }}
            onQuickAdd={(id) => {
              const found = visibleCatalog.find((p) => p.id === id);
              if (!found) return;
              if (found.pricingMode === "quote" || (found.variants && found.variants.length > 1)) {
                setInspectProduct(found);
              } else {
                addToCart(found, 1, "", found.variants?.[0]);
              }
            }}
          />

          {/* Infinite scroll sentinel */}
          <div ref={sentinelRef} className="h-4 w-full" aria-hidden="true" />

          {visibleCount < filteredProducts.length && (
            <button
              type="button"
              onClick={() => setVisibleCount((v) => v + BATCH_SIZE)}
              className="mx-auto inline-flex items-center gap-1.5 rounded-full bg-white px-5 py-2.5 text-xs font-extrabold text-[#14171a] shadow-sm ring-1 ring-black/10 hover:bg-[#14171a] hover:text-white transition cursor-pointer"
            >
              Cargar más productos ({filteredProducts.length - visibleCount} restantes)
            </button>
          )}
        </section>

        {/* SECTION 3: Productos Estrella a Medida (product-card-1.tsx) */}
        {featuredProducts.length > 0 && (
          <section aria-label="Productos estrella a medida" className="grid min-w-0 gap-2.5">
            <div className="flex items-center justify-between gap-2 min-w-0">
              <div className="flex items-center gap-1.5 min-w-0">
                <span className="grid h-6 w-6 flex-none place-items-center rounded-lg bg-[#14171a] text-amber-400">
                  <Star size={13} className="fill-amber-400" />
                </span>
                <h2 className="truncate text-[15.5px] sm:text-[18px] font-extrabold tracking-tight">
                  Especiales del taller (A medida)
                </h2>
              </div>
              <span className="hidden text-xs font-semibold text-[#63676c] sm:inline">
                Fabricación personalizada CNC
              </span>
            </div>

            <div className="grid min-w-0 gap-3">
              {featuredProducts.map((p) => (
                <ProductCard
                  key={p.id}
                  imageUrl={p.image}
                  title={p.name}
                  rating={p.rating ?? 4.9}
                  ratingsCount={p.soldCount ?? 60}
                  reviewsCount={Math.max(12, Math.round((p.soldCount ?? 40) * 0.35))}
                  specifications={p.specifications}
                  price={minRetailPrice(p)}
                  originalPrice={p.originalPrice}
                  isAssured
                  isQuote={p.pricingMode === "quote"}
                  wholesaleOffer={
                    p.pricingMode === "wholesale" && p.wholesalePrice && p.minWholesale
                      ? `Mayorista desde ${p.minWholesale} uds: ${cop(p.wholesalePrice)} c/u`
                      : undefined
                  }
                  quoteLabel={p.quoteNote}
                  isWishlisted={!!likedIds[p.id]}
                  onToggleWishlist={() => toggleLike(p.id)}
                  onInspect={() => setInspectProduct(p)}
                  onAddToCart={() => setInspectProduct(p)}
                />
              ))}
            </div>
          </section>
        )}
      </main>

      {/* ── Floating Mobile Cart Bar ─────────────────────────────────────── */}
      <AnimatePresence>
        {totalItems > 0 && !cartOpen && (
          <motion.div
            initial={{ y: 80, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 80, opacity: 0 }}
            className="fixed inset-x-3 bottom-[72px] z-40 mx-auto max-w-md sm:bottom-5 sm:right-5 sm:left-auto sm:w-[360px]"
          >
            <button
              type="button"
              onClick={openCart}
              className="flex h-13 w-full items-center justify-between rounded-full bg-[#14171a] pl-4 pr-2 text-white shadow-[0_16px_38px_-10px_rgba(0,0,0,0.5)] ring-1 ring-white/15 cursor-pointer"
            >
              <div className="flex items-center gap-2.5">
                <span className="grid h-8 min-w-8 place-items-center rounded-full bg-[#F75A01] px-2 text-xs font-extrabold">
                  {totalItems}
                </span>
                <div className="text-left leading-tight">
                  <span className="block text-[11px] font-semibold text-white/70">Mi pedido</span>
                  <b className="text-[15px] font-extrabold">{cop(totalCop)} COP</b>
                </div>
              </div>
              <span className="inline-flex h-9 items-center gap-1 rounded-full bg-white px-4 text-xs font-extrabold text-[#14171a]">
                Pedir ahora <ChevronRight size={14} />
              </span>
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ── Mobile Bottom App Bar (100% Customer — ZERO Admin links!) ───── */}
      <nav
        aria-label="Navegación móvil"
        className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-4 border-t border-black/[0.08] bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md sm:hidden"
      >
        <button
          type="button"
          onClick={() => {
            setActiveCategory("Todo");
            setQuickFilter("all");
            window.scrollTo({ top: 0, behavior: "smooth" });
          }}
          className={`flex flex-col items-center justify-center gap-0.5 py-2.5 text-[10.5px] font-bold ${
            activeCategory === "Todo" && quickFilter === "all" ? "text-[#F75A01]" : "text-[#63676c]"
          }`}
        >
          <Home size={19} />
          Inicio
        </button>

        <button
          type="button"
          onClick={() => {
            setActiveCategory("Todo");
            setQuickFilter("wholesale");
            promosRef.current?.scrollIntoView({ behavior: "smooth" });
          }}
          className={`flex flex-col items-center justify-center gap-0.5 py-2.5 text-[10.5px] font-bold ${
            quickFilter === "wholesale" ? "text-[#F75A01]" : "text-[#63676c]"
          }`}
        >
          <Flame size={19} />
          Mayorista
        </button>

        <button
          type="button"
          onClick={() => setCustomQuoteOpen(true)}
          className="flex flex-col items-center justify-center gap-0.5 py-2.5 text-[10.5px] font-bold text-[#63676c]"
        >
          <Sparkles size={19} className="text-[#F75A01]" />
          Cotizar
        </button>

        <button
          type="button"
          onClick={openCart}
          className="relative flex flex-col items-center justify-center gap-0.5 py-2.5 text-[10.5px] font-bold text-[#14171a]"
        >
          <span className="relative">
            <ShoppingCart size={19} />
            {totalItems > 0 && (
              <span className="absolute -right-2.5 -top-1.5 grid min-w-[16px] h-[16px] place-items-center rounded-full bg-[#F75A01] px-1 text-[9.5px] font-extrabold text-white">
                {totalItems}
              </span>
            )}
          </span>
          Pedido
        </button>
      </nav>

      {/* ── Custom Design Quote Sheet ────────────────────────────────────── */}
      <CustomQuoteSheet
        open={customQuoteOpen}
        onClose={() => setCustomQuoteOpen(false)}
        onAddCustomRequest={(prod, qty, note, openNow) => {
          addToCart(prod, qty, note);
          if (openNow) {
            setToastMsg(null);
            setCartOpen(true);
          }
        }}
      />

      {/* ── Product Detail Bottom Sheet (with Size Selector) ────────────── */}
      <ProductDetailSheet
        product={inspectProduct}
        onClose={() => setInspectProduct(null)}
        onAdd={(prod, qty, note, variant) => addToCart(prod, qty, note, variant)}
      />

      {/* ── Cart & Checkout Sheet (with DepotOrderButton) ───────────────── */}
      <CartCheckoutSheet
        open={cartOpen}
        items={cart}
        sender={sender}
        onClose={() => setCartOpen(false)}
        onUpdateQty={(key, nextQty) => {
          if (nextQty <= 0) {
            setCart((c) => c.filter((x) => x.key !== key));
          } else {
            setCart((c) => c.map((x) => (x.key === key ? { ...x, qty: nextQty } : x)));
          }
        }}
        onUpdateNote={(key, note) => {
          setCart((c) => c.map((x) => (x.key === key ? { ...x, customNote: note } : x)));
        }}
        onRemove={(key) => setCart((c) => c.filter((x) => x.key !== key))}
        onClearCart={() => setCart([])}
      />

      {/* ── Micro Toast ─────────────────────────────────────────────────── */}
      <AnimatePresence>
        {toastMsg && (
          <motion.div
            initial={{ opacity: 0, y: -12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -12 }}
            className="pointer-events-none fixed inset-x-4 top-[132px] z-[80] mx-auto flex max-w-xs items-center justify-center gap-2 rounded-full bg-[#14171a] px-4 py-2 text-xs font-bold text-white shadow-xl"
          >
            <Check size={14} className="text-emerald-400 flex-none" strokeWidth={2.8} />
            <span className="truncate">{toastMsg}</span>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
