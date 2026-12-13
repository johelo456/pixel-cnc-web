"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Check, Copy, Package, Printer, ShieldAlert, Truck, X } from "lucide-react";
import {
  CARRIERS,
  cop,
  orderTotal,
  orderUnits,
  type Order,
  type SenderConfig,
} from "@/lib/pixel-cnc-data";

const EXPO: [number, number, number, number] = [0.16, 1, 0.3, 1];

/** Deterministic Code-128-style visual barcode SVG from the order ID */
function OrderBarcode({ code }: { code: string }) {
  const clean = code.replace(/[^A-Z0-9]/gi, "").toUpperCase() || "PC1000";
  const bars: { x: number; w: number }[] = [];
  let x = 4;
  for (let i = 0; i < clean.length * 4 + 8; i++) {
    const ch = clean.charCodeAt(i % clean.length);
    const w = ((ch * (i + 3) + i * 7) % 3) + 1;
    const gap = ((ch + i * 5) % 2) + 1.5;
    bars.push({ x, w });
    x += w + gap;
  }
  return (
    <svg
      viewBox={`0 0 ${Math.ceil(x + 4)} 42`}
      className="h-10 w-full max-w-[220px]"
      aria-label={`Código de orden ${code}`}
    >
      {bars.map((b, i) => (
        <rect key={i} x={b.x} y={0} width={b.w} height={34} fill="#111111" />
      ))}
    </svg>
  );
}

interface ShippingLabelModalProps {
  order: Order | null;
  sender: SenderConfig;
  onClose: () => void;
  onUpdateShipping?: (orderId: string, patch: Partial<Order["shipping"]>) => void;
  toast: (msg: string) => void;
}

export function ShippingLabelModal({
  order,
  sender,
  onClose,
  onUpdateShipping,
  toast,
}: ShippingLabelModalProps) {
  const [copied, setCopied] = useState(false);

  if (!order) return null;

  const s = order.shipping;
  const isContraentrega = order.paymentMethod.toLowerCase().includes("contraentrega");
  const totalCop = orderTotal(order);

  const copySummary = () => {
    const text = [
      `ETIQUETA DE ENVÍO — ${sender.storeName} (${order.id})`,
      `Transportadora: ${s.carrier}${s.guideNumber ? ` | Guía: ${s.guideNumber}` : ""}`,
      `DESTINATARIO: ${s.fullName}`,
      `Tel: ${s.phone} | Doc: ${s.documentId || "N/A"}`,
      `Dirección: ${s.address}${s.neighborhood ? `, Barrio ${s.neighborhood}` : ""}`,
      `Ciudad: ${s.city}, ${s.department}`,
      `Paquetes: ${s.packages} | ${s.fragile ? "FRÁGIL (Corte láser)" : "Estándar"}`,
      isContraentrega ? `COBRAR CONTRAENTREGA: ${cop(totalCop)} COP` : "ENVÍO / PEDIDO PAGO",
      s.notes ? `Nota: ${s.notes}` : "",
    ]
      .filter(Boolean)
      .join("\n");

    navigator.clipboard?.writeText(text).then(() => {
      setCopied(true);
      toast("Datos de envío copiados al portapapeles");
      window.setTimeout(() => setCopied(false), 1800);
    });
  };

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-[80] flex items-center justify-center p-3 sm:p-5">
        <motion.div
          className="absolute inset-0 bg-black/55 backdrop-blur-[6px]"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
        />

        <motion.div
          role="dialog"
          aria-modal="true"
          aria-label={`Etiqueta de envío ${order.id}`}
          className="cb-float relative z-10 flex max-h-[94dvh] w-full max-w-[780px] flex-col overflow-hidden rounded-[26px]"
          initial={{ opacity: 0, scale: 0.96, y: 14 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.97, y: 8 }}
          transition={{ duration: 0.4, ease: EXPO }}
        >
          {/* Modal header */}
          <div className="flex items-center justify-between gap-3 border-b border-[var(--cb-line)] px-5 py-4">
            <div className="flex items-center gap-2.5">
              <span className="cb-well grid h-9 w-9 place-items-center rounded-xl text-[var(--cb-primary)]">
                <Truck size={18} />
              </span>
              <div>
                <h2 className="text-[18px] font-bold leading-tight">Etiqueta de envío · {order.id}</h2>
                <p className="cb-faint text-xs">Formato térmico 10×15 cm / A6 listo para imprimir o guardar PDF</p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Cerrar"
              className="cb-muted grid h-9 w-9 place-items-center rounded-full hover:bg-[var(--cb-well)] hover:text-[var(--cb-text)]"
            >
              <X size={18} />
            </button>
          </div>

          {/* Content: Quick edits on left + Print-Ready Label on right */}
          <div className="cb-scroll grid flex-1 gap-5 overflow-y-auto p-5 md:grid-cols-[minmax(0,250px)_1fr]">
            {/* Left quick-adjust controls (excluded from @media print) */}
            <div className="grid content-start gap-3">
              <p className="cb-muted text-xs font-semibold uppercase tracking-[0.05em]">Ajustes de despacho</p>
              <label className="grid gap-1">
                <span className="cb-muted text-xs font-semibold">Transportadora</span>
                <select
                  className="cb-input h-9 text-[13px]"
                  value={s.carrier}
                  onChange={(e) => onUpdateShipping?.(order.id, { carrier: e.target.value })}
                >
                  {CARRIERS.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </label>
              <label className="grid gap-1">
                <span className="cb-muted text-xs font-semibold">Número de guía (opcional)</span>
                <input
                  className="cb-input h-9 text-[13px]"
                  placeholder="Ej: 7001928374"
                  value={s.guideNumber || ""}
                  onChange={(e) => onUpdateShipping?.(order.id, { guideNumber: e.target.value })}
                />
              </label>
              <div className="grid grid-cols-2 gap-2">
                <label className="grid gap-1">
                  <span className="cb-muted text-xs font-semibold">Paquetes</span>
                  <input
                    type="number"
                    min={1}
                    max={20}
                    className="cb-input h-9 text-[13px]"
                    value={s.packages}
                    onChange={(e) =>
                      onUpdateShipping?.(order.id, { packages: Math.max(1, Number(e.target.value) || 1) })
                    }
                  />
                </label>
                <label className="flex cursor-pointer items-end gap-2 pb-2 text-[13px] font-semibold">
                  <input
                    type="checkbox"
                    checked={s.fragile}
                    onChange={(e) => onUpdateShipping?.(order.id, { fragile: e.target.checked })}
                    className="h-4 w-4 accent-[var(--cb-primary)]"
                  />
                  Frágil
                </label>
              </div>
              <label className="grid gap-1">
                <span className="cb-muted text-xs font-semibold">Nota en etiqueta</span>
                <input
                  className="cb-input h-9 text-[13px]"
                  placeholder="Ej: No doblar, llamar antes..."
                  value={s.notes || ""}
                  onChange={(e) => onUpdateShipping?.(order.id, { notes: e.target.value })}
                />
              </label>
            </div>

            {/* Right: Crisp Print-Ready Physical Label (#pixel-shipping-label) */}
            <div className="flex justify-center">
              <div
                id="pixel-shipping-label"
                className="w-full max-w-[390px] rounded-2xl border-2 border-[#151515] bg-white p-4 text-[#111111] shadow-md"
              >
                {/* Header strip */}
                <div className="flex items-center justify-between gap-2 border-b-2 border-[#151515] pb-3">
                  <div className="flex items-center gap-2.5">
                    <div className="grid h-10 w-10 place-items-center rounded-lg bg-[#151515] p-1.5">
                      <img src="/images/logo_pixel_cnc.svg" alt="PIXEL CNC" className="h-full w-full object-contain" />
                    </div>
                    <div>
                      <div className="text-[15px] font-extrabold tracking-tight leading-none">{sender.storeName}</div>
                      <div className="mt-0.5 text-[11px] font-semibold text-[#555555]">Taller de Corte Láser &amp; CNC</div>
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="inline-block rounded bg-[#151515] px-2 py-0.5 text-[11px] font-bold uppercase text-white">
                      {s.carrier}
                    </div>
                    <div className="mt-1 text-[11px] font-bold">{order.id}</div>
                  </div>
                </div>

                {/* REMITENTE */}
                <div className="border-b border-dashed border-[#999999] py-2.5 text-[11.5px] leading-snug">
                  <div className="text-[10px] font-extrabold uppercase tracking-wider text-[#555555]">Remitente</div>
                  <div className="font-bold">
                    {sender.storeName} · {sender.ownerName}
                  </div>
                  <div>
                    {sender.address} — {sender.city}, {sender.department}
                  </div>
                  <div>
                    Tel: {sender.phone} · {sender.documentId}
                  </div>
                </div>

                {/* DESTINATARIO (Big & ultra-readable for couriers!) */}
                <div className="border-b-2 border-[#151515] py-3">
                  <div className="text-[10px] font-extrabold uppercase tracking-wider text-[#555555]">
                    Destinatario (Entregar a)
                  </div>
                  <div className="mt-0.5 text-[18px] font-extrabold leading-tight">{s.fullName}</div>
                  <div className="mt-1 text-[13.5px] font-bold">
                    {s.address}
                    {s.neighborhood ? ` · Barrio ${s.neighborhood}` : ""}
                  </div>
                  <div className="text-[14px] font-extrabold uppercase tracking-tight">
                    {s.city}, {s.department}
                  </div>
                  <div className="mt-1.5 flex flex-wrap gap-x-4 gap-y-0.5 text-[12px] font-semibold text-[#333333]">
                    <span>Tel: {s.phone}</span>
                    {s.documentId ? <span>Doc: {s.documentId}</span> : null}
                  </div>
                </div>

                {/* Package meta + Payment status */}
                <div className="grid grid-cols-2 gap-2 border-b border-[#cccccc] py-2.5 text-[11.5px]">
                  <div className="rounded-lg bg-[#f4f4f5] p-2">
                    <div className="text-[10px] font-bold uppercase text-[#555555]">Contenido</div>
                    <div className="font-bold">
                      {orderUnits(order)} pza(s) · {s.packages} bulto(s)
                    </div>
                  </div>
                  <div
                    className={`rounded-lg p-2 ${
                      isContraentrega ? "bg-[#151515] text-white" : "bg-[#f4f4f5] text-[#111111]"
                    }`}
                  >
                    <div className="text-[10px] font-bold uppercase opacity-75">Cobro</div>
                    <div className="font-extrabold">
                      {isContraentrega ? `Cobrar ${cop(totalCop)}` : "PEDIDO PAGO"}
                    </div>
                  </div>
                </div>

                {/* Fragile + Notes */}
                {(s.fragile || s.notes) && (
                  <div className="mt-2.5 flex items-start gap-2 rounded-lg border border-[#151515] px-2.5 py-2 text-[11.5px]">
                    {s.fragile ? <ShieldAlert size={16} className="mt-0.5 flex-none" /> : <Package size={16} className="mt-0.5 flex-none" />}
                    <div>
                      {s.fragile && <span className="font-extrabold uppercase">FRÁGIL — MANEJAR CON CUIDADO. </span>}
                      <span>{s.notes || "Artículos artesanales en madera / corte láser."}</span>
                    </div>
                  </div>
                )}

                {/* Barcode & Guide */}
                <div className="mt-3 flex flex-col items-center pt-1">
                  <OrderBarcode code={s.guideNumber || order.id} />
                  <div className="mt-0.5 font-mono text-[11px] font-bold tracking-widest">
                    {s.guideNumber ? `GUÍA ${s.guideNumber}` : `ORDEN ${order.id}`}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Footer buttons */}
          <div className="flex flex-wrap items-center justify-end gap-2 border-t border-[var(--cb-line)] px-5 py-3.5">
            <button type="button" className="cb-btn" onClick={copySummary}>
              {copied ? <Check size={15} /> : <Copy size={15} />}
              {copied ? "Copiado" : "Copiar texto"}
            </button>
            <button type="button" className="cb-btn cb-btn-ink" onClick={() => window.print()}>
              <Printer size={15} />
              Imprimir / Guardar PDF
            </button>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}
