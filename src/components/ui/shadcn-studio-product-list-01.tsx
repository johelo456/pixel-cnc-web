"use client";

import * as React from "react";
import { useState } from "react";
import type { SVGAttributes } from "react";
import { Button as ButtonPrimitive } from "@base-ui/react/button";
import { mergeProps } from "@base-ui/react/merge-props";
import { Separator as SeparatorPrimitive } from "@base-ui/react/separator";
import { useRender } from "@base-ui/react/use-render";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";
import { Camera, Check, ShoppingCartIcon, Sparkles } from "lucide-react";

// ---- Badge ----
const badgeVariants = cva(
  "group/badge inline-flex h-5 w-fit shrink-0 items-center justify-center gap-1 overflow-hidden rounded-full border border-transparent px-2 py-0.5 text-[10.5px] font-bold whitespace-nowrap transition-all focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50",
  {
    variants: {
      variant: {
        default: "bg-primary text-primary-foreground",
        secondary: "bg-secondary text-secondary-foreground",
        destructive: "bg-destructive/10 text-destructive",
        outline: "border-border text-foreground",
        ghost: "hover:bg-muted hover:text-muted-foreground",
        link: "text-primary underline-offset-4 hover:underline",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  },
);

export function Badge({
  className,
  variant = "default",
  render,
  ...props
}: useRender.ComponentProps<"span"> & VariantProps<typeof badgeVariants>) {
  return useRender({
    defaultTagName: "span",
    props: mergeProps<"span">(
      {
        className: cn(badgeVariants({ variant }), className),
      },
      props,
    ),
    render,
    state: {
      slot: "badge",
      variant,
    },
  });
}

// ---- Button ----
const buttonVariants = cva(
  "group/button inline-flex shrink-0 items-center justify-center rounded-lg border border-transparent bg-clip-padding text-sm font-medium whitespace-nowrap transition-all outline-none select-none cursor-pointer focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/50 active:scale-95 disabled:pointer-events-none disabled:opacity-50",
  {
    variants: {
      variant: {
        default: "bg-primary text-primary-foreground hover:bg-primary/90",
        outline: "border-border bg-background hover:bg-muted hover:text-foreground",
        secondary: "bg-secondary text-secondary-foreground hover:bg-secondary/80",
        ghost: "hover:bg-muted hover:text-foreground",
        destructive: "bg-destructive/10 text-destructive hover:bg-destructive/20",
        link: "text-primary underline-offset-4 hover:underline",
      },
      size: {
        default: "h-8 gap-1.5 px-2.5",
        xs: "h-6 gap-1 rounded-md px-2 text-xs",
        sm: "h-7 gap-1 rounded-md px-2.5 text-[0.8rem]",
        lg: "h-9 gap-1.5 px-3",
        icon: "size-8",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  },
);

function StudioButton({
  className,
  variant = "default",
  size = "default",
  ...props
}: ButtonPrimitive.Props & VariantProps<typeof buttonVariants>) {
  return (
    <ButtonPrimitive
      data-slot="button"
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  );
}

// ---- Card ----
function Card({
  className,
  ...props
}: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="card"
      className={cn(
        "group/card flex flex-col overflow-hidden rounded-2xl bg-card text-sm text-card-foreground ring-1 ring-black/[0.06] shadow-[0_2px_10px_-4px_rgba(0,0,0,0.08)] transition-all duration-200 hover:shadow-[0_10px_24px_-10px_rgba(0,0,0,0.14)]",
        className,
      )}
      {...props}
    />
  );
}

function CardContent({ className, ...props }: React.ComponentProps<"div">) {
  return <div data-slot="card-content" className={cn("px-3 py-2.5 sm:px-3.5 sm:py-3", className)} {...props} />;
}

// ---- Separator ----
function Separator({
  className,
  orientation = "horizontal",
  ...props
}: SeparatorPrimitive.Props) {
  return (
    <SeparatorPrimitive
      data-slot="separator"
      orientation={orientation}
      className={cn("shrink-0 bg-border data-horizontal:h-px data-horizontal:w-full", className)}
      {...props}
    />
  );
}

// ---- Heart icon ----
const Heart = (props: SVGAttributes<SVGElement>) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    width="24"
    height="24"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    {...props}
  >
    <path d="M2 9.5a5.5 5.5 0 0 1 9.591-3.676.56.56 0 0 0 .818 0A5.49 5.49 0 0 1 22 9.5c0 2.29-1.5 4-3 5.5l-5.492 5.313a2 2 0 0 1-3 .019L5 15c-1.5-1.5-3-3.2-3-5.5" />
  </svg>
);

// ---- Product list item ----
export type ProductItem = {
  id: string;
  image: string;
  imgAlt: string;
  name: string;
  price: number;
  pricePrefix?: string;
  originalPrice?: number;
  wholesaleLabel?: string;
  isQuote?: boolean;
  soldText?: string;
  saleTag?: string;
  badges: string[];
  hasRealPhoto?: boolean;
  photoCount?: number;
};

type ProductProps = {
  products: ProductItem[];
  likedIds?: Record<string, boolean>;
  cartQtyById?: Record<string, number>;
  onToggleLike?: (id: string) => void;
  onSelect?: (id: string) => void;
  onQuickAdd?: (id: string) => void;
  emptyTitle?: string;
  emptyHint?: string;
};

const formatCop = (n: number) => `$${Math.round(n).toLocaleString("es-CO")}`;

const ProductList = ({
  products,
  likedIds,
  cartQtyById = {},
  onToggleLike,
  onSelect,
  onQuickAdd,
  emptyTitle = "No encontramos productos con ese filtro",
  emptyHint = "Prueba con otra categoría o limpia la búsqueda.",
}: ProductProps) => {
  const [internalLiked, setInternalLiked] = useState<Record<string, boolean>>({});
  const liked = likedIds ?? internalLiked;

  const toggleLike = (id: string) => {
    if (onToggleLike) onToggleLike(id);
    else setInternalLiked((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  if (!products.length) {
    return (
      <div className="rounded-2xl border border-dashed border-border bg-white/80 py-14 px-4 text-center">
        <p className="font-bold text-foreground">{emptyTitle}</p>
        <p className="mt-1 text-xs text-muted-foreground">{emptyHint}</p>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-2 gap-2.5 sm:gap-3.5 md:grid-cols-3 lg:grid-cols-4">
      {products.map((product) => {
        const inCart = cartQtyById[product.id] ?? 0;
        const isLiked = !!liked[product.id];
        return (
          <Card
            key={product.id}
            onClick={() => onSelect?.(product.id)}
            className="relative cursor-pointer"
          >
            {/* Image container — full bleed Temu-style square/4:4.2 crop */}
            <div className="relative aspect-[4/4.1] w-full overflow-hidden bg-muted">
              <img
                src={product.image}
                alt={product.imgAlt}
                loading="lazy"
                className="h-full w-full object-cover transition-transform duration-300 group-hover/card:scale-105"
              />

              {/* Top-left commercial badge (Promo / Mayorista / Cotizable) */}
              {product.saleTag && (
                <Badge className="absolute left-2 top-2 bg-[#F75A01] text-white shadow-sm px-2 py-0.5 text-[10px] uppercase tracking-wide">
                  {product.saleTag}
                </Badge>
              )}

              {/* Bottom-left Real Photo indicator if available */}
              {product.hasRealPhoto && (
                <span className="absolute bottom-2 left-2 inline-flex items-center gap-1 rounded-full bg-black/65 px-2 py-0.5 text-[10px] font-semibold text-white backdrop-blur-sm">
                  <Sparkles className="size-2.5 text-amber-300" /> Foto real
                </span>
              )}

              {/* Bottom-right multi-photo gallery counter */}
              {product.photoCount && product.photoCount > 1 && (
                <span className="absolute bottom-2 right-2 inline-flex items-center gap-1 rounded-full bg-black/65 px-2 py-0.5 text-[10px] font-bold text-white backdrop-blur-sm">
                  <Camera className="size-2.5" /> {product.photoCount}
                </span>
              )}

              {/* Top-right Heart wishlist */}
              <button
                type="button"
                aria-label="Favorito"
                onClick={(e) => {
                  e.stopPropagation();
                  toggleLike(product.id);
                }}
                className="absolute right-2 top-2 grid size-7 place-items-center rounded-full bg-white/85 text-foreground shadow-sm backdrop-blur-sm transition-transform active:scale-90 cursor-pointer"
              >
                <Heart
                  className={cn("size-3.5", {
                    "fill-[#F75A01] stroke-[#F75A01]": isLiked,
                  })}
                />
              </button>
            </div>

            {/* Body */}
            <CardContent className="flex flex-1 flex-col justify-between gap-2">
              <div className="space-y-1.5">
                <h3 className="line-clamp-2 text-[13px] sm:text-[14px] font-bold leading-snug text-foreground">
                  {product.name}
                </h3>

                {/* Mini badges */}
                <div className="flex flex-wrap items-center gap-1">
                  {product.badges.slice(0, 2).map((badge, idx) => (
                    <Badge
                      key={idx}
                      className={cn(
                        "rounded-md px-1.5 py-0 text-[10px] font-semibold h-[18px]",
                        idx === 0
                          ? "bg-orange-50 text-[#c93e00]"
                          : "bg-emerald-600/10 text-emerald-700",
                      )}
                    >
                      {badge}
                    </Badge>
                  ))}
                </div>
              </div>

              <div className="space-y-2 pt-0.5">
                <Separator />

                {/* Price + Quick Add to Cart */}
                <div className="flex items-end justify-between gap-1.5">
                  <div className="min-w-0">
                    {product.isQuote ? (
                      <div className="flex flex-col leading-tight">
                        {product.price > 0 ? (
                          <>
                            <span className="text-[10px] font-bold uppercase text-[#F75A01]">Cotizar · Desde</span>
                            <span className="text-[16px] sm:text-[18px] font-extrabold tracking-tight text-foreground">
                              {formatCop(product.price)}
                            </span>
                          </>
                        ) : (
                          <>
                            <span className="text-[10px] font-bold uppercase text-[#F75A01]">Bajo pedido</span>
                            <span className="text-[14.5px] sm:text-[15.5px] font-extrabold tracking-tight text-foreground">
                              Consultar precio
                            </span>
                          </>
                        )}
                      </div>
                    ) : (
                      <div className="flex flex-col leading-tight">
                        {product.pricePrefix && (
                          <span className="text-[10px] font-bold uppercase text-muted-foreground">
                            {product.pricePrefix}
                          </span>
                        )}
                        <div className="flex items-baseline gap-1.5 flex-wrap">
                          <span className="text-[16px] sm:text-[18px] font-extrabold tracking-tight text-foreground">
                            {formatCop(product.price)}
                          </span>
                          {product.originalPrice && product.originalPrice > product.price && (
                            <span className="text-[11px] font-medium text-muted-foreground line-through">
                              {formatCop(product.originalPrice)}
                            </span>
                          )}
                        </div>
                        {product.wholesaleLabel ? (
                          <span className="text-[10.5px] font-bold text-emerald-700 truncate">
                            {product.wholesaleLabel}
                          </span>
                        ) : product.soldText ? (
                          <span className="text-[10.5px] text-muted-foreground">{product.soldText}</span>
                        ) : null}
                      </div>
                    )}
                  </div>

                  <StudioButton
                    variant={inCart > 0 ? "default" : "secondary"}
                    size="icon"
                    aria-label={inCart > 0 ? `${inCart} en pedido` : `Agregar ${product.name}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      onQuickAdd ? onQuickAdd(product.id) : onSelect?.(product.id);
                    }}
                    className={cn(
                      "relative size-9 rounded-full shadow-sm",
                      inCart > 0
                        ? "bg-[#F75A01] text-white hover:bg-[#d94600]"
                        : "bg-[#14171a] text-white hover:bg-[#F75A01]",
                    )}
                  >
                    {inCart > 0 ? (
                      <>
                        <Check className="size-4" strokeWidth={2.6} />
                        <span className="absolute -right-1 -top-1 grid min-w-[17px] h-[17px] place-items-center rounded-full bg-[#14171a] px-1 text-[10px] font-extrabold text-white ring-2 ring-white">
                          {inCart}
                        </span>
                      </>
                    ) : (
                      <ShoppingCartIcon className="size-4" />
                    )}
                  </StudioButton>
                </div>
              </div>
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
};

export default ProductList;
