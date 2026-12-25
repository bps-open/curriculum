import * as React from "react";
import { cn } from "./utils";

// shadcn/ui skeleton: placeholder while a query loads.
export function Skeleton({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      className={cn("animate-pulse motion-reduce:animate-none rounded-sm bg-muted", className)}
      {...props}
    />
  );
}
