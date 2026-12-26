import * as React from "react";
import { cn } from "./utils";

// shadcn/ui input. BPS look: 8px radius, black focus ring like the website's
// form fields. Height and text size come from the density (--field-h,
// --field-font): 48px/16px by default, 36px/14px on desktop admin pages; phones
// keep 16px so iOS does not zoom on focus.
export function Input({
  className,
  type,
  ...props
}: React.ComponentProps<"input">) {
  return (
    <input
      type={type}
      className={cn(
        type === "checkbox" || type === "radio"
          ? "size-5 shrink-0 accent-foreground"
          : "flex h-[var(--field-h,48px)] w-full rounded-sm border border-input bg-background px-3 text-[length:var(--field-font,16px)] font-normal placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-1 focus-visible:ring-ring focus-visible:outline-none disabled:cursor-not-allowed disabled:bg-muted disabled:opacity-60 aria-invalid:border-destructive aria-invalid:ring-destructive file:mr-2 file:h-full file:border-0 file:bg-transparent file:text-sm file:font-semibold",
        className,
      )}
      {...props}
    />
  );
}
