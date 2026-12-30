"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Check, Loader2, Plus, Sparkles, Trash2, Truck, X } from "lucide-react";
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
  type ProductCategory,
} from "@/lib/pixel-cnc-data";
import type { PrefillQuoteLine } from "@/lib/quote-calculator";
import {
  COLOMBIA_DEPARTMENTS,
  estimatePackageFromItems,
  fetchLiveShippingQuotes,
  getCapitalForDepartment,
  getCitiesForDepartment,
  normalizeCityForDepartment,
  normalizeDepartmentName,
  type CarrierQuote,
} from "@/lib/shipping-quotes";

const EXPO: [number, number, number, number] = [0.16, 1, 0.3, 1];

interface NewOrderSheetProps {
  open: boolean;
  onClose: () => void;
  products: CatalogProduct[];
  categories?: string[];
  customers: CustomerProfile[];
  prefillCustomer?: CustomerProfile | null;
  prefillQuote?: PrefillQuoteLine | null;
  nextOrderNumber: number;
  defaultCarrier: string;
  originCity?: string;
  originDepartment?: string;
  onCreate: (order: Order, newCustomer?: CustomerProfile) => void;
}

interface DraftLine {
  productId: string; // "" for custom item
  customName: string;
  category: ProductCategory;
  qty: number;
  unitPrice: number;
  customNote: string;
  hue: number;
}

export function NewOrderSheet({
  open,
  onClose,
  products,
  categories = [],
  customers,
  prefillCustomer,
  prefillQuote,
  nextOrderNumber,
  defaultCarrier,
  originCity = "Girón",
  originDepartment = "Santander",
  onCreate,
}: NewOrderSheetProps) {
  const [customerId, setCustomerId] = useState<string>("new");
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [documentId, setDocumentId] = useState("");
  const [address, setAddress] = useState("");
  const [neighborhood, setNeighborhood] = useState("");
  const [city, setCity] = useState("Bucaramanga");
  const [department, setDepartment] = useState("Santander");

  const [deliveryType, setDeliveryType] = useState<DeliveryType>("envio");
  const [carrier, setCarrier] = useState(defaultCarrier);
  const [shippingCost, setShippingCost] = useState(12000);
  const [paymentMethod, setPaymentMethod] = useState(PAYMENTS[0] ?? "Nequi");
  const [paymentPaid, setPaymentPaid] = useState(true);
  const [fragile, setFragile] = useState(true);
  const [notes, setNotes] = useState("");

  const [lines, setLines] = useState<DraftLine[]>([]);
  const [err, setErr] = useState("");
  const [shipQuotes, setShipQuotes] = useState<CarrierQuote[]>([]);
  const [shipLoading, setShipLoading] = useState(false);
  const [shipMsg, setShipMsg] = useState("");
  const [pkgWeightKg, setPkgWeightKg] = useState(1);
  const wasOpenRef = useRef(false);

  /* Initialize form ONLY when transitioning from closed -> open (never wipe while user edits!) */
  useEffect(() => {
    const justOpened = open && !wasOpenRef.current;
    wasOpenRef.current = open;
    if (!justOpened) return;

    setErr("");
    setShipQuotes([]);
    setShipMsg("");
    setPkgWeightKg(1);
    if (prefillCustomer) {
      setCustomerId(prefillCustomer.id);
      setFullName(prefillCustomer.fullName);
      setPhone(prefillCustomer.phone);
      setDocumentId(prefillCustomer.documentId);
      setAddress(prefillCustomer.address);
      setNeighborhood(prefillCustomer.neighborhood);
      setCity(prefillCustomer.city);
      setDepartment(prefillCustomer.department);
      const isPickup = prefillCustomer.address.toLowerCase().includes("recoge en taller");
      setDeliveryType(isPickup ? "taller" : "envio");
      setShippingCost(isPickup ? 0 : 12000);
    } else {
      setCustomerId("new");
      setFullName("");
      setPhone("");
      setDocumentId("");
      setAddress("");
      setNeighborhood("");
      setCity("Bucaramanga");
      setDepartment("Santander");
      setDeliveryType("envio");
      setShippingCost(12000);
    }
    setCarrier(defaultCarrier);
    setPaymentMethod("Nequi");
    setPaymentPaid(true);
    setFragile(true);
    setNotes("");
    if (prefillQuote) {
      setLines([
        {
          productId: "",
          customName: prefillQuote.name,
          category: prefillQuote.category || "Trabajo a medida",
          qty: Math.max(1, prefillQuote.qty),
          unitPrice: Math.max(0, prefillQuote.unitPrice),
          customNote: prefillQuote.customNote,
          hue: 28,
        },
      ]);
    } else {
      const first = products[0];
      const firstVar = first?.variants?.[0];
      setLines(
        first
          ? [
              {
                productId: firstVar ? `${first.id}::${firstVar.id}` : first.id,
                customName: firstVar ? `${first.name} — ${firstVar.label}` : first.name,
                category: first.category,
                qty: 1,
                unitPrice: unitPriceFor(first, 1, firstVar),
                customNote: "",
                hue: first.hue,
              },
            ]
          : [],
      );
    }
  }, [open, prefillCustomer, prefillQuote, defaultCarrier, products]);

  const pickExistingCustomer = (id: string) => {
    setCustomerId(id);
    setErr("");
    const c = customers.find((x) => x.id === id);
    if (c) {
      setFullName(c.fullName);
      setPhone(c.phone);
      setDocumentId(c.documentId);
      setAddress(c.address);
      setNeighborhood(c.neighborhood);
      setCity(c.city);
      setDepartment(c.department);
      const isPickup = c.address.toLowerCase().includes("recoge en taller");
      setDeliveryType(isPickup ? "taller" : "envio");
      setShippingCost(isPickup ? 0 : 12000);
    } else {
      setFullName("");
      setPhone("");
      setDocumentId("");
      setAddress("");
      setNeighborhood("");
      setCity("Bucaramanga");
      setDepartment("Santander");
    }
  };

  /* Smart match suggestion when creating a new customer whose name/phone already exists */
  const matchedCustomer = useMemo(() => {
    if (customerId !== "new") return null;
    const digits = phone.replace(/\D/g, "");
    const qName = fullName.trim().toLowerCase();
    if (digits.length >= 7) {
      const byPhone = customers.find((c) => c.phone.replace(/\D/g, "").includes(digits));
      if (byPhone) return byPhone;
    }
    if (qName.length >= 4) {
      return customers.find((c) => c.fullName.toLowerCase().includes(qName)) ?? null;
    }
    return null;
  }, [customerId, phone, fullName, customers]);

  const handleDeliveryChange = (next: DeliveryType) => {
    setDeliveryType(next);
    if (next === "taller") {
      setShippingCost(0);
    } else if (shippingCost === 0) {
      setShippingCost(12000);
    }
  };

  const resolvePickerKey = (key: string) => {
    const [pId, vId] = key.split("::");
    const p = products.find((x) => x.id === pId);
    const v = vId ? p?.variants?.find((x) => x.id === vId) : undefined;
    return { p, v };
  };

  const categoryOptions = useMemo(() => {
    const set = new Set<string>(["Trabajo a medida", ...categories]);
    for (const p of products) {
      if (p.category) set.add(p.category);
    }
    for (const l of lines) {
      if (l.category) set.add(l.category);
    }
    return Array.from(set);
  }, [categories, products, lines]);

  const updateLine = (idx: number, patch: Partial<DraftLine>) => {
    setLines((prev) =>
      prev.map((ln, i) => {
        if (i !== idx) return ln;
        const next = { ...ln, ...patch };
        if (patch.productId !== undefined) {
          if (patch.productId === "") {
            // Al cambiar de un producto del catálogo a "Otro / Trabajo especial", limpiar nombre y categoría
            if (ln.productId !== "") {
              next.customName = "";
              next.category = "Trabajo a medida";
            }
          } else {
            const { p, v } = resolvePickerKey(patch.productId);
            if (p) {
              next.customName = v ? `${p.name} — ${v.label}` : p.name;
              next.category = p.category;
              next.hue = p.hue;
              next.unitPrice = unitPriceFor(p, next.qty, v);
            }
          }
        } else if (patch.qty !== undefined && next.productId) {
          const { p, v } = resolvePickerKey(next.productId);
          if (p && !p.customQuote && p.pricingMode !== "quote") {
            next.unitPrice = unitPriceFor(p, next.qty, v);
          }
        }
        return next;
      }),
    );
  };

  const addLine = () => {
    const first = products[0];
    const firstVar = first?.variants?.[0];
    setLines((prev) => [
      ...prev,
      {
        productId: first ? (firstVar ? `${first.id}::${firstVar.id}` : first.id) : "",
        customName: first ? (firstVar ? `${first.name} — ${firstVar.label}` : first.name) : "Diseño personalizado CNC",
        category: first?.category ?? "Letreros",
        qty: 1,
        unitPrice: first ? unitPriceFor(first, 1, firstVar) : 15000,
        customNote: "",
        hue: first?.hue ?? 200,
      },
    ]);
  };

  const subtotal = lines.reduce((s, l) => s + l.qty * l.unitPrice, 0);
  const total = subtotal + (deliveryType === "envio" ? shippingCost : 0);
  const citySuggestions = useMemo(() => getCitiesForDepartment(department), [department]);

  const handleQuoteLiveShipping = async () => {
    if (!city.trim()) {
      setShipMsg("Escribe la ciudad de destino primero.");
      return;
    }
    setShipLoading(true);
    setShipMsg("");
    const pkg = estimatePackageFromItems(
      lines.map((l) => ({ category: l.category, qty: l.qty, unitPrice: l.unitPrice })),
    );
    const weight = Math.max(1, pkgWeightKg || pkg.weightKg);
    const res = await fetchLiveShippingQuotes({
      originCity,
      originDepartment,
      destinationCity: city.trim(),
      destinationDepartment: department || "Santander",
      weightKg: weight,
      lengthCm: pkg.lengthCm,
      widthCm: pkg.widthCm,
      heightCm: pkg.heightCm,
      declaredValue: Math.max(10000, subtotal || pkg.declaredValue),
      items: lines.map((l) => ({
        productId: l.productId ? l.productId.split("::")[0] : undefined,
        category: l.category,
        qty: l.qty,
        unitPrice: l.unitPrice,
      })),
    });
    setShipLoading(false);
    if (res.ok && res.quotes.length > 0) {
      setShipQuotes(res.quotes);
      const best = res.quotes[0];
      setCarrier(best.carrierName);
      setShippingCost(best.totalPrice);
    } else {
      setShipQuotes([]);
      setShipMsg(res.message || "No se obtuvieron tarifas automáticas para ese destino.");
    }
  };

  const handleSubmit = () => {
    if (!fullName.trim()) {
      setErr("Ingresa el nombre del cliente.");
      return;
    }
    if (!phone.trim()) {
      setErr("Ingresa el teléfono del cliente para contacto o envío.");
      return;
    }
    if (deliveryType === "envio" && !address.trim()) {
      setErr("Ingresa la dirección para poder generar la etiqueta de envío.");
      return;
    }
    if (!lines.length || lines.some((l) => !l.customName.trim() || l.qty < 1)) {
      setErr("Agrega al menos un producto válido.");
      return;
    }

    const hue = (fullName.charCodeAt(0) * 37 + nextOrderNumber * 19) % 360;
    const isNewCust = customerId === "new";
    const finalCustId = isNewCust ? `c-${Date.now().toString(36)}` : customerId;
    const newCustomer: CustomerProfile | undefined = isNewCust
      ? {
          id: finalCustId,
          fullName: fullName.trim(),
          phone: phone.trim(),
          documentId: documentId.trim(),
          address: address.trim() || "Recoge en taller",
          neighborhood: neighborhood.trim(),
          city: city.trim() || "Girón",
          department: department.trim() || "Santander",
          segment: lines.reduce((a, b) => a + b.qty, 0) >= 6 ? "Mayorista" : "Detal",
          hue,
        }
      : undefined;

    const orderLines: OrderLine[] = lines.map((l) => ({
      productId: l.productId ? l.productId.split("::")[0] : undefined,
      name: l.customName.trim(),
      category: l.category,
      qty: l.qty,
      unitPrice: l.unitPrice,
      customNote: l.customNote.trim() || undefined,
      hue: l.hue,
    }));

    const order: Order = {
      id: `#PC-${nextOrderNumber}`,
      customerId: finalCustId,
      customerName: fullName.trim(),
      hue,
      channel: "manual",
      deliveryType,
      paymentMethod,
      paymentPaid,
      status: "pendiente",
      placed: 0,
      createdAt: new Date().toISOString(),
      shippingCost: deliveryType === "envio" ? shippingCost : 0,
      lines: orderLines,
      shipping: {
        fullName: fullName.trim(),
        phone: phone.trim(),
        documentId: documentId.trim(),
        address: deliveryType === "envio" ? address.trim() : "Recoge en taller PIXEL CNC",
        neighborhood: neighborhood.trim(),
        city: city.trim() || "Girón",
        department: department.trim() || "Santander",
        carrier: deliveryType === "envio" ? carrier : "Recoge en taller",
        packages: 1,
        fragile,
        notes: notes.trim() || undefined,
      },
      history: [{ status: "pendiente", ago: 0, by: "Josué (Manual)" }],
    };

    onCreate(order, newCustomer);
    onClose();
  };

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[75]">
          <motion.div
            className="absolute inset-0 bg-[rgba(14,24,32,.32)] backdrop-blur-[6px] [.cb[data-theme=dark]_&]:bg-black/60"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
          />
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label="Registrar nuevo pedido"
            className="cb-float absolute bottom-3 right-3 top-3 flex w-[min(540px,calc(100vw-24px))] flex-col overflow-hidden rounded-[28px] max-sm:inset-0 max-sm:w-full max-sm:rounded-none"
            initial={{ x: "105%" }}
            animate={{ x: 0 }}
            exit={{ x: "105%" }}
            transition={{ duration: 0.5, ease: EXPO }}
          >
            <div className="flex items-center justify-between border-b border-[var(--cb-line)] px-5 py-4">
              <div>
                <h2 className="text-[20px] font-bold tracking-[-0.02em]">Nuevo pedido manual</h2>
                <p className="cb-faint text-xs">Orden #PC-{nextOrderNumber} · Registro directo de taller o WhatsApp</p>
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
              {/* 1. Datos del cliente y envío */}
              <section className="grid gap-3">
                <h3 className="text-[14px] font-bold">1. Cliente y datos de envío</h3>
                <label className="grid gap-1">
                  <span className="cb-muted text-xs font-semibold">Seleccionar cliente guardado o crear nuevo</span>
                  <select
                    className="cb-input"
                    value={customerId}
                    onChange={(e) => pickExistingCustomer(e.target.value)}
                  >
                    <option value="new">+ Cliente nuevo</option>
                    {customers.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.fullName} — {c.city} ({c.phone})
                      </option>
                    ))}
                  </select>
                </label>

                {customerId !== "new" && (
                  <p className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--cb-up-soft)] px-3 py-1.5 text-[11.5px] font-semibold text-[var(--cb-up)]">
                    <Check size={13} strokeWidth={2.6} /> Datos autocompletados de {fullName}. Puedes editarlos si cambiaron.
                  </p>
                )}

                {matchedCustomer && (
                  <div className="flex items-center justify-between gap-2 rounded-xl bg-[var(--cb-primary-soft)] px-3 py-2 text-xs text-[var(--cb-primary-ink)]">
                    <span className="inline-flex items-center gap-1.5 font-semibold">
                      <Sparkles size={13} /> Cliente guardado: <b>{matchedCustomer.fullName}</b> ({matchedCustomer.city})
                    </span>
                    <button
                      type="button"
                      onClick={() => pickExistingCustomer(matchedCustomer.id)}
                      className="rounded-full bg-[var(--cb-pill)] px-2.5 py-1 text-[11px] font-bold text-[var(--cb-on-pill)]"
                    >
                      Autocompletar
                    </button>
                  </div>
                )}

                <div className="grid gap-2.5 sm:grid-cols-2">
                  <label className="grid gap-1">
                    <span className="cb-muted text-xs font-semibold">Nombre completo / Empresa *</span>
                    <input className="cb-input" placeholder="Ej: María Fernanda Ruiz" value={fullName} onChange={(e) => setFullName(e.target.value)} />
                  </label>
                  <label className="grid gap-1">
                    <span className="cb-muted text-xs font-semibold">Teléfono / WhatsApp *</span>
                    <input className="cb-input" placeholder="Ej: 315 000 0000" value={phone} onChange={(e) => setPhone(e.target.value)} />
                  </label>
                  <label className="grid gap-1">
                    <span className="cb-muted text-xs font-semibold">Cédula o NIT (para guía)</span>
                    <input className="cb-input" placeholder="Ej: CC 1.098..." value={documentId} onChange={(e) => setDocumentId(e.target.value)} />
                  </label>
                  <label className="grid gap-1">
                    <span className="cb-muted text-xs font-semibold">Entrega</span>
                    <select className="cb-input" value={deliveryType} onChange={(e) => handleDeliveryChange(e.target.value as DeliveryType)}>
                      <option value="envio">Envío / Domicilio (genera etiqueta)</option>
                      <option value="taller">Recoge en taller (sin costo envío)</option>
                    </select>
                  </label>
                </div>

                {deliveryType === "envio" && (
                  <div className="cb-well grid gap-2.5 rounded-2xl p-3.5 sm:grid-cols-2">
                    <label className="grid gap-1 sm:col-span-2">
                      <span className="cb-muted text-xs font-semibold">Dirección exacta *</span>
                      <input className="cb-input" placeholder="Ej: Cra 33 # 52-19 Apto 401" value={address} onChange={(e) => setAddress(e.target.value)} />
                    </label>
                    <label className="grid gap-1">
                      <span className="cb-muted text-xs font-semibold">Departamento</span>
                      <select
                        className="cb-input"
                        value={normalizeDepartmentName(department)}
                        onChange={(e) => {
                          const nextDept = e.target.value;
                          setDepartment(nextDept);
                          setCity(getCapitalForDepartment(nextDept));
                          setShipQuotes([]);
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
                      <span className="cb-muted text-xs font-semibold">Ciudad / Municipio</span>
                      <select
                        className="cb-input"
                        value={normalizeCityForDepartment(department, city)}
                        onChange={(e) => {
                          setCity(e.target.value);
                          setShipQuotes([]);
                        }}
                      >
                        {citySuggestions.map((c) => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="grid gap-1">
                      <span className="cb-muted text-xs font-semibold">Barrio</span>
                      <input className="cb-input" placeholder="Ej: Cabecera" value={neighborhood} onChange={(e) => setNeighborhood(e.target.value)} />
                    </label>
                    <label className="grid gap-1">
                      <span className="cb-muted text-xs font-semibold">Peso caja aprox. (kg)</span>
                      <div className="flex gap-1.5">
                        <input
                          type="number"
                          min={1}
                          max={50}
                          className="cb-input w-20 text-center"
                          value={pkgWeightKg}
                          onChange={(e) => setPkgWeightKg(Math.max(1, Number(e.target.value) || 1))}
                        />
                        <button
                          type="button"
                          disabled={shipLoading || !city.trim()}
                          onClick={() => void handleQuoteLiveShipping()}
                          className="cb-btn cb-btn-sm cb-btn-ink flex-1"
                        >
                          {shipLoading ? <Loader2 size={13} className="animate-spin" /> : <Truck size={13} />}
                          {shipLoading ? "Cotizando..." : "Cotizar real"}
                        </button>
                      </div>
                    </label>
                    {(shipQuotes.length > 0 || shipMsg) && (
                      <div className="grid gap-1.5 rounded-xl bg-[var(--cb-surface)] p-2.5 sm:col-span-2">
                        {shipQuotes.length > 0 ? (
                          <>
                            <span className="cb-faint text-[11px] font-semibold">
                              Tarifas reales a {city.trim()} (toca una para aplicarla):
                            </span>
                            <div className="flex flex-wrap gap-1.5">
                              {shipQuotes.map((q) => {
                                const active = carrier === q.carrierName && shippingCost === q.totalPrice;
                                return (
                                  <button
                                    key={`${q.carrierCode}-${q.service}`}
                                    type="button"
                                    onClick={() => {
                                      setCarrier(q.carrierName);
                                      setShippingCost(q.totalPrice);
                                    }}
                                    className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11.5px] font-bold transition ${
                                      active
                                        ? "bg-[var(--cb-pill)] text-[var(--cb-on-pill)]"
                                        : "cb-well hover:opacity-85"
                                    }`}
                                  >
                                    <span>{q.carrierName}</span>
                                    <span>· {cop(q.totalPrice)}</span>
                                    <small className="opacity-70">({q.deliveryEstimate})</small>
                                  </button>
                                );
                              })}
                            </div>
                          </>
                        ) : (
                          <p className="text-[11.5px] font-medium text-[var(--cb-warn)]">{shipMsg}</p>
                        )}
                      </div>
                    )}
                    <label className="grid gap-1">
                      <span className="cb-muted text-xs font-semibold">Transportadora</span>
                      <select className="cb-input" value={carrier} onChange={(e) => setCarrier(e.target.value)}>
                        {CARRIERS.filter((c) => c !== "Recoge en taller").map((c) => (
                          <option key={c} value={c}>{c}</option>
                        ))}
                      </select>
                    </label>
                    <label className="grid gap-1">
                      <span className="cb-muted text-xs font-semibold">Costo envío (COP)</span>
                      <input
                        type="number"
                        inputMode="numeric"
                        min={0}
                        step={500}
                        placeholder="0"
                        className="cb-input"
                        value={shippingCost === 0 ? "" : shippingCost}
                        onChange={(e) => setShippingCost(Math.max(0, Number(e.target.value) || 0))}
                      />
                    </label>
                    <label className="flex cursor-pointer items-center gap-2 pt-1 text-[13px] font-semibold sm:col-span-2">
                      <input type="checkbox" checked={fragile} onChange={(e) => setFragile(e.target.checked)} className="h-4 w-4 accent-[var(--cb-primary)]" />
                      Marcar etiqueta como Frágil
                    </label>
                  </div>
                )}
              </section>

              {/* 2. Productos del pedido */}
              <section className="grid gap-3 border-t border-[var(--cb-line)] pt-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-[14px] font-bold">2. Productos y personalización</h3>
                  <button type="button" className="cb-btn cb-btn-sm" onClick={addLine}>
                    <Plus size={14} /> Agregar ítem
                  </button>
                </div>

                <div className="grid gap-3">
                  {lines.map((ln, idx) => (
                    <div key={idx} className="cb-well grid gap-2.5 rounded-2xl p-3">
                      <div className="flex items-center gap-2">
                        <select
                          className="cb-input h-9 flex-1 text-[13px]"
                          value={ln.productId}
                          onChange={(e) => updateLine(idx, { productId: e.target.value })}
                        >
                          {products.flatMap((p) =>
                            p.variants && p.variants.length > 0
                              ? p.variants.map((v) => (
                                  <option key={`${p.id}::${v.id}`} value={`${p.id}::${v.id}`}>
                                    {p.name} — {v.label} ({cop(v.price)}
                                    {v.wholesalePrice ? ` · ${v.minWholesale}+: ${cop(v.wholesalePrice)}` : ""})
                                  </option>
                                ))
                              : [
                                  <option key={p.id} value={p.id}>
                                    {p.name} ({cop(p.price)}
                                    {p.wholesalePrice ? ` · ${p.minWholesale}+: ${cop(p.wholesalePrice)}` : ""})
                                  </option>,
                                ],
                          )}
                          <option value="">Otro / Trabajo especial a medida...</option>
                        </select>
                        {lines.length > 1 && (
                          <button
                            type="button"
                            onClick={() => setLines((prev) => prev.filter((_, i) => i !== idx))}
                            aria-label="Quitar producto"
                            className="cb-muted grid h-9 w-9 flex-none place-items-center rounded-full hover:bg-[var(--cb-down-soft)] hover:text-[var(--cb-down)]"
                          >
                            <Trash2 size={15} />
                          </button>
                        )}
                      </div>

                      {ln.productId === "" && (
                        <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_170px]">
                          <input
                            className="cb-input h-9 text-[13px]"
                            placeholder="Nombre del trabajo especial (ej: Placa acrílica 40x30)"
                            value={ln.customName}
                            onChange={(e) => updateLine(idx, { customName: e.target.value })}
                          />
                          <select
                            aria-label="Categoría del trabajo especial"
                            className="cb-input h-9 text-[12.5px]"
                            value={ln.category}
                            onChange={(e) => updateLine(idx, { category: e.target.value })}
                          >
                            {categoryOptions.map((cat) => (
                              <option key={cat} value={cat}>
                                {cat}
                              </option>
                            ))}
                          </select>
                        </div>
                      )}

                      <div className="grid grid-cols-2 gap-2">
                        <label className="grid gap-1">
                          <span className="cb-faint text-[11px] font-semibold">Cantidad</span>
                          <input
                            type="number"
                            min={1}
                            className="cb-input h-9 text-[13px]"
                            value={ln.qty}
                            onChange={(e) => updateLine(idx, { qty: Math.max(1, Number(e.target.value) || 1) })}
                          />
                        </label>
                        <label className="grid gap-1">
                          <span className="cb-faint text-[11px] font-semibold">Precio unitario (COP)</span>
                          <input
                            type="number"
                            inputMode="numeric"
                            min={0}
                            step={500}
                            placeholder="0"
                            className="cb-input h-9 text-[13px]"
                            value={ln.unitPrice === 0 ? "" : ln.unitPrice}
                            onChange={(e) => updateLine(idx, { unitPrice: Math.max(0, Number(e.target.value) || 0) })}
                          />
                        </label>
                      </div>

                      <input
                        className="cb-input h-9 text-[13px]"
                        placeholder="Grabado / frase / color (ej: Corazón 'Abuela', Dorado espejo...)"
                        value={ln.customNote}
                        onChange={(e) => updateLine(idx, { customNote: e.target.value })}
                      />
                    </div>
                  ))}
                </div>
              </section>

              {/* 3. Pago y notas */}
              <section className="grid gap-2.5 border-t border-[var(--cb-line)] pt-4 sm:grid-cols-2">
                <label className="grid gap-1">
                  <span className="cb-muted text-xs font-semibold">Método de pago</span>
                  <select className="cb-input" value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value)}>
                    {PAYMENTS.map((p) => (
                      <option key={p} value={p}>{p}</option>
                    ))}
                  </select>
                </label>
                <label className="flex cursor-pointer items-center gap-2 pt-5 text-[13.5px] font-semibold">
                  <input type="checkbox" checked={paymentPaid} onChange={(e) => setPaymentPaid(e.target.checked)} className="h-4 w-4 accent-[var(--cb-primary)]" />
                  Pago confirmado / anticipo recibido
                </label>
                <label className="grid gap-1 sm:col-span-2">
                  <span className="cb-muted text-xs font-semibold">Nota de entrega (aparece en la etiqueta)</span>
                  <input className="cb-input" placeholder="Ej: Entregar en horario de la tarde..." value={notes} onChange={(e) => setNotes(e.target.value)} />
                </label>
              </section>

              {err && <p className="text-[13px] font-semibold text-[var(--cb-down)]">{err}</p>}
            </div>

            {/* Footer totals + Save */}
            <div className="flex items-center justify-between gap-3 border-t border-[var(--cb-line)] px-5 py-3.5">
              <div>
                <div className="cb-faint text-xs">Total del pedido</div>
                <div className="text-[20px] font-bold tracking-tight">{cop(total)} COP</div>
              </div>
              <div className="flex gap-2">
                <button type="button" className="cb-btn cb-btn-ghost" onClick={onClose}>
                  Cancelar
                </button>
                <button type="button" className="cb-btn cb-btn-ink" onClick={handleSubmit}>
                  <Plus size={16} /> Guardar pedido
                </button>
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
