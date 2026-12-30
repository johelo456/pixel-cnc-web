"use client";

import { useEffect, useId, useMemo, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  Bell,
  BellRing,
  Check,
  CheckCircle2,
  Loader2,
  MapPin,
  MessageCircle,
  Minus,
  PackageCheck,
  Plus,
  RefreshCw,
  ShoppingBag,
  Store,
  Trash2,
  Truck,
  X,
} from "lucide-react";
import {
  CARRIERS,
  PAYMENTS,
  cop,
  unitPriceFor,
  type CatalogProduct,
  type CustomerProfile,
  type DeliveryType,
  type Order,
  type OrderLine,
  type ProductVariant,
  type SenderConfig,
} from "@/lib/pixel-cnc-data";
import { loadPixelStore, nextOrderNumberFrom } from "@/lib/store-sync";
import { submitWebOrderToCloud } from "@/lib/supabase-api";
import {
  COLOMBIA_DEPARTMENTS,
  estimatePackageFromItems,
  fetchLiveShippingQuotes,
  getCitiesForDepartment,
  normalizeDepartmentName,
  type CarrierQuote,
} from "@/lib/shipping-quotes";
import {
  isPushManagerSupported,
  subscribeCustomerOrderPush,
  triggerOrderPushNotification,
  trySilentCustomerPushRefresh,
} from "@/lib/push-notifications";
import DepotOrderButton from "@/components/ui/depot-order-button";

const EXPO: [number, number, number, number] = [0.16, 1, 0.3, 1];

export interface CartItem {
  key: string;
  product: CatalogProduct;
  variant?: ProductVariant;
  qty: number;
  customNote: string;
}

interface CartCheckoutSheetProps {
  open: boolean;
  items: CartItem[];
  sender: SenderConfig;
  onClose: () => void;
  onUpdateQty: (key: string, qty: number) => void;
  onUpdateNote: (key: string, note: string) => void;
  onRemove: (key: string) => void;
  onClearCart: () => void;
}

export function CartCheckoutSheet({
  open,
  items,
  sender,
  onClose,
  onUpdateQty,
  onUpdateNote,
  onRemove,
  onClearCart,
}: CartCheckoutSheetProps) {
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [documentId, setDocumentId] = useState("");
  const [deliveryType, setDeliveryType] = useState<DeliveryType>("envio");
  const [address, setAddress] = useState("");
  const [neighborhood, setNeighborhood] = useState("");
  const [city, setCity] = useState("Bucaramanga");
  const [department, setDepartment] = useState("Santander");
  const [carrier, setCarrier] = useState(sender.defaultCarrier || "Inter Rapidísimo");
  const [shippingCost, setShippingCost] = useState(12000);
  const [shippingQuotes, setShippingQuotes] = useState<CarrierQuote[]>([]);
  const [shippingLoading, setShippingLoading] = useState(false);
  const [shippingMessage, setShippingMessage] = useState("");
  const [shippingLive, setShippingLive] = useState(false);
  const [quoteReloadTick, setQuoteReloadTick] = useState(0);
  const [paymentMethod, setPaymentMethod] = useState(PAYMENTS[0] ?? "Nequi");
  const [notes, setNotes] = useState("");
  const [err, setErr] = useState("");
  const cityListId = useId();

  const [createdOrder, setCreatedOrder] = useState<Order | null>(null);
  const [showReceipt, setShowReceipt] = useState(false);
  const [orderSyncedToCloud, setOrderSyncedToCloud] = useState(false);
  const [customerPushState, setCustomerPushState] = useState<"idle" | "loading" | "subscribed" | "error">("idle");
  const [customerPushMsg, setCustomerPushMsg] = useState("");
  const [canOfferCustomerPush, setCanOfferCustomerPush] = useState(false);

  useEffect(() => {
    setCanOfferCustomerPush(isPushManagerSupported());
  }, []);

  useEffect(() => {
    if (open) {
      setErr("");
      setCarrier(sender.defaultCarrier || "Inter Rapidísimo");
    } else {
      // Reset receipt state when drawer closes cleanly
      if (showReceipt) {
        setShowReceipt(false);
        setCreatedOrder(null);
        setOrderSyncedToCloud(false);
        setCustomerPushState("idle");
        setCustomerPushMsg("");
      }
    }
  }, [open, sender.defaultCarrier, showReceipt]);

  const hasQuoteItems = items.some((it) => it.product.pricingMode === "quote");
  const subtotal = items.reduce((s, it) => s + unitPriceFor(it.product, it.qty, it.variant) * it.qty, 0);
  const totalUnits = items.reduce((s, it) => s + it.qty, 0);

  const packageEstimate = useMemo(
    () =>
      estimatePackageFromItems(
        items.map((it) => ({
          category: it.product.category,
          dimensions: it.variant?.dimensions || it.product.dimensions,
          qty: it.qty,
          unitPrice: unitPriceFor(it.product, it.qty, it.variant),
        })),
      ),
    [items],
  );

  const citySuggestions = useMemo(() => getCitiesForDepartment(department), [department]);

  const isLocalMetroArea = useMemo(() => {
    const cleanCity = city
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .trim();
    return (
      normalizeDepartmentName(department) === "Santander" &&
      ["bucaramanga", "giron", "floridablanca", "piedecuesta"].includes(cleanCity)
    );
  }, [city, department]);

  useEffect(() => {
    if (!open || showReceipt || deliveryType !== "envio" || items.length === 0) return;
    const trimmedCity = city.trim();
    if (trimmedCity.length < 3) {
      setShippingQuotes([]);
      setShippingLive(false);
      setShippingMessage("");
      return;
    }

    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setShippingLoading(true);
      setShippingMessage("");
      const res = await fetchLiveShippingQuotes(
        {
          originCity: sender.city || "Girón",
          originDepartment: sender.department || "Santander",
          destinationCity: trimmedCity,
          destinationDepartment: department || "Santander",
          weightKg: packageEstimate.weightKg,
          lengthCm: packageEstimate.lengthCm,
          widthCm: packageEstimate.widthCm,
          heightCm: packageEstimate.heightCm,
          declaredValue: packageEstimate.declaredValue,
        },
        controller.signal,
      );
      if (controller.signal.aborted) return;
      setShippingLoading(false);

      if (res.ok && res.quotes.length > 0) {
        setShippingQuotes(res.quotes);
        setShippingLive(true);
        setShippingMessage("");
        setCarrier((prevCarrier) => {
          if (prevCarrier === "Domicilio local" && isLocalMetroArea) {
            setShippingCost(10000);
            return prevCarrier;
          }
          const keep = res.quotes.find((q) => q.carrierName === prevCarrier);
          const picked = keep ?? res.quotes[0];
          setShippingCost(picked.totalPrice);
          return picked.carrierName;
        });
      } else {
        setShippingQuotes([]);
        setShippingLive(false);
        setShippingCost(12000);
        if (res.error !== "aborted" && res.message) {
          setShippingMessage(res.message);
        }
      }
    }, 520);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [
    open,
    showReceipt,
    deliveryType,
    items.length,
    city,
    department,
    sender.city,
    sender.department,
    packageEstimate.weightKg,
    packageEstimate.lengthCm,
    packageEstimate.widthCm,
    packageEstimate.heightCm,
    packageEstimate.declaredValue,
    isLocalMetroArea,
    quoteReloadTick,
  ]);

  const estimatedShipping = deliveryType === "envio" ? shippingCost : 0;
  const grandTotal = subtotal + estimatedShipping;

  const validateForm = (): boolean => {
    if (!items.length) {
      setErr("Tu carrito está vacío.");
      return false;
    }
    if (!fullName.trim()) {
      setErr("Escribe tu nombre completo para registrar el pedido.");
      return false;
    }
    if (!phone.trim() || phone.replace(/\D/g, "").length < 7) {
      setErr("Ingresa un número de WhatsApp / celular válido para contactarte.");
      return false;
    }
    if (deliveryType === "envio" && !address.trim()) {
      setErr("Ingresa la dirección exacta donde deseas recibir tu envío.");
      return false;
    }
    setErr("");
    return true;
  };

  const commitOrderToAdminStore = () => {
    const store = loadPixelStore();
    const nextNum = nextOrderNumberFrom(store.orders);
    const hue = (fullName.charCodeAt(0) * 37 + nextNum * 17) % 360;
    const custId = `c-web-${Date.now().toString(36)}`;

    const customer: CustomerProfile = {
      id: custId,
      fullName: fullName.trim(),
      phone: phone.trim(),
      documentId: documentId.trim(),
      address: deliveryType === "envio" ? address.trim() : "Recoge en taller PIXEL CNC",
      neighborhood: neighborhood.trim(),
      city: city.trim() || sender.city,
      department: department.trim() || sender.department,
      segment: totalUnits >= 6 ? "Mayorista" : "Detal",
      hue,
    };

    const lines: OrderLine[] = items.map((it) => ({
      productId: it.product.id,
      name: it.variant ? `${it.product.name} — ${it.variant.label}` : it.product.name,
      category: it.product.category,
      qty: it.qty,
      unitPrice: unitPriceFor(it.product, it.qty, it.variant),
      customNote: it.customNote.trim() || undefined,
      isQuote: it.product.pricingMode === "quote",
      hue: it.product.hue,
    }));

    const order: Order = {
      id: `#PC-${nextNum}`,
      customerId: custId,
      customerName: fullName.trim(),
      hue,
      channel: "web",
      deliveryType,
      paymentMethod,
      paymentPaid: false,
      status: "pendiente",
      placed: 0,
      createdAt: new Date().toISOString(),
      shippingCost: estimatedShipping,
      lines,
      shipping: {
        fullName: fullName.trim(),
        phone: phone.trim(),
        documentId: documentId.trim(),
        address: deliveryType === "envio" ? address.trim() : "Recoge en taller PIXEL CNC",
        neighborhood: neighborhood.trim(),
        city: city.trim() || sender.city,
        department: department.trim() || sender.department,
        carrier: deliveryType === "envio" ? carrier : "Recoge en taller",
        packages: 1,
        fragile: true,
        notes: notes.trim() || undefined,
      },
      history: [{ status: "pendiente", ago: 0, by: "Catálogo web" }],
    };

    setCreatedOrder(order);
    setOrderSyncedToCloud(false);
    setCustomerPushState("idle");
    setCustomerPushMsg("");
    // Persist directly to Supabase via secure RPC (falls back to localStorage if SQL schema not yet run)
    submitWebOrderToCloud(order, customer).then(({ orderId, syncedToCloud }) => {
      const finalId = orderId || order.id;
      setOrderSyncedToCloud(syncedToCloud);
      if (finalId !== order.id) {
        setCreatedOrder((cur) => (cur ? { ...cur, id: finalId } : { ...order, id: finalId }));
      }
      if (syncedToCloud) {
        void triggerOrderPushNotification(finalId);
        // Si el cliente ya había dado permiso antes, renovar suscripción sin molestarle
        void trySilentCustomerPushRefresh(finalId).then((refreshed) => {
          if (refreshed) setCustomerPushState("subscribed");
        });
      }
    });
  };

  const handleAnimationComplete = () => {
    window.setTimeout(() => {
      setShowReceipt(true);
      onClearCart();
    }, 650);
  };

  const openWhatsAppSummary = () => {
    if (!createdOrder) return;
    const phoneDigits = sender.phone.replace(/\D/g, "") || "573000000000";
    const listText = createdOrder.lines
      .map(
        (l) =>
          `• ${l.qty}× ${l.name} (${cop(l.unitPrice * l.qty)})${l.customNote ? ` — Personalización: ${l.customNote}` : ""}`,
      )
      .join("\n");
    const msg = [
      `Hola ${sender.storeName}! Acabo de enviar mi pedido *${createdOrder.id}* desde la tienda web:`,
      "",
      listText,
      "",
      `Cliente: ${createdOrder.shipping.fullName}`,
      `Entrega: ${
        createdOrder.deliveryType === "envio"
          ? `${createdOrder.shipping.address}, ${createdOrder.shipping.city} (${createdOrder.shipping.carrier})`
          : "Recoger en taller"
      }`,
      `Pago preferido: ${createdOrder.paymentMethod}`,
      `Total estimado: ${cop(createdOrder.lines.reduce((s, l) => s + l.qty * l.unitPrice, 0) + createdOrder.shippingCost)} COP`,
    ].join("\n");
    window.open(`https://wa.me/${phoneDigits}?text=${encodeURIComponent(msg)}`, "_blank", "noopener,noreferrer");
  };

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[75] flex items-end justify-end sm:items-stretch">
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
            aria-label="Carrito y confirmación de pedido"
            initial={{ x: "100%" }}
            animate={{ x: 0 }}
            exit={{ x: "100%" }}
            transition={{ duration: 0.42, ease: EXPO }}
            className="relative z-10 flex h-[100dvh] w-full max-w-[490px] flex-col overflow-hidden bg-white text-[#14171a] shadow-2xl sm:rounded-l-[28px]"
          >
            {/* Header */}
            <div className="flex items-center justify-between border-b border-black/[0.08] px-5 py-4">
              <div className="flex items-center gap-2.5">
                <span className="grid h-9 w-9 place-items-center rounded-xl bg-orange-50 text-[#F75A01]">
                  {showReceipt ? <PackageCheck size={19} /> : <ShoppingBag size={18} />}
                </span>
                <div>
                  <h2 className="text-[18px] font-extrabold leading-tight">
                    {showReceipt ? "¡Pedido enviado al taller!" : `Tu pedido (${totalUnits})`}
                  </h2>
                  <p className="text-[11.5px] font-medium text-[#63676c]">
                    {showReceipt
                      ? `Orden ${createdOrder?.id} registrada con éxito`
                      : "Sin pasarela de pago — coordinamos producción contigo"}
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

            {/* Body: Receipt View OR Cart + Checkout Form */}
            {showReceipt && createdOrder ? (
              <div className="no-scrollbar flex flex-1 flex-col justify-between gap-5 overflow-y-auto p-5">
                <div className="grid gap-4">
                  <div className="rounded-3xl bg-emerald-50 p-5 text-center ring-1 ring-emerald-200/80">
                    <CheckCircle2 className="mx-auto h-11 w-11 text-emerald-600" />
                    <h3 className="mt-2.5 text-[20px] font-extrabold text-emerald-950">
                      Orden {createdOrder.id} recibida
                    </h3>
                    <p className="mt-1 text-xs leading-relaxed text-emerald-900/80">
                      Tu pedido ya entró al panel de producción de <b>{sender.storeName}</b>. Muy pronto te escribiremos
                      al <b>{createdOrder.shipping.phone}</b> para confirmar detalles y pago.
                    </p>
                  </div>

                  <div className="rounded-2xl border border-black/10 p-4 text-xs">
                    <p className="font-extrabold uppercase tracking-wider text-[#63676c]">Resumen de artículos</p>
                    <ul className="mt-2.5 grid gap-2">
                      {createdOrder.lines.map((l, i) => (
                        <li key={i} className="flex justify-between gap-2 border-b border-black/[0.06] pb-2 last:border-b-0 last:pb-0">
                          <div>
                            <b className="font-bold text-[#14171a]">
                              {l.qty}× {l.name}
                            </b>
                            {l.customNote && <p className="mt-0.5 text-[11px] text-[#F75A01]">{l.customNote}</p>}
                          </div>
                          <b className="whitespace-nowrap font-bold">{cop(l.qty * l.unitPrice)}</b>
                        </li>
                      ))}
                    </ul>
                    <div className="mt-3 flex justify-between border-t border-dashed border-black/15 pt-2.5 text-sm font-extrabold">
                      <span>Total estimado</span>
                      <span>
                        {cop(
                          createdOrder.lines.reduce((s, l) => s + l.qty * l.unitPrice, 0) + createdOrder.shippingCost,
                        )}{" "}
                        COP
                      </span>
                    </div>
                  </div>
                </div>

                <div className="grid gap-2.5 pb-[max(8px,env(safe-area-inset-bottom))]">
                  {orderSyncedToCloud && canOfferCustomerPush && (
                    customerPushState === "subscribed" ? (
                      <div className="flex items-center justify-center gap-2 rounded-2xl bg-emerald-50 px-3.5 py-2.5 text-center text-xs font-bold text-emerald-800 ring-1 ring-emerald-200">
                        <BellRing size={15} className="flex-none" />
                        ¡Avisos activados! Te notificaremos sobre tu pedido y nuevos productos.
                      </div>
                    ) : (
                      <div className="grid gap-1">
                        <button
                          type="button"
                          disabled={customerPushState === "loading"}
                          onClick={async () => {
                            if (!createdOrder) return;
                            setCustomerPushState("loading");
                            setCustomerPushMsg("");
                            const res = await subscribeCustomerOrderPush(createdOrder.id);
                            if (res.ok) {
                              setCustomerPushState("subscribed");
                            } else {
                              setCustomerPushState("error");
                              setCustomerPushMsg(res.error || "No se pudo activar el aviso.");
                            }
                          }}
                          className="flex h-11 w-full items-center justify-center gap-2 rounded-full border border-orange-200 bg-orange-50 text-xs font-extrabold text-[#c93e00] transition hover:bg-orange-100 disabled:opacity-60 cursor-pointer"
                        >
                          <Bell size={15} />
                          {customerPushState === "loading"
                            ? "Activando avisos..."
                            : "Activar avisos de mi pedido y nuevos productos"}
                        </button>
                        {customerPushState === "error" && customerPushMsg && (
                          <p className="text-center text-[11px] font-medium text-[#63676c]">{customerPushMsg}</p>
                        )}
                      </div>
                    )
                  )}
                  <button
                    type="button"
                    onClick={openWhatsAppSummary}
                    className="flex h-12 w-full items-center justify-center gap-2 rounded-full bg-[#25D366] text-sm font-extrabold text-[#0b2a17] shadow-md hover:brightness-95 cursor-pointer"
                  >
                    <MessageCircle size={18} /> Enviar resumen / foto por WhatsApp
                  </button>
                  <button
                    type="button"
                    onClick={onClose}
                    className="flex h-11 w-full items-center justify-center rounded-full bg-[#14171a] text-sm font-bold text-white hover:bg-[#F75A01] transition cursor-pointer"
                  >
                    Seguir explorando el catálogo
                  </button>
                </div>
              </div>
            ) : items.length === 0 ? (
              <div className="grid flex-1 place-content-center gap-2 p-8 text-center">
                <ShoppingBag className="mx-auto h-11 w-11 text-black/20" />
                <p className="text-base font-bold">Tu carrito está vacío</p>
                <p className="text-xs text-[#63676c]">
                  Explora las rosas, llaveros, letreros y cartulina y toca el botón naranja para agregarlos.
                </p>
                <button
                  type="button"
                  onClick={onClose}
                  className="mx-auto mt-2 rounded-full bg-[#F75A01] px-5 py-2.5 text-xs font-extrabold text-white cursor-pointer"
                >
                  Ver productos
                </button>
              </div>
            ) : (
              <>
                <div className="no-scrollbar grid flex-1 content-start gap-5 overflow-y-auto p-4 sm:p-5">
                  {/* 1. Cart items */}
                  <section className="grid gap-2.5">
                    {items.map((it) => {
                      const unit = unitPriceFor(it.product, it.qty, it.variant);
                      const wp = it.variant ? it.variant.wholesalePrice : it.product.wholesalePrice;
                      const wholesaleOn = it.product.pricingMode === "wholesale" && !!wp && unit === wp;
                      return (
                        <div
                          key={it.key}
                          className="grid gap-2 rounded-2xl border border-black/[0.08] bg-[#fafaf9] p-3"
                        >
                          <div className="flex gap-3">
                            <img
                              src={it.variant?.image || it.product.image}
                              alt={it.product.name}
                              className="h-16 w-16 flex-none rounded-xl object-cover bg-white"
                            />
                            <div className="min-w-0 flex-1">
                              <div className="flex items-start justify-between gap-1.5">
                                <div className="min-w-0">
                                  <h3 className="line-clamp-2 text-[13.5px] font-bold leading-snug">
                                    {it.product.name}
                                  </h3>
                                  {it.variant && (
                                    <span className="mt-0.5 inline-block rounded-full bg-black/[0.06] px-2 py-0.5 text-[10.5px] font-bold text-[#14171a]">
                                      {it.variant.label}
                                    </span>
                                  )}
                                </div>
                                <button
                                  type="button"
                                  aria-label="Quitar artículo"
                                  onClick={() => onRemove(it.key)}
                                  className="p-1 text-[#85888e] hover:text-red-600 cursor-pointer"
                                >
                                  <Trash2 size={14} />
                                </button>
                              </div>

                              <div className="mt-1 flex items-center justify-between gap-2">
                                <div>
                                  <b className="text-sm font-extrabold">
                                    {it.product.pricingMode === "quote" && unit === 0
                                      ? "Por cotizar"
                                      : cop(unit * it.qty)}
                                  </b>
                                  {wholesaleOn && (
                                    <span className="ml-1.5 rounded-full bg-emerald-100 px-1.5 py-0.5 text-[10px] font-bold text-emerald-800">
                                      Mayorista
                                    </span>
                                  )}
                                  {it.product.pricingMode === "quote" && (
                                    <span className="ml-1.5 rounded-full bg-orange-100 px-1.5 py-0.5 text-[10px] font-bold text-[#c93e00]">
                                      Cotizable
                                    </span>
                                  )}
                                </div>

                                <div className="flex items-center gap-1 rounded-full bg-white p-0.5 ring-1 ring-black/10">
                                  <button
                                    type="button"
                                    onClick={() => onUpdateQty(it.key, it.qty - 1)}
                                    className="grid h-6 w-6 place-items-center rounded-full hover:bg-black/5 cursor-pointer"
                                    aria-label="Restar"
                                  >
                                    <Minus size={12} />
                                  </button>
                                  <span className="min-w-6 text-center text-xs font-extrabold">{it.qty}</span>
                                  <button
                                    type="button"
                                    onClick={() => onUpdateQty(it.key, it.qty + 1)}
                                    className="grid h-6 w-6 place-items-center rounded-full hover:bg-black/5 cursor-pointer"
                                    aria-label="Sumar"
                                  >
                                    <Plus size={12} />
                                  </button>
                                </div>
                              </div>
                            </div>
                          </div>

                          {it.product.allowCustomText && (
                            <input
                              className="h-8 w-full rounded-xl border border-black/10 bg-white px-2.5 text-xs font-medium outline-none focus:border-[#F75A01]"
                              placeholder={it.product.customTextPlaceholder || "Nota de personalización / frase..."}
                              value={it.customNote}
                              onChange={(e) => onUpdateNote(it.key, e.target.value)}
                            />
                          )}
                        </div>
                      );
                    })}
                  </section>

                  {/* 2. Datos de entrega (sin pasarela de pago) */}
                  <section className="grid gap-3 border-t border-black/[0.08] pt-4">
                    <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#63676c]">
                      Datos para confirmar tu pedido
                    </h3>

                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => setDeliveryType("envio")}
                        className={`flex items-center justify-center gap-1.5 rounded-2xl py-2.5 text-xs font-bold transition cursor-pointer ${
                          deliveryType === "envio"
                            ? "bg-[#14171a] text-white"
                            : "bg-[#f4f4f5] text-[#4b4f56]"
                        }`}
                      >
                        <Truck size={14} /> Envío / Domicilio
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeliveryType("taller")}
                        className={`flex items-center justify-center gap-1.5 rounded-2xl py-2.5 text-xs font-bold transition cursor-pointer ${
                          deliveryType === "taller"
                            ? "bg-[#14171a] text-white"
                            : "bg-[#f4f4f5] text-[#4b4f56]"
                        }`}
                      >
                        <Store size={14} /> Recoger en taller
                      </button>
                    </div>

                    <div className="grid gap-2.5 sm:grid-cols-2">
                      <label className="grid gap-1 sm:col-span-2">
                        <span className="text-[11.5px] font-bold text-[#4b4f56]">Tu nombre completo *</span>
                        <input
                          className="h-10 rounded-xl border border-black/15 px-3 text-sm font-medium outline-none focus:border-[#F75A01]"
                          placeholder="Ej: María Fernanda Ruiz"
                          value={fullName}
                          onChange={(e) => setFullName(e.target.value)}
                        />
                      </label>
                      <label className="grid gap-1">
                        <span className="text-[11.5px] font-bold text-[#4b4f56]">WhatsApp / Celular *</span>
                        <input
                          type="tel"
                          className="h-10 rounded-xl border border-black/15 px-3 text-sm font-medium outline-none focus:border-[#F75A01]"
                          placeholder="Ej: 315 000 0000"
                          value={phone}
                          onChange={(e) => setPhone(e.target.value)}
                        />
                      </label>
                      <label className="grid gap-1">
                        <span className="text-[11.5px] font-bold text-[#4b4f56]">Forma de pago preferida</span>
                        <select
                          className="h-10 rounded-xl border border-black/15 bg-white px-2.5 text-xs font-semibold outline-none focus:border-[#F75A01]"
                          value={paymentMethod}
                          onChange={(e) => setPaymentMethod(e.target.value)}
                        >
                          {PAYMENTS.map((p) => (
                            <option key={p} value={p}>
                              {p}
                            </option>
                          ))}
                        </select>
                      </label>

                      {deliveryType === "envio" && (
                        <>
                          <label className="grid gap-1 sm:col-span-2">
                            <span className="inline-flex items-center gap-1 text-[11.5px] font-bold text-[#4b4f56]">
                              <MapPin size={12} className="text-[#F75A01]" /> Dirección de envío *
                            </span>
                            <input
                              className="h-10 rounded-xl border border-black/15 px-3 text-sm font-medium outline-none focus:border-[#F75A01]"
                              placeholder="Ej: Cra 33 # 52-19 Apto 302"
                              value={address}
                              onChange={(e) => setAddress(e.target.value)}
                            />
                          </label>
                          <label className="grid gap-1">
                            <span className="text-[11.5px] font-bold text-[#4b4f56]">Departamento *</span>
                            <select
                              className="h-9 rounded-xl border border-black/15 bg-white px-2.5 text-xs font-semibold outline-none focus:border-[#F75A01]"
                              value={normalizeDepartmentName(department)}
                              onChange={(e) => {
                                const nextDept = e.target.value;
                                setDepartment(nextDept);
                                if (nextDept === "Bogotá D.C.") {
                                  setCity("Bogotá");
                                } else {
                                  const nextCities = getCitiesForDepartment(nextDept);
                                  if (nextCities.length > 0 && !nextCities.some((c) => c.toLowerCase() === city.trim().toLowerCase())) {
                                    setCity(nextCities[0]);
                                  }
                                }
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
                            <span className="text-[11.5px] font-bold text-[#4b4f56]">Ciudad / Municipio *</span>
                            <input
                              list={cityListId}
                              className="h-9 rounded-xl border border-black/15 px-3 text-xs font-medium outline-none focus:border-[#F75A01]"
                              placeholder="Ej: Medellín, Cali, San Gil..."
                              value={city}
                              onChange={(e) => setCity(e.target.value)}
                            />
                            <datalist id={cityListId}>
                              {citySuggestions.map((c) => (
                                <option key={c} value={c} />
                              ))}
                            </datalist>
                          </label>
                          <label className="grid gap-1">
                            <span className="text-[11.5px] font-bold text-[#4b4f56]">Barrio</span>
                            <input
                              className="h-9 rounded-xl border border-black/15 px-3 text-xs font-medium outline-none focus:border-[#F75A01]"
                              placeholder="Ej: Cabecera"
                              value={neighborhood}
                              onChange={(e) => setNeighborhood(e.target.value)}
                            />
                          </label>
                          <label className="grid gap-1">
                            <span className="text-[11.5px] font-bold text-[#4b4f56]">Cédula / NIT (opcional)</span>
                            <input
                              className="h-9 rounded-xl border border-black/15 px-3 text-xs font-medium outline-none focus:border-[#F75A01]"
                              placeholder="Ej: CC 1.098..."
                              value={documentId}
                              onChange={(e) => setDocumentId(e.target.value)}
                            />
                          </label>

                          {/* Cotización real multi-transportadora (Envia.com) */}
                          <div className="grid gap-2 rounded-2xl border border-black/10 bg-[#fafaf9] p-3 sm:col-span-2">
                            <div className="flex items-center justify-between gap-2">
                              <div>
                                <span className="flex items-center gap-1.5 text-[11.5px] font-extrabold text-[#14171a]">
                                  <Truck size={13} className="text-[#F75A01]" />
                                  Elige tu transportadora
                                </span>
                                <span className="block text-[10.5px] font-medium text-[#63676c]">
                                  {shippingLive
                                    ? `Tarifas reales a ${city.trim()} · Empaque ~${packageEstimate.weightKg} kg`
                                    : `Envío desde ${sender.city || "Girón"} · Empaque ~${packageEstimate.weightKg} kg`}
                                </span>
                              </div>
                              <button
                                type="button"
                                disabled={shippingLoading || city.trim().length < 3}
                                onClick={() => setQuoteReloadTick((t) => t + 1)}
                                className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-1 text-[11px] font-bold text-[#4b4f56] ring-1 ring-black/10 hover:text-[#F75A01] disabled:opacity-50 cursor-pointer"
                              >
                                <RefreshCw size={11} className={shippingLoading ? "animate-spin" : ""} />
                                Recotizar
                              </button>
                            </div>

                            {shippingLoading ? (
                              <div className="flex items-center gap-2 rounded-xl bg-white px-3 py-2.5 text-xs font-semibold text-[#63676c] ring-1 ring-black/[0.06]">
                                <Loader2 size={14} className="animate-spin text-[#F75A01]" />
                                Consultando tarifas reales a {city.trim()}...
                              </div>
                            ) : shippingQuotes.length > 0 ? (
                              <div className="grid gap-1.5">
                                {shippingQuotes.map((q) => {
                                  const selected = carrier === q.carrierName;
                                  return (
                                    <button
                                      key={`${q.carrierCode}-${q.service}`}
                                      type="button"
                                      onClick={() => {
                                        setCarrier(q.carrierName);
                                        setShippingCost(q.totalPrice);
                                      }}
                                      className={`flex items-center justify-between gap-2 rounded-xl px-3 py-2 text-left transition cursor-pointer ${
                                        selected
                                          ? "bg-[#14171a] text-white shadow-sm ring-2 ring-[#F75A01]"
                                          : "bg-white text-[#14171a] ring-1 ring-black/10 hover:ring-black/25"
                                      }`}
                                    >
                                      <div className="flex min-w-0 items-center gap-2">
                                        <span
                                          className={`grid h-4 w-4 flex-none place-items-center rounded-full ${
                                            selected
                                              ? "bg-[#F75A01] text-white"
                                              : "border border-black/25 bg-transparent"
                                          }`}
                                        >
                                          {selected && <Check size={10} strokeWidth={3} />}
                                        </span>
                                        <div className="min-w-0">
                                          <div className="flex flex-wrap items-center gap-1.5">
                                            <b className="text-xs font-extrabold">{q.carrierName}</b>
                                            {q.recommended && (
                                              <span
                                                className={`rounded-full px-1.5 py-px text-[9.5px] font-extrabold ${
                                                  selected
                                                    ? "bg-emerald-400/20 text-emerald-300"
                                                    : "bg-emerald-100 text-emerald-800"
                                                }`}
                                              >
                                                Más económico
                                              </span>
                                            )}
                                          </div>
                                          <span
                                            className={`block text-[10.5px] ${
                                              selected ? "text-white/75" : "text-[#63676c]"
                                            }`}
                                          >
                                            {q.deliveryEstimate} · Puerta a puerta
                                          </span>
                                        </div>
                                      </div>
                                      <b className="whitespace-nowrap text-xs font-extrabold">
                                        {cop(q.totalPrice)}
                                      </b>
                                    </button>
                                  );
                                })}

                                {isLocalMetroArea && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setCarrier("Domicilio local");
                                      setShippingCost(10000);
                                    }}
                                    className={`flex items-center justify-between gap-2 rounded-xl px-3 py-2 text-left transition cursor-pointer ${
                                      carrier === "Domicilio local"
                                        ? "bg-[#14171a] text-white shadow-sm ring-2 ring-[#F75A01]"
                                        : "bg-white text-[#14171a] ring-1 ring-black/10 hover:ring-black/25"
                                    }`}
                                  >
                                    <div className="flex min-w-0 items-center gap-2">
                                      <span
                                        className={`grid h-4 w-4 flex-none place-items-center rounded-full ${
                                          carrier === "Domicilio local"
                                            ? "bg-[#F75A01] text-white"
                                            : "border border-black/25 bg-transparent"
                                        }`}
                                      >
                                        {carrier === "Domicilio local" && <Check size={10} strokeWidth={3} />}
                                      </span>
                                      <div className="min-w-0">
                                        <b className="block text-xs font-extrabold">Domicilio local (Área Metrop.)</b>
                                        <span
                                          className={`block text-[10.5px] ${
                                            carrier === "Domicilio local" ? "text-white/75" : "text-[#63676c]"
                                          }`}
                                        >
                                          Entrega rápida el mismo día
                                        </span>
                                      </div>
                                    </div>
                                    <b className="whitespace-nowrap text-xs font-extrabold">{cop(10000)}</b>
                                  </button>
                                )}
                              </div>
                            ) : (
                              <div className="grid gap-1.5">
                                <select
                                  className="h-9 rounded-xl border border-black/15 bg-white px-2.5 text-xs font-semibold outline-none focus:border-[#F75A01]"
                                  value={carrier}
                                  onChange={(e) => setCarrier(e.target.value)}
                                >
                                  {CARRIERS.filter((c) => c !== "Recoge en taller").map((c) => (
                                    <option key={c} value={c}>
                                      {c}
                                    </option>
                                  ))}
                                </select>
                                {shippingMessage && (
                                  <p className="text-[11px] font-medium text-[#7c2d12]">
                                    {shippingMessage}
                                  </p>
                                )}
                              </div>
                            )}
                          </div>
                        </>
                      )}

                      <label className="grid gap-1 sm:col-span-2">
                        <span className="text-[11.5px] font-bold text-[#4b4f56]">Nota adicional (opcional)</span>
                        <input
                          className="h-9 rounded-xl border border-black/15 px-3 text-xs font-medium outline-none focus:border-[#F75A01]"
                          placeholder="Ej: Para el sábado en la tarde, enviar foto previa..."
                          value={notes}
                          onChange={(e) => setNotes(e.target.value)}
                        />
                      </label>
                    </div>

                    {err && (
                      <p className="rounded-xl bg-red-50 px-3 py-2 text-xs font-bold text-red-700 ring-1 ring-red-200">
                        {err}
                      </p>
                    )}
                  </section>
                </div>

                {/* Sticky Checkout Footer with Joel's Depot Animated Van Button! */}
                <div className="grid gap-3 border-t border-black/[0.08] bg-[#fbfaf8] px-4 py-3.5 pb-[max(14px,env(safe-area-inset-bottom))]">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-[#63676c]">
                      Subtotal ({totalUnits} pzas){" "}
                      {deliveryType === "envio"
                        ? `+ ${shippingLive ? carrier : "envío est."} ${cop(estimatedShipping)}`
                        : "· Recoge en taller"}
                    </span>
                    <b className="text-[17px] font-extrabold text-[#14171a]">
                      {cop(grandTotal)} COP
                    </b>
                  </div>
                  {hasQuoteItems && (
                    <p className="-mt-1.5 text-[11px] font-semibold text-[#c93e00]">
                      * Incluye artículos a medida: confirmaremos el valor final contigo antes de producir.
                    </p>
                  )}

                  <DepotOrderButton
                    label={`Realizar pedido · ${cop(grandTotal)}`}
                    doneLabel="¡Pedido recibido!"
                    doneMessage="Tu pedido fue enviado al taller PIXEL CNC."
                    brandMark="PIXEL"
                    accentColor="#F75A01"
                    allowReset={false}
                    beforeOrder={validateForm}
                    onOrder={commitOrderToAdminStore}
                    onComplete={handleAnimationComplete}
                  />
                </div>
              </>
            )}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
