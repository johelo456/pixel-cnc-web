"use client";

import * as TooltipPrimitive from "@radix-ui/react-tooltip";
import * as React from "react";

import { cn } from "@/lib/utils";

const TooltipProvider = TooltipPrimitive.Provider;

const Tooltip = TooltipPrimitive.Root;

const TooltipTrigger = TooltipPrimitive.Trigger;

const TooltipContent = React.forwardRef<
  React.ElementRef<typeof TooltipPrimitive.Content>,
  React.ComponentPropsWithoutRef<typeof TooltipPrimitive.Content> & {
    showArrow?: boolean;
    container?: HTMLElement | null;
    arrowClassName?: string;
  }
>(({ className, sideOffset = 6, showArrow = false, container, arrowClassName, ...props }, ref) => (
  <TooltipPrimitive.Portal container={container ?? undefined}>
    <TooltipPrimitive.Content
      ref={ref}
      sideOffset={sideOffset}
      collisionPadding={12}
      className={cn(
        "pixel-tooltip-anim relative z-[85] max-w-[310px] rounded-2xl border border-border bg-popover px-3.5 py-2.5 text-sm text-popover-foreground shadow-[0_24px_60px_-18px_rgba(18,24,32,0.34),0_2px_6px_rgba(18,24,32,0.08)]",
        className,
      )}
      {...props}
    >
      {props.children}
      {showArrow && (
        <TooltipPrimitive.Arrow
          className={cn("fill-popover drop-shadow-[0_1px_0_rgba(0,0,0,0.08)]", arrowClassName)}
          width={12}
          height={6}
        />
      )}
    </TooltipPrimitive.Content>
  </TooltipPrimitive.Portal>
));
TooltipContent.displayName = TooltipPrimitive.Content.displayName;

export { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger };

export default Tooltip;
