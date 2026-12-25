import { useLabels } from "./labels";
import type { ComponentProps, ReactNode } from "react";
import { Paperclip } from "lucide-react";
import { cn, formatCount } from "./utils";

/**
 * The header of a staff (admin) page: the area as an eyebrow, a 20px title
 * with a count or a status badge next to it, and the actions on the right of
 * the title row (the one primary button at the far right). Admin pages are
 * dense: no card, the table or the sections follow after 16px of space.
 */
export function AdminPageHeader({
  eyebrow,
  title,
  count,
  status,
  description,
  actions,
  className,
}: {
  eyebrow?: ReactNode;
  title: ReactNode;
  count?: number;
  status?: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  className?: string;
}) {
  return (
    <header className={cn("flex flex-col gap-1", className)}>
      {eyebrow && (
        <p className="bps-overline text-xs font-semibold tracking-overline text-muted-foreground uppercase">
          {eyebrow}
        </p>
      )}
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <h1 className="flex min-w-0 flex-1 flex-wrap items-center gap-x-2 gap-y-1 text-xl font-semibold break-words">
          <span className="min-w-0 break-words">{title}</span>
          {count !== undefined && (
            <span className="font-normal text-muted-foreground tabular-nums">
              {formatCount(count)}
            </span>
          )}
          {status}
        </h1>
        {actions && (
          <div className="flex w-full flex-wrap justify-end gap-2 sm:w-auto">
            {actions}
          </div>
        )}
      </div>
      {description && (
        <p className="text-sm text-muted-foreground">{description}</p>
      )}
    </header>
  );
}

/**
 * A section of an admin detail page: a 14px semibold title with its actions
 * on the right, then the content. No frame and no line between sections;
 * the caller stacks them with 16px gaps.
 */
export function AdminSection({
  title,
  actions,
  className,
  children,
  ...props
}: Omit<ComponentProps<"section">, "title"> & {
  title: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <section
      className={cn("flex min-w-0 flex-col gap-2", className)}
      {...props}
    >
      <div className="flex min-h-9 flex-wrap items-center justify-between gap-2">
        <h2 className="text-sm font-semibold">{title}</h2>
        {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
      </div>
      {children}
    </section>
  );
}

export type DescriptionItem = {
  label: ReactNode;
  value: ReactNode;
  /** Long values (an address, a list) take both columns. */
  span?: boolean;
};

const isEmpty = (value: ReactNode) =>
  value === null || value === undefined || value === "" || value === false;

/**
 * Key–value pairs: two columns from md (32px apart, 128px labels, 32px rows on
 * desktop admin pages), one below; under 420px the label sits above the value.
 * Hairlines between rows, "—" when empty.
 */
export function DescriptionList({
  items,
  className,
}: {
  items: DescriptionItem[];
  className?: string;
}) {
  return (
    <dl className={cn("grid text-sm md:grid-cols-2 md:gap-x-8", className)}>
      {items.map((item, index) => (
        <div
          key={index}
          className={cn(
            "flex min-h-11 flex-col justify-center gap-0.5 border-b py-1.5 leading-5 min-[420px]:flex-row min-[420px]:items-center min-[420px]:gap-3 md:min-h-8",
            item.span && "md:col-span-2",
          )}
        >
          <dt className="shrink-0 font-semibold text-muted-foreground min-[420px]:w-32">
            {item.label}
          </dt>
          <dd className="min-w-0 flex-1 tabular-nums break-words">
            {isEmpty(item.value) ? (
              <span className="text-muted-foreground">—</span>
            ) : (
              item.value
            )}
          </dd>
        </div>
      ))}
    </dl>
  );
}

export type HistoryEntry = {
  id: string | number;
  /** What happened: "Határidő módosítva: 2026. 10. 31. → 2026. 11. 30." */
  title: ReactNode;
  /** Who and when, already formatted: "Test Dóra · 2026. október 29., 14:12". */
  meta: ReactNode;
  reason?: ReactNode;
  /** Documents of the change, each opened through its link. */
  attachments?: HistoryAttachment[];
};

export type HistoryAttachment = {
  id: string | number;
  name: string;
  href: string;
};

/** ActivityLog entries, newest first, with hairlines between them. */
export function HistoryList({
  entries,
  empty: emptyOverride,
  className,
}: {
  entries: HistoryEntry[];
  empty?: ReactNode;
  className?: string;
}) {
  const labels = useLabels();
  const empty = emptyOverride === undefined ? labels.noHistory : emptyOverride;
  if (entries.length === 0) {
    return (
      <p className={cn("text-sm text-muted-foreground", className)}>{empty}</p>
    );
  }
  return (
    <ol className={cn("flex flex-col", className)}>
      {entries.map((entry) => (
        <li
          key={entry.id}
          className="flex flex-col gap-0.5 border-b py-2 last:border-0"
        >
          <p className="text-sm font-semibold">{entry.title}</p>
          <p className="text-xs text-muted-foreground">{entry.meta}</p>
          {entry.reason && (
            <blockquote className="mt-1 border-l-2 pl-2.5 text-sm">
              {entry.reason}
            </blockquote>
          )}
          {entry.attachments && entry.attachments.length > 0 && (
            <ul
              className="mt-1 flex flex-col gap-0.5"
              aria-label={labels.attachments}
            >
              {entry.attachments.map((attachment) => (
                <li key={attachment.id}>
                  <a
                    href={attachment.href}
                    className="inline-flex items-center gap-1 break-all text-sm text-primary underline-offset-4 hover:underline"
                  >
                    <Paperclip aria-hidden className="size-3.5 shrink-0" />
                    {attachment.name}
                  </a>
                </li>
              ))}
            </ul>
          )}
        </li>
      ))}
    </ol>
  );
}

/** Empty list, no results and a failed load: one sentence and at most one action. */
export function EmptyState({
  message,
  action,
  className,
}: {
  message: ReactNode;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex min-h-40 flex-col items-center justify-center gap-3 px-4 py-8 text-center text-sm",
        className,
      )}
    >
      <p>{message}</p>
      {action}
    </div>
  );
}
