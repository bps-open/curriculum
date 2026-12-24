import { Slot } from "@radix-ui/react-slot";
import type { ComponentProps } from "react";
import { navigationItemClass } from "../index.js";
import { cn } from "./utils";

/** Router adapters may supply a Link through asChild and its own data-status. */
export function NavigationItem({
  asChild = false,
  active,
  mobile = false,
  className,
  ...props
}: ComponentProps<"button"> & {
  asChild?: boolean;
  active?: boolean;
  mobile?: boolean;
}) {
  const Comp = asChild ? Slot : "button";
  return (
    <Comp
      className={cn(
        mobile
          ? "group relative flex min-h-14 flex-col items-center justify-center gap-1 px-1 py-2 text-xs text-muted-foreground data-[status=active]:font-bold data-[status=active]:text-foreground"
          : navigationItemClass,
        className,
      )}
      data-status={active ? "active" : undefined}
      aria-current={active ? "page" : undefined}
      type={asChild ? undefined : "button"}
      {...props}
    />
  );
}
