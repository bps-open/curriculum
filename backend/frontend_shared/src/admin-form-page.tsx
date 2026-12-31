import { useLabels } from "./labels";
import type { ComponentProps, ReactNode } from "react";
import { cn } from "./utils";

/**
 * The admin form page: the header, a field column of at most 768px aligned
 * left, an optional 320px side panel and the sticky SaveBar across
 * the whole width. The side panel stands beside the fields only when the content is at
 * least 1144px wide (768 + 24 + 320 + 2 × 16, a container query, not the
 * window); narrower, it follows the fields.
 */
export function AdminFormPage({
  header,
  navigation,
  aside,
  asideLabel,
  saveBar,
  alert,
  wide = false,
  className,
  children,
}: {
  /** AdminPageHeader: eyebrow is the object type, no primary button. */
  header: ReactNode;
  /** Above the header on phones: "← Nyílt napok"; and the TabsNav below it. */
  navigation?: { back?: ReactNode; pages?: ReactNode };
  aside?: ReactNode;
  asideLabel?: string;
  /** The save failure Alert, after the last section. */
  alert?: ReactNode;
  /** SaveBar. Where the draft saves itself, PublishBar stands in the header instead. */
  saveBar?: ReactNode;
  /** For a list with its detail or a table: the fields take the whole width. */
  wide?: boolean;
  className?: string;
  /** The form: FormSection blocks inside a <form>. */
  children: ReactNode;
}) {
  const labels = useLabels();
  return (
    <div className={cn("@container flex min-w-0 flex-col", className)}>
      <div className="flex min-w-0 flex-col gap-4 pb-6">
        {navigation?.back && <div className="-ml-2.5 md:hidden">{navigation.back}</div>}
        {header}
        {navigation?.pages && <div className="md:hidden">{navigation.pages}</div>}
        <div className="flex min-w-0 flex-col gap-8 pt-2 @min-[1144px]:flex-row @min-[1144px]:items-start @min-[1144px]:gap-6">
          <div className={cn("flex w-full min-w-0 flex-col gap-8", !wide && "max-w-3xl")}>
            {children}
            {alert}
          </div>
          {aside && (
            <aside
              aria-label={asideLabel ?? labels.aside}
              className="flex w-full min-w-0 max-w-3xl flex-col gap-8 @min-[1144px]:w-80 @min-[1144px]:shrink-0"
            >
              {aside}
            </aside>
          )}
        </div>
      </div>
      {saveBar && (
        <div className="sticky bottom-0 z-20 -mx-[var(--screen-padding,16px)] mt-auto">
          {saveBar}
        </div>
      )}
    </div>
  );
}

/**
 * A section of a form: a 14px semibold title (18px on phones) with an
 * optional one-line description, then the fields 16px apart. Sections stack
 * 32px apart, since the title and the field labels share the same type.
 */
export function FormSection({
  title,
  description,
  className,
  children,
  ...props
}: Omit<ComponentProps<"section">, "title"> & {
  title: ReactNode;
  description?: ReactNode;
}) {
  return (
    <section
      className={cn("flex min-w-0 flex-col [&+&]:mt-8", className)}
      {...props}
    >
      <h2 className="text-[length:var(--section-title-size,18px)] leading-6 font-semibold md:leading-5">
        {title}
      </h2>
      {description && (
        <p className="mt-0.5 text-sm text-muted-foreground">{description}</p>
      )}
      <div className="mt-3 flex min-w-0 flex-col gap-4">{children}</div>
    </section>
  );
}

/** Two short, related fields in one row (12px gap); stacked below 768px. */
export function FieldRow({ className, ...props }: ComponentProps<"div">) {
  return (
    <div
      className={cn("grid min-w-0 gap-4 md:grid-cols-2 md:gap-3", className)}
      {...props}
    />
  );
}
