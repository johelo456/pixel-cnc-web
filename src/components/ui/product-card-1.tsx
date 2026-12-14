"use client";

import * as React from "react";
import { motion } from "motion/react";
import { Heart, ShieldCheck, ShoppingCart, Star } from "lucide-react";
import { cn } from "@/lib/utils";
import { Checkbox } from "@/components/ui/checkbox";
import { Button } from "@/components/ui/button";

export interface ProductCardProps {
  className?: string;
  imageUrl: string;
  title: string;
  rating: number;
  ratingsCount: number;
  reviewsCount: number;
  specifications: string[];
  price: number;
  originalPrice?: number;
  isAssured?: boolean;
  wholesaleOffer?: string;
  quoteLabel?: string;
  isQuote?: boolean;
  isWishlisted?: boolean;
  onToggleWishlist?: () => void;
  onAddToCart?: () => void;
  onInspect?: () => void;
  showCompare?: boolean;
}

const ProductCard = React.forwardRef<HTMLDivElement, ProductCardProps>(
  (
    {
      className,
      imageUrl,
      title,
      rating,
      ratingsCount,
      reviewsCount,
      specifications,
      price,
      originalPrice,
      isAssured = true,
      wholesaleOffer,
      quoteLabel,
      isQuote = false,
      isWishlisted: controlledWish,
      onToggleWishlist,
      onAddToCart,
      onInspect,
      showCompare = false,
    },
    ref,
  ) => {
    const [internalWish, setInternalWish] = React.useState(false);
    const wishlisted = controlledWish !== undefined ? controlledWish : internalWish;

    const formatCop = (val: number) => `$${Math.round(val).toLocaleString("es-CO")}`;
    const formatNum = (val: number) => Math.round(val).toLocaleString("es-CO");

    const discount =
      originalPrice && originalPrice > price
        ? Math.round(((originalPrice - price) / originalPrice) * 100)
        : 0;

    return (
      <motion.div
        ref={ref}
        onClick={onInspect}
        className={cn(
          "bg-card text-card-foreground border border-border rounded-2xl overflow-hidden w-full p-4 md:p-5 shadow-sm transition-shadow hover:shadow-md",
          onInspect && "cursor-pointer",
          className,
        )}
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35, ease: "easeOut" }}
      >
        <div className="grid grid-cols-1 md:grid-cols-[180px_1.6fr_1fr] gap-4 md:gap-5 items-center">
          {/* Column 1: Image & Wishlist */}
          <div className="flex flex-col items-center gap-2">
            <div className="relative group w-full aspect-square max-w-[180px] mx-auto rounded-xl overflow-hidden bg-muted">
              <img
                src={imageUrl}
                alt={title}
                className="object-cover w-full h-full transition-transform duration-300 group-hover:scale-105"
              />
              <Button
                variant="ghost"
                size="icon"
                className="absolute top-2 right-2 h-8 w-8 rounded-full bg-white/85 backdrop-blur-sm hover:bg-white shadow-sm"
                onClick={(e) => {
                  e.stopPropagation();
                  if (onToggleWishlist) onToggleWishlist();
                  else setInternalWish((w) => !w);
                }}
                aria-label="Guardar en favoritos"
              >
                <Heart
                  className={cn(
                    "h-4 w-4 text-muted-foreground transition-colors",
                    wishlisted && "fill-red-500 text-red-500",
                  )}
                />
              </Button>
            </div>
            {showCompare && (
              <div
                className="flex items-center space-x-2 pt-1"
                onClick={(e) => e.stopPropagation()}
              >
                <Checkbox id={`compare-${title}`} />
                <label
                  htmlFor={`compare-${title}`}
                  className="text-xs font-medium text-muted-foreground"
                >
                  Comparar
                </label>
              </div>
            )}
          </div>

          {/* Column 2: Product Details & Specifications */}
          <div className="flex flex-col gap-2 min-w-0">
            <div className="flex items-start justify-between gap-2">
              <h3 className="text-[17px] md:text-lg font-bold leading-snug text-foreground">
                {title}
              </h3>
            </div>
            <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
              <div className="bg-emerald-600 text-white px-2 py-0.5 rounded-md inline-flex items-center gap-1 font-bold">
                <span>{rating.toFixed(1)}</span>
                <Star className="h-3 w-3 fill-white" />
              </div>
              <span>
                {formatNum(ratingsCount)} pedidos · {formatNum(reviewsCount)} reseñas
              </span>
            </div>
            <ul className="space-y-1 text-[13px] list-disc list-inside text-muted-foreground pt-1">
              {specifications.slice(0, 4).map((spec, index) => (
                <li key={index} className="leading-snug">
                  {spec}
                </li>
              ))}
            </ul>
          </div>

          {/* Column 3: Pricing & CTA */}
          <div className="flex flex-col gap-1.5 border-t pt-3 md:border-t-0 md:border-l md:pl-5 md:pt-0 border-border">
            <div className="flex items-center gap-2">
              <div className="flex flex-col">
                {isQuote && (
                  <span className="text-[11px] font-bold uppercase tracking-wider text-primary">
                    Cotización a medida · Desde
                  </span>
                )}
                <h4 className="text-2xl md:text-[26px] font-extrabold tracking-tight leading-none">
                  {formatCop(price)}
                </h4>
              </div>
              {isAssured && (
                <span
                  className="ml-auto inline-flex items-center gap-1 rounded-full bg-orange-50 px-2 py-0.5 text-[11px] font-bold text-[#c93e00]"
                  title="Fabricado por PIXEL CNC"
                >
                  <ShieldCheck className="h-3.5 w-3.5 text-primary" strokeWidth={2.2} />
                  Taller
                </span>
              )}
            </div>

            {discount > 0 && originalPrice && (
              <div className="flex items-center gap-2 text-xs">
                <span className="text-muted-foreground line-through">{formatCop(originalPrice)}</span>
                <span className="text-emerald-600 font-bold">-{discount}%</span>
              </div>
            )}

            {wholesaleOffer && (
              <p className="text-xs font-bold text-emerald-700 bg-emerald-50 rounded-lg px-2.5 py-1 mt-0.5">
                {wholesaleOffer}
              </p>
            )}

            {quoteLabel && (
              <p className="text-xs font-medium text-muted-foreground leading-snug mt-0.5">
                {quoteLabel}
              </p>
            )}

            <Button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onAddToCart ? onAddToCart() : onInspect?.();
              }}
              className="mt-2 w-full rounded-xl bg-[#14171a] text-white hover:bg-[#F75A01] transition-colors h-10"
            >
              <ShoppingCart className="h-4 w-4" />
              {isQuote ? "Personalizar / Cotizar" : "Agregar al pedido"}
            </Button>
          </div>
        </div>
      </motion.div>
    );
  },
);

ProductCard.displayName = "ProductCard";

export { ProductCard };
