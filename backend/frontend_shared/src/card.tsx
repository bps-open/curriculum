import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "./utils";

// shadcn/ui card. BPS look: 24px radius, hairline border; padding 20px on
// phones, 24px from sm up. A tone marks what the card is about without more
// red: `todo` (something to do: grey, a red dot on its label), `success`
// (done, a goal), `info` (news, feedback). Text stays `foreground` on all.
const cardVariants = cva(
  "flex min-w-0 flex-col gap-4 rounded-xl border p-5 text-card-foreground sm:p-6",
  {
    variants: {
      tone: {
        default: "bg-card",
        todo: "group/todo border-muted bg-muted",
        success: "border-success-muted bg-success-muted",
        info: "border-info-muted bg-info-muted",
      },
    },
    defaultVariants: { tone: "default" },
  },
);

export type CardProps = React.ComponentProps<"div"> &
  VariantProps<typeof cardVariants>;

export function Card({ className, tone, ...props }: CardProps) {
  return <div className={cn(cardVariants({ tone }), className)} {...props} />;
}

export function CardHeader({
  className,
  ...props
}: React.ComponentProps<"div">) {
  return <div className={cn("flex flex-col gap-1", className)} {...props} />;
}

export function CardTitle({ className, ...props }: React.ComponentProps<"h3">) {
  return <h3 className={cn("text-lg font-semibold", className)} {...props} />;
}

export function CardDescription({
  className,
  ...props
}: React.ComponentProps<"p">) {
  return (
    <p className={cn("text-sm text-muted-foreground", className)} {...props} />
  );
}

/**
 * The card's overline ("TEENDŐ", "VISSZAKAPTAD"): small caps, wide tracking,
 * muted. Inside a `todo` card it gets the red dot, the card's only red.
 */
export function CardLabel({ className, ...props }: React.ComponentProps<"h2">) {
  return (
    <h2
      className={cn(
        "inline-flex items-center gap-2 bps-overline text-xs font-semibold tracking-[3px] text-muted-foreground uppercase",
        'group-[]/todo:before:size-2 group-[]/todo:before:shrink-0 group-[]/todo:before:rounded-full group-[]/todo:before:bg-primary group-[]/todo:before:content-[""]',
        className,
      )}
      {...props}
    />
  );
}

export function CardContent({
  className,
  ...props
}: React.ComponentProps<"div">) {
  return (
    <div className={cn("flex min-w-0 flex-col gap-3", className)} {...props} />
  );
}

export function CardFooter({
  className,
  ...props
}: React.ComponentProps<"div">) {
  return (
    <div
      className={cn("flex flex-wrap items-center gap-3", className)}
      {...props}
    />
  );
}
