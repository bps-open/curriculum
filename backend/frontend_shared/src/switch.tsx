import * as React from "react";
import * as SwitchPrimitive from "@radix-ui/react-switch";
import { cn } from "./utils";

/**
 * An on/off setting that takes effect at once, without Save ("Tömör" on a
 * list). Black when on, never red or blue. Form fields saved with the form
 * use Checkbox instead. The label names the state ("Tömör").
 */
export function Switch({
  className,
  label,
  ...props
}: React.ComponentProps<typeof SwitchPrimitive.Root> & { label?: React.ReactNode }) {
  const control = (
    <SwitchPrimitive.Root
      className={cn(
        "peer inline-flex h-5 w-9 shrink-0 items-center rounded-full bg-input transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50 data-[state=checked]:bg-foreground",
        className,
      )}
      {...props}
    >
      <SwitchPrimitive.Thumb className="pointer-events-none block size-4 translate-x-0.5 rounded-full bg-background transition-transform data-[state=checked]:translate-x-[18px]" />
    </SwitchPrimitive.Root>
  );
  if (label === undefined) return control;
  return (
    <label className="inline-flex min-h-[var(--button-h,44px)] cursor-pointer items-center gap-2.5 text-sm">
      {control}
      <span>{label}</span>
    </label>
  );
}
