import type { ReactNode } from "react";
import { cn } from "./utils";

/**
 * The screen title (32px, extra bold). `statement` adds the logo's red dot
 * after a title that is a sentence ("Szia, Lilla."); `overline` is the small
 * caps line above it, `subtitle` the muted line below. `actions` sit at the
 * end of the title row: the screen's one red button and its grey companion.
 */
export function PageHeader({
  title,
  subtitle,
  overline,
  statement = false,
  count,
  actions,
  className,
}: {
  title: ReactNode;
  /** How many items the page lists, muted after the title ("Feladatok 2"). */
  count?: number;
  subtitle?: ReactNode;
  overline?: ReactNode;
  statement?: boolean;
  actions?: ReactNode;
  className?: string;
}) {
  return (
    <header className={cn("flex flex-col gap-2", className)}>
      <div className="flex flex-wrap items-end gap-3">
        <div className="flex min-w-0 flex-1 flex-col gap-2">
          {overline && (
            <p className="bps-overline text-xs font-semibold tracking-overline text-muted-foreground uppercase">
              {overline}
            </p>
          )}
          <h1 className="text-3xl font-extrabold text-balance break-words in-data-[density=admin]:text-2xl in-data-[density=admin]:font-semibold">
            {title}
            {count !== undefined && (
              <span className="font-normal text-muted-foreground tabular-nums"> {count}</span>
            )}
            {statement && (
              <span className="text-primary" aria-hidden>
                .
              </span>
            )}
          </h1>
        </div>
        {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
      </div>
      {subtitle && <p className="text-sm text-muted-foreground">{subtitle}</p>}
    </header>
  );
}
