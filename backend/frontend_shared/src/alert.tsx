import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "./utils";

// shadcn/ui alert: an inline message box. Put a lucide icon first; it takes the
// variant's colour, the text stays readable.
const alertVariants = cva(
  "relative grid w-full grid-cols-[0_1fr] items-start gap-y-1 rounded-lg px-4 py-3 text-sm has-[>svg]:grid-cols-[1.25rem_1fr] has-[>svg]:gap-x-3 [&>svg]:size-5 [&>svg]:translate-y-0.5",
  {
    variants: {
      variant: {
        default: "bg-muted text-foreground",
        info: "bg-info-muted text-foreground [&>svg]:text-info",
        success: "bg-success-muted text-foreground [&>svg]:text-success",
        warning: "bg-warning-muted text-foreground [&>svg]:text-warning",
        destructive:
          "bg-destructive-muted text-destructive [&>svg]:text-destructive",
      },
    },
    defaultVariants: { variant: "default" },
  },
);

export function Alert({
  className,
  variant,
  role = variant === "destructive" ? "alert" : undefined,
  ...props
}: React.ComponentProps<"div"> & VariantProps<typeof alertVariants>) {
  return (
    <div
      role={role}
      className={cn(alertVariants({ variant }), className)}
      {...props}
    />
  );
}

export function AlertTitle({
  className,
  ...props
}: React.ComponentProps<"div">) {
  return (
    <div className={cn("col-start-2 font-semibold", className)} {...props} />
  );
}

export function AlertDescription({
  className,
  ...props
}: React.ComponentProps<"div">) {
  return (
    <div
      className={cn("col-start-2 [&_p]:leading-relaxed", className)}
      {...props}
    />
  );
}
