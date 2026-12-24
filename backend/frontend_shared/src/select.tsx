import type { ComponentProps } from "react";
import { cn } from "./utils";

/**
 * Native selection keeps platform keyboard and screen-reader behavior. A short
 * closed list (2–7 items); longer or server-side lists use SearchSelect.
 */
export function Select({ className, ...props }: ComponentProps<"select">) {
  return (
    <select
      className={cn(
        "bps-select h-[var(--field-h,48px)] w-full min-w-0 rounded-sm border border-input bg-background pr-9 pl-3 text-[length:var(--field-font,16px)] font-normal text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-60 aria-invalid:border-destructive",
        className,
      )}
      {...props}
    />
  );
}
