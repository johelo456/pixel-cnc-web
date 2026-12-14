"use client";

import * as React from "react";
import { useEffect, useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import { Minus, Plus, Sparkles } from "lucide-react";
import { cn } from "@/lib/utils";

export interface OrderItemCardProps {
  className?: string;
  imageUrl: string;
  title: string;
  details: string[];
  priceLabel?: string;
  promoPill?: string;
  quantity?: number;
  initialQuantity?: number;
  onQuantityChange?: (quantity: number) => void;
  onCardClick?: () => void;
  onPillClick?: () => void;
  imageAlt?: string;
}

/**
 * Promo / Spotlight Card (adapted from item-card.tsx)
 * Used in the PIXEL CNC Temu storefront when Josué marks a product as "Promoción destacada".
 */
export function OrderItemCard({
  className,
  imageUrl,
  title,
  details,
  priceLabel,
  promoPill = "Promo PIXEL",
  quantity: controlledQty,
  initialQuantity = 0,
  onQuantityChange,
  onCardClick,
  onPillClick,
  imageAlt = "Imagen de producto",
}: OrderItemCardProps) {
  const [internalQty, setInternalQty] = useState(initialQuantity);
  const quantity = controlledQty !== undefined ? controlledQty : internalQty;

  useEffect(() => {
    if (controlledQty !== undefined) setInternalQty(controlledQty);
  }, [controlledQty]);

  const handleQuantityChange = (newQuantity: number) => {
    if (newQuantity >= 0) {
      if (controlledQty === undefined) setInternalQty(newQuantity);
      onQuantityChange?.(newQuantity);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, ease: "easeOut" }}
      onClick={onCardClick}
      className={cn(
        "relative flex items-center gap-3.5 p-3.5 sm:p-4 w-full rounded-[24px] text-white overflow-hidden select-none",
        "bg-gradient-to-br from-[#ff6a14] via-[#f75a01] to-[#c93e00]",
        "shadow-lg shadow-orange-500/20",
        onCardClick && "cursor-pointer",
        className,
      )}
    >
      {/* Background Glow */}
      <div className="pointer-events-none absolute -top-6 -left-6 w-2/3 h-2/3 bg-white/15 rounded-full blur-3xl" />

      {/* Product Thumbnail */}
      <motion.img
        src={imageUrl}
        alt={imageAlt}
        className="relative z-10 w-[76px] h-[76px] sm:w-20 sm:h-20 flex-none object-cover rounded-2xl shadow-md bg-white/15 ring-1 ring-white/25"
        whileHover={{ scale: 1.04 }}
      />

      {/* Details */}
      <div className="flex-grow min-w-0 z-10">
        <h3 className="font-bold text-[15px] sm:text-base leading-tight line-clamp-2">{title}</h3>
        {priceLabel && <p className="mt-0.5 text-[15px] font-extrabold tracking-tight text-white">{priceLabel}</p>}
        {details.map((detail, index) => (
          <p key={index} className="text-[12px] text-white/85 truncate leading-snug">
            {detail}
          </p>
        ))}
        <motion.button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onPillClick ? onPillClick() : onCardClick?.();
          }}
          whileTap={{ scale: 0.95 }}
          className="mt-1.5 inline-flex items-center gap-1 px-2.5 py-0.5 text-[11px] font-bold bg-white/20 backdrop-blur-sm rounded-full hover:bg-white/30 transition-colors cursor-pointer"
        >
          <Sparkles className="w-3 h-3" />
          {promoPill}
        </motion.button>
      </div>

      {/* Quantity Stepper */}
      <div
        className="flex flex-col sm:flex-row items-center gap-1 sm:gap-1.5 z-10 flex-none"
        onClick={(e) => e.stopPropagation()}
      >
        {quantity > 0 ? (
          <>
            <motion.button
              type="button"
              onClick={() => handleQuantityChange(quantity - 1)}
              whileTap={{ scale: 0.9 }}
              className="p-1.5 sm:p-2 bg-white/20 hover:bg-white/30 rounded-xl cursor-pointer transition-colors"
              aria-label="Reducir cantidad"
            >
              <Minus className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            </motion.button>

            <div className="relative w-7 h-7 flex items-center justify-center font-extrabold text-[15px]">
              <AnimatePresence mode="popLayout">
                <motion.span
                  key={quantity}
                  initial={{ y: 8, opacity: 0 }}
                  animate={{ y: 0, opacity: 1 }}
                  exit={{ y: -8, opacity: 0 }}
                  transition={{ duration: 0.18 }}
                  className="absolute"
                >
                  {quantity}
                </motion.span>
              </AnimatePresence>
            </div>

            <motion.button
              type="button"
              onClick={() => handleQuantityChange(quantity + 1)}
              whileTap={{ scale: 0.9 }}
              className="p-1.5 sm:p-2 bg-white text-[#d94600] hover:bg-white/90 rounded-xl cursor-pointer shadow-sm transition-colors"
              aria-label="Aumentar cantidad"
            >
              <Plus className="w-3.5 h-3.5 sm:w-4 sm:h-4" strokeWidth={2.6} />
            </motion.button>
          </>
        ) : (
          <motion.button
            type="button"
            onClick={() => handleQuantityChange(1)}
            whileTap={{ scale: 0.92 }}
            className="flex h-10 w-10 items-center justify-center rounded-2xl bg-white text-[#d94600] shadow-md hover:bg-white/95 cursor-pointer"
            aria-label={`Agregar ${title} al carrito`}
          >
            <Plus className="w-5 h-5" strokeWidth={2.8} />
          </motion.button>
        )}
      </div>
    </motion.div>
  );
}
