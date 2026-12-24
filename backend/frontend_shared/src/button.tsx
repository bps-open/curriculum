import { buttonBaseClass, buttonVariantConfig } from "../index.js";
import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "./utils";

// shadcn/ui button (copied, not a dependency), BPS look: pill shape, bold label.
// Sizes follow the website's thin (40px) and thick (56px) buttons, with 44px as
// the app default so every tap target meets the mobile minimum.
const buttonVariants = cva(buttonBaseClass, buttonVariantConfig);

export type ButtonProps = React.ComponentProps<"button"> &
  VariantProps<typeof buttonVariants> & { asChild?: boolean };

export function Button({
  className,
  variant,
  size,
  asChild = false,
  ...props
}: ButtonProps) {
  const Comp = asChild ? Slot : "button";
  return (
    <Comp
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  );
}
