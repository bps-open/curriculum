import type * as React from "react";
import * as PopoverPrimitive from "@radix-ui/react-popover";
import { useDensity } from "./density";
import { cn } from "./utils";

export const Popover = PopoverPrimitive.Root;
export const PopoverTrigger = PopoverPrimitive.Trigger;
export const PopoverAnchor = PopoverPrimitive.Anchor;
export const PopoverClose = PopoverPrimitive.Close;

export function PopoverContent({className, align = "start", sideOffset = 8, ...props}:
  React.ComponentProps<typeof PopoverPrimitive.Content>) {
  const density = useDensity();
  return <PopoverPrimitive.Portal>
    <PopoverPrimitive.Content data-density={density} align={align} sideOffset={sideOffset}
      className={cn("z-50 w-80 max-w-[calc(100vw-2rem)] rounded-control border bg-background p-4 text-foreground shadow-card outline-none", className)} {...props} />
  </PopoverPrimitive.Portal>;
}
