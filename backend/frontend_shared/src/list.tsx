import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { ChevronRight } from "lucide-react";
import { cn } from "./utils";

// Rows inside a card: a title with an optional meta line on the left, a short
// status on the right, hairlines between rows. A row that navigates is a link
// (`asChild` around a router Link) and shows a chevron.
export function List({ className, ...props }: React.ComponentProps<"ul">) {
  return (
    <ul
      className={cn(
        "flex flex-col divide-y divide-foreground/8 [&>li]:min-w-0",
        className,
      )}
      {...props}
    />
  );
}

type ListRowProps = Omit<React.HTMLAttributes<HTMLElement>, "title"> & {
  asChild?: boolean;
  title: React.ReactNode;
  meta?: React.ReactNode;
  aside?: React.ReactNode;
  /** Shows the chevron; defaults to `asChild` (a link). */
  chevron?: boolean;
};

export function ListRow({
  asChild = false,
  title,
  meta,
  aside,
  chevron = asChild,
  className,
  children,
  ...props
}: ListRowProps) {
  const Comp = asChild ? Slot : "div";
  const body = (
    <>
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="font-semibold break-words">{title}</span>
        {meta && <span className="text-sm text-muted-foreground">{meta}</span>}
      </span>
      {aside && (
        <span className="max-w-1/2 shrink-0 text-right text-sm text-muted-foreground">
          {aside}
        </span>
      )}
      {chevron && (
        <ChevronRight
          className="size-4 shrink-0 text-muted-foreground"
          aria-hidden
        />
      )}
    </>
  );
  return (
    <li>
      <Comp
        className={cn(
          "flex min-h-11 items-center gap-3 py-2 focus-visible:rounded-sm focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
          className,
        )}
        {...props}
      >
        {asChild &&
        React.isValidElement<{ children?: React.ReactNode }>(children)
          ? React.cloneElement(children, undefined, body)
          : body}
      </Comp>
    </li>
  );
}
