import * as React from "react";
import * as TabsPrimitive from "@radix-ui/react-tabs";
import { cn } from "./utils";

// shadcn/ui tabs. BPS look: pill segments on a grey track, like the website's
// filter pills; the list scrolls sideways on narrow screens instead of wrapping.
export function Tabs({
  className,
  ...props
}: React.ComponentProps<typeof TabsPrimitive.Root>) {
  return (
    <TabsPrimitive.Root
      className={cn("flex flex-col gap-4", className)}
      {...props}
    />
  );
}

export function TabsList({
  className,
  ...props
}: React.ComponentProps<typeof TabsPrimitive.List>) {
  return (
    <TabsPrimitive.List
      className={cn(
        "inline-flex max-w-full items-center gap-1 overflow-x-auto rounded-control bg-muted p-1",
        // Work mode: plain underlined tabs on a hairline, no grey track.
        "in-data-[density=admin]:gap-5 in-data-[density=admin]:rounded-none in-data-[density=admin]:border-b in-data-[density=admin]:bg-transparent in-data-[density=admin]:p-0",
        className,
      )}
      {...props}
    />
  );
}

export function TabsTrigger({
  className,
  ...props
}: React.ComponentProps<typeof TabsPrimitive.Trigger>) {
  return (
    <TabsPrimitive.Trigger
      className={cn(
        "inline-flex h-9 shrink-0 items-center justify-center rounded-control px-4 text-sm font-semibold whitespace-nowrap text-muted-foreground transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none disabled:pointer-events-none disabled:opacity-50 data-[state=active]:bg-background data-[state=active]:text-foreground data-[state=active]:shadow-card",
        "in-data-[density=admin]:-mb-px in-data-[density=admin]:h-8 in-data-[density=admin]:rounded-none in-data-[density=admin]:border-b-2 in-data-[density=admin]:border-transparent in-data-[density=admin]:px-0 in-data-[density=admin]:data-[state=active]:border-primary in-data-[density=admin]:data-[state=active]:bg-transparent",
        className,
      )}
      {...props}
    />
  );
}

export function TabsContent({
  className,
  ...props
}: React.ComponentProps<typeof TabsPrimitive.Content>) {
  return (
    <TabsPrimitive.Content
      className={cn("focus-visible:outline-none", className)}
      {...props}
    />
  );
}

/**
 * Tabs in navigation mode: the same look, but every segment is a link to a
 * route (an object's pages on a phone: Alapadatok, Program, Szervezés). Pass
 * router links as children; the current one carries aria-current="page".
 */
export function TabsNav({ className, ...props }: React.ComponentProps<"nav">) {
  return (
    <nav
      className={cn(
        "flex max-w-full items-center gap-1 overflow-x-auto rounded-control bg-muted p-1 [&>a]:inline-flex [&>a]:h-9 [&>a]:flex-1 [&>a]:shrink-0 [&>a]:items-center [&>a]:justify-center [&>a]:rounded-control [&>a]:px-4 [&>a]:text-sm [&>a]:whitespace-nowrap [&>a]:text-muted-foreground [&>a]:hover:text-foreground [&>a]:focus-visible:ring-2 [&>a]:focus-visible:ring-ring [&>a]:focus-visible:outline-none [&>a[aria-current=page]]:bg-background [&>a[aria-current=page]]:font-semibold [&>a[aria-current=page]]:text-foreground [&>a[aria-current=page]]:shadow-card",
        className,
      )}
      {...props}
    />
  );
}
