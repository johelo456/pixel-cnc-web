"use client";

import type { ReactNode } from "react";
import { ArrowLeft, ArrowRight, Check, Sparkles, X } from "lucide-react";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import {
  ADMIN_UPDATE_TOUR,
  CURRENT_RELEASE_LABEL,
  type AdminTourView,
  type UpdateIllustrationId,
} from "@/lib/admin-updates";

/**
 * Mini ilustraciones vectoriales limpias y a medida (0 URLs externas, 100% compatibles con CSP
 * y con la estética PIXEL CNC en modo claro y oscuro).
 */
function StepIllustration({ id }: { id: UpdateIllustrationId }) {
  return (
    <div className="relative overflow-hidden rounded-xl bg-gradient-to-br from-[#141414] via-[#1c1816] to-[#29170d] p-2.5 ring-1 ring-white/10">
      {id === "shipping-quotes" && (
        <svg viewBox="0 0 260 92" className="block h-[84px] w-full" aria-hidden="true">
          <rect x="10" y="10" width="240" height="72" rx="11" fill="rgba(255,255,255,0.06)" />
          <text x="22" y="27" fill="#a1a1aa" fontSize="8" fontWeight="700" fontFamily="sans-serif">Girón (SN) → Bogotá (DC) · Envia.com</text>
          <rect x="20" y="34" width="106" height="19" rx="6" fill="rgba(91,233,168,0.16)" stroke="#5be9a8" strokeWidth="1" />
          <text x="27" y="46.5" fill="#ffffff" fontSize="8" fontWeight="800" fontFamily="sans-serif">TCC · $16.430</text>
          <rect x="134" y="34" width="106" height="19" rx="6" fill="rgba(255,255,255,0.08)" />
          <text x="141" y="46.5" fill="#e4e4e7" fontSize="8" fontWeight="700" fontFamily="sans-serif">InterRap · $16.940</text>
          <rect x="20" y="57" width="106" height="19" rx="6" fill="rgba(255,255,255,0.08)" />
          <text x="27" y="69.5" fill="#e4e4e7" fontSize="8" fontWeight="700" fontFamily="sans-serif">Servientr · $18.200</text>
          <rect x="134" y="57" width="106" height="19" rx="6" fill="rgba(247,90,1,0.22)" />
          <text x="141" y="69.5" fill="#ffd2b8" fontSize="8" fontWeight="700" fontFamily="sans-serif">Coordin. · $19.340</text>
        </svg>
      )}

      {id === "real-analytics" && (
        <svg viewBox="0 0 260 92" className="block h-[84px] w-full" aria-hidden="true">
          <rect x="8" y="8" width="244" height="76" rx="10" fill="rgba(255,255,255,0.04)" />
          <line x1="22" y1="68" x2="238" y2="68" stroke="rgba(255,255,255,0.14)" strokeDasharray="3 3" />
          <rect x="30" y="46" width="16" height="22" rx="5" fill="rgba(255,255,255,0.16)" />
          <rect x="56" y="38" width="16" height="30" rx="5" fill="rgba(255,255,255,0.2)" />
          <rect x="82" y="50" width="16" height="18" rx="5" fill="rgba(255,255,255,0.16)" />
          <rect x="108" y="30" width="16" height="38" rx="5" fill="rgba(255,255,255,0.24)" />
          <rect x="134" y="20" width="18" height="48" rx="6" fill="#F75A01" />
          <circle cx="143" cy="27" r="3.2" fill="#ffffff" />
          <rect x="174" y="20" width="60" height="46" rx="9" fill="rgba(255,255,255,0.07)" />
          <circle cx="204" cy="43" r="15" fill="none" stroke="rgba(255,255,255,0.12)" strokeWidth="6" />
          <circle cx="204" cy="43" r="15" fill="none" stroke="#5be9a8" strokeWidth="6" strokeDasharray="64 36" strokeLinecap="round" transform="rotate(-90 204 43)" />
          <text x="204" y="46" textAnchor="middle" fill="#ffffff" fontSize="8.5" fontWeight="700" fontFamily="sans-serif">100%</text>
        </svg>
      )}

      {id === "quote-to-product" && (
        <svg viewBox="0 0 260 92" className="block h-[84px] w-full" aria-hidden="true">
          <rect x="10" y="12" width="102" height="68" rx="10" fill="rgba(255,255,255,0.07)" />
          <text x="20" y="30" fill="#a1a1aa" fontSize="8" fontWeight="700" fontFamily="sans-serif">MDF 3mm · 42×50</text>
          <text x="20" y="50" fill="#ffffff" fontSize="14" fontWeight="800" fontFamily="sans-serif">$11.500</text>
          <rect x="20" y="58" width="66" height="12" rx="6" fill="rgba(91,233,168,0.18)" />
          <text x="53" y="67" textAnchor="middle" fill="#5be9a8" fontSize="7.5" fontWeight="700" fontFamily="sans-serif">~50% margen</text>
          <path d="M 118 46 H 140 M 135 41 L 141 46 L 135 51" stroke="#F75A01" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" fill="none" />
          <rect x="148" y="12" width="102" height="68" rx="10" fill="rgba(247,90,1,0.14)" stroke="rgba(247,90,1,0.5)" />
          <rect x="158" y="22" width="28" height="28" rx="7" fill="#F75A01" />
          <circle cx="172" cy="36" r="5" fill="none" stroke="#ffffff" strokeWidth="1.8" />
          <text x="193" y="33" fill="#ffffff" fontSize="8.5" fontWeight="800" fontFamily="sans-serif">Catálogo</text>
          <text x="193" y="45" fill="#ffd2b8" fontSize="7.5" fontFamily="sans-serif">+ Subir foto</text>
          <rect x="158" y="58" width="82" height="13" rx="6.5" fill="#ffffff" />
          <text x="199" y="67.5" textAnchor="middle" fill="#121212" fontSize="7.5" fontWeight="800" fontFamily="sans-serif">Publicar en tienda</text>
        </svg>
      )}

      {id === "edit-orders" && (
        <svg viewBox="0 0 260 92" className="block h-[84px] w-full" aria-hidden="true">
          <rect x="14" y="10" width="232" height="72" rx="10" fill="rgba(255,255,255,0.06)" />
          <text x="26" y="29" fill="#ffffff" fontSize="10" fontWeight="800" fontFamily="sans-serif">Orden #PC-1052</text>
          <rect x="176" y="18" width="58" height="16" rx="8" fill="#F75A01" />
          <text x="205" y="29" textAnchor="middle" fill="#ffffff" fontSize="7.5" fontWeight="800" fontFamily="sans-serif">✎ Editar</text>
          <line x1="26" y1="40" x2="234" y2="40" stroke="rgba(255,255,255,0.1)" />
          <text x="26" y="55" fill="#d4d4d8" fontSize="8.5" fontFamily="sans-serif">Otro / Trabajo especial láser</text>
          <rect x="170" y="45" width="64" height="16" rx="5" fill="rgba(255,255,255,0.12)" stroke="#5be9a8" strokeWidth="1.2" />
          <text x="202" y="56" textAnchor="middle" fill="#5be9a8" fontSize="8.5" fontWeight="800" fontFamily="sans-serif">$45.000</text>
          <text x="26" y="72" fill="#a1a1aa" fontSize="7.5" fontFamily="sans-serif">Precios, envío, guía y datos editables en vivo</text>
        </svg>
      )}

      {id === "new-product-push" && (
        <svg viewBox="0 0 260 92" className="block h-[84px] w-full" aria-hidden="true">
          <rect x="18" y="16" width="224" height="60" rx="14" fill="rgba(255,255,255,0.09)" stroke="rgba(255,255,255,0.14)" />
          <rect x="30" y="28" width="36" height="36" rx="10" fill="#F75A01" />
          <text x="48" y="50" textAnchor="middle" fill="#ffffff" fontSize="14" fontWeight="800" fontFamily="sans-serif">✦</text>
          <text x="76" y="39" fill="#ffffff" fontSize="9.5" fontWeight="800" fontFamily="sans-serif">¡Nuevo producto en PIXEL CNC!</text>
          <text x="76" y="52" fill="#d4d4d8" fontSize="8" fontFamily="sans-serif">Rosa en madera · Desde $10.000 COP</text>
          <rect x="76" y="58" width="96" height="11" rx="5.5" fill="rgba(91,233,168,0.18)" />
          <text x="124" y="66" textAnchor="middle" fill="#5be9a8" fontSize="7" fontWeight="700" fontFamily="sans-serif">Push enviado a clientes</text>
        </svg>
      )}

      {id === "security-shortcut" && (
        <svg viewBox="0 0 260 92" className="block h-[84px] w-full" aria-hidden="true">
          <rect x="14" y="14" width="110" height="64" rx="12" fill="rgba(255,255,255,0.07)" />
          <circle cx="42" cy="46" r="16" fill="#F75A01" />
          <text x="42" y="50" textAnchor="middle" fill="#ffffff" fontSize="9.5" fontWeight="800" fontFamily="sans-serif">×5</text>
          <text x="66" y="42" fill="#ffffff" fontSize="8.5" fontWeight="800" fontFamily="sans-serif">5 toques</text>
          <text x="66" y="54" fill="#d4d4d8" fontSize="7.5" fontFamily="sans-serif">al logo PWA</text>
          <rect x="136" y="14" width="110" height="64" rx="12" fill="rgba(91,233,168,0.12)" stroke="rgba(91,233,168,0.35)" />
          <text x="191" y="39" textAnchor="middle" fill="#5be9a8" fontSize="14" fontWeight="800" fontFamily="sans-serif">7 días</text>
          <text x="191" y="53" textAnchor="middle" fill="#ffffff" fontSize="8" fontWeight="700" fontFamily="sans-serif">Sesión segura</text>
          <text x="191" y="64" textAnchor="middle" fill="#a1a1aa" fontSize="7" fontFamily="sans-serif">RLS + CSP + HSTS</text>
        </svg>
      )}
    </div>
  );
}

interface AdminUpdatesTourButtonProps {
  open: boolean;
  stepIndex: number;
  hasUnseen: boolean;
  portalContainer: HTMLElement | null;
  onToggleOpen: () => void;
  onStepChange: (nextIndex: number, targetView: AdminTourView) => void;
  onDismiss: () => void;
}

export function AdminUpdatesTourButton({
  open,
  stepIndex,
  hasUnseen,
  portalContainer,
  onToggleOpen,
  onStepChange,
  onDismiss,
}: AdminUpdatesTourButtonProps) {
  const safeIndex = Math.max(0, Math.min(ADMIN_UPDATE_TOUR.length - 1, stepIndex));
  const step = ADMIN_UPDATE_TOUR[safeIndex];
  const isFirst = safeIndex === 0;
  const isLast = safeIndex === ADMIN_UPDATE_TOUR.length - 1;

  return (
    <TooltipProvider delayDuration={0}>
      <Tooltip open={open}>
        <TooltipTrigger asChild>
          <button
            type="button"
            onClick={onToggleOpen}
            aria-label="Ver novedades y tutoriales de esta actualización"
            title="Ver tutorial de nuevas funciones"
            className="cb-btn cb-btn-sm relative"
          >
            <Sparkles size={14} className={hasUnseen ? "text-[#F75A01]" : undefined} />
            <span className="max-md:hidden">Novedades</span>
            {hasUnseen && !open && (
              <span
                className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full bg-[#F75A01] ring-2 ring-[var(--cb-bg)]"
                aria-hidden="true"
              />
            )}
          </button>
        </TooltipTrigger>

        <TooltipContent
          side="bottom"
          align="end"
          sideOffset={10}
          showArrow
          container={portalContainer}
          className="w-[min(330px,calc(100vw-24px))] max-w-none rounded-[22px] border-[var(--cb-line-2)] bg-[var(--cb-float)] p-3.5 text-[var(--cb-text)] shadow-[var(--cb-shadow-pop)]"
          arrowClassName="fill-[var(--cb-float)]"
          onEscapeKeyDown={onDismiss}
          onPointerDownOutside={(e) => {
            // Permitir interactuar dentro del panel sin cerrar involuntariamente al navegar
            e.preventDefault();
          }}
        >
          <div className="grid gap-3">
            {/* Header row */}
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#F75A01]/12 px-2.5 py-0.5 text-[11px] font-bold text-[#F75A01]">
                <Sparkles size={11} />
                {CURRENT_RELEASE_LABEL} · {safeIndex + 1}/{ADMIN_UPDATE_TOUR.length}
              </span>
              <button
                type="button"
                onClick={onDismiss}
                aria-label="Cerrar tutorial"
                className="cb-muted grid h-7 w-7 place-items-center rounded-full hover:bg-[var(--cb-well)]"
              >
                <X size={14} />
              </button>
            </div>

            {/* Custom themed SVG visual */}
            <StepIllustration id={step.illustration} />

            {/* Text */}
            <div className="grid gap-1">
              <span className="cb-faint text-[10.5px] font-bold uppercase tracking-wider">
                {step.badge}
              </span>
              <h3 className="text-[14.5px] font-bold leading-snug text-[var(--cb-text)]">
                {step.title}
              </h3>
              <p className="cb-muted text-[12.5px] leading-relaxed">{step.description}</p>
              <p className="mt-1 rounded-xl bg-[var(--cb-well)] px-2.5 py-1.5 text-[11.5px] font-medium text-[var(--cb-text)]">
                💡 {step.tip}
              </p>
            </div>

            {/* Progress dots + navigation */}
            <div className="flex items-center justify-between gap-2 border-t border-[var(--cb-line)] pt-2.5">
              <div className="flex items-center gap-1.5" role="tablist" aria-label="Pasos del tutorial">
                {ADMIN_UPDATE_TOUR.map((s, idx) => (
                  <button
                    key={s.id}
                    type="button"
                    aria-label={`Ir al paso ${idx + 1}: ${s.title}`}
                    onClick={() => onStepChange(idx, s.targetView)}
                    className={`h-2 rounded-full transition-all ${
                      idx === safeIndex
                        ? "w-5 bg-[#F75A01]"
                        : "w-2 bg-[var(--cb-line-2)] hover:bg-[var(--cb-muted)]"
                    }`}
                  />
                ))}
              </div>

              <div className="flex items-center gap-1.5">
                {!isFirst ? (
                  <button
                    type="button"
                    onClick={() => {
                      const prev = ADMIN_UPDATE_TOUR[safeIndex - 1];
                      onStepChange(safeIndex - 1, prev.targetView);
                    }}
                    className="cb-btn cb-btn-ghost cb-btn-sm px-2.5 text-xs"
                  >
                    <ArrowLeft size={13} /> Atrás
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={onDismiss}
                    className="cb-btn cb-btn-ghost cb-btn-sm px-2.5 text-xs"
                  >
                    Omitir
                  </button>
                )}

                {!isLast ? (
                  <button
                    type="button"
                    onClick={() => {
                      const next = ADMIN_UPDATE_TOUR[safeIndex + 1];
                      onStepChange(safeIndex + 1, next.targetView);
                    }}
                    className="cb-btn cb-btn-ink cb-btn-sm px-3 text-xs"
                  >
                    Siguiente <ArrowRight size={13} />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={onDismiss}
                    className="cb-btn cb-btn-ink cb-btn-sm px-3 text-xs"
                  >
                    <Check size={13} /> ¡Entendido!
                  </button>
                )}
              </div>
            </div>
          </div>
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}

/**
 * Tooltip contextual reutilizable para explicar funciones nuevas al pasar el mouse o enfocar.
 */
export function FeatureHintTooltip({
  title,
  description,
  badge = "Nuevo",
  side = "top",
  children,
}: {
  title: string;
  description: string;
  badge?: string;
  side?: "top" | "bottom" | "left" | "right";
  children: ReactNode;
}) {
  return (
    <TooltipProvider delayDuration={180}>
      <Tooltip>
        <TooltipTrigger asChild>{children}</TooltipTrigger>
        <TooltipContent
          side={side}
          showArrow
          className="max-w-[260px] rounded-2xl border-black/10 bg-[#14171a] px-3.5 py-2.5 text-white shadow-xl"
          arrowClassName="fill-[#14171a]"
        >
          <div className="space-y-1">
            <div className="flex items-center gap-1.5">
              <span className="rounded-full bg-[#F75A01] px-2 py-px text-[10px] font-bold uppercase tracking-wide text-white">
                {badge}
              </span>
              <p className="text-[12.5px] font-bold leading-tight text-white">{title}</p>
            </div>
            <p className="text-[11.5px] leading-relaxed text-white/80">{description}</p>
          </div>
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}
