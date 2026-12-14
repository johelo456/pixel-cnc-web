"use client";

import * as React from "react";
import { Check } from "lucide-react";
import { cn } from "@/lib/utils";

export interface CheckboxProps extends Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, "onChange"> {
  checked?: boolean;
  onCheckedChange?: (checked: boolean) => void;
}

const Checkbox = React.forwardRef<HTMLButtonElement, CheckboxProps>(
  ({ className, checked = false, onCheckedChange, onClick, ...props }, ref) => {
    const [internal, setInternal] = React.useState(checked);
    const isControlled = onCheckedChange !== undefined;
    const active = isControlled ? checked : internal;

    return (
      <button
        ref={ref}
        type="button"
        role="checkbox"
        aria-checked={active}
        onClick={(e) => {
          const next = !active;
          if (!isControlled) setInternal(next);
          onCheckedChange?.(next);
          onClick?.(e);
        }}
        className={cn(
          "peer inline-flex h-4 w-4 shrink-0 items-center justify-center rounded border border-primary/60 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer",
          active ? "bg-primary text-primary-foreground border-primary" : "bg-background",
          className,
        )}
        {...props}
      >
        {active && <Check className="h-3 w-3" strokeWidth={3} />}
      </button>
    );
  },
);
Checkbox.displayName = "Checkbox";

export { Checkbox };
