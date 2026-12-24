import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "./utils";

// shadcn/ui badge: short status labels (e.g. "Beadva", "Visszaadva"). Not
// clickable, 24px. Text stays dark on the tinted backgrounds, since green and
// blue are too light for text on white. There is no red (primary) badge: red
// belongs to the one main action; something new gets the red dot or `default`.
const badgeVariants = cva(
  // Work mode (admin density): no tinted pill, a small square mark before the
  // text in the state's colour, so a long table column stays calm.
  "inline-flex h-6 items-center gap-1 rounded-control px-2.5 text-xs font-semibold whitespace-nowrap [&_svg]:size-3 in-data-[density=admin]:h-auto in-data-[density=admin]:gap-1.5 in-data-[density=admin]:border-0 in-data-[density=admin]:bg-transparent in-data-[density=admin]:px-0 in-data-[density=admin]:font-normal in-data-[density=admin]:text-[length:inherit] in-data-[density=admin]:before:size-2 in-data-[density=admin]:before:shrink-0 in-data-[density=admin]:before:rounded-[1px] in-data-[density=admin]:before:content-[''] in-data-[density=admin]:has-[svg]:before:hidden",
  {
    variants: {
      variant: {
        default: "bg-muted text-foreground in-data-[density=admin]:before:bg-foreground",
        outline:
          "border border-input text-foreground in-data-[density=admin]:text-muted-foreground in-data-[density=admin]:before:border in-data-[density=admin]:before:border-muted-foreground",
        success:
          "bg-success-muted text-foreground [&_svg]:text-success in-data-[density=admin]:before:bg-success",
        info: "bg-info-muted text-foreground [&_svg]:text-info in-data-[density=admin]:before:bg-info",
        warning:
          "bg-warning-muted text-foreground [&_svg]:text-warning in-data-[density=admin]:before:bg-warning",
        destructive:
          "bg-destructive-muted text-destructive in-data-[density=admin]:before:bg-destructive",
      },
    },
    defaultVariants: { variant: "default" },
  },
);

export type BadgeProps = React.ComponentProps<"span"> &
  VariantProps<typeof badgeVariants>;

export function Badge({ className, variant, ...props }: BadgeProps) {
  return (
    <span className={cn(badgeVariants({ variant }), className)} {...props} />
  );
}
