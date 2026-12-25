import { useLabels } from "./labels";
import {
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";
import { Filter, Search, X } from "lucide-react";
import { Button } from "./button";
import { Field, FieldMessage } from "./field";
import {
  Sheet,
  SheetBody,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "./sheet";
import { Textarea } from "./textarea";
import { cn } from "./utils";

/**
 * A list search field: searches on Enter and after 300ms of no typing. The
 * application keeps the query in the URL and passes it back as `value`.
 */
export function SearchInput({
  value,
  onSearch,
  label,
  placeholder,
  delay = 300,
  className,
}: {
  value: string;
  onSearch: (value: string) => void;
  label: string;
  placeholder?: string;
  delay?: number;
  className?: string;
}) {
  const [draft, setDraft] = useState(value);
  const last = useRef(value);
  const onSearchRef = useRef(onSearch);
  onSearchRef.current = onSearch;

  useEffect(() => {
    // A new value from the URL (back button, clear filters) replaces the draft.
    if (value !== last.current) {
      last.current = value;
      setDraft(value);
    }
  }, [value]);

  useEffect(() => {
    if (draft === last.current) return;
    const timer = window.setTimeout(() => {
      last.current = draft;
      onSearchRef.current(draft);
    }, delay);
    return () => window.clearTimeout(timer);
  }, [draft, delay]);

  return (
    <label
      className={cn(
        "flex h-9 w-full max-w-96 min-w-0 items-center gap-2 rounded-sm border border-input bg-background px-3 focus-within:ring-2 focus-within:ring-ring",
        className,
      )}
    >
      <Search aria-hidden className="size-4 shrink-0 text-muted-foreground" />
      <input
        type="search"
        aria-label={label}
        placeholder={placeholder}
        value={draft}
        onChange={(event) => setDraft(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Enter") {
            last.current = draft;
            onSearch(draft);
          }
        }}
        className="h-full min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-muted-foreground sm:text-sm"
      />
    </label>
  );
}

export type FilterChip = {
  key: string;
  label: ReactNode;
  onRemove: () => void;
};

/**
 * The list toolbar: search, the filters button with a count, extra controls
 * (the "Tömör" toggle, export) and below it the applied filters as chips.
 */
export function FilterBar({
  search,
  filterCount = 0,
  onOpenFilters,
  actions,
  chips = [],
  onClearAll,
  className,
}: {
  search?: ReactNode;
  filterCount?: number;
  onOpenFilters?: () => void;
  actions?: ReactNode;
  chips?: FilterChip[];
  onClearAll?: () => void;
  className?: string;
}) {
  const labels = useLabels();
  return (
    <div className={cn("flex flex-col gap-2", className)}>
      <div className="flex flex-wrap items-center gap-2">
        {search}
        {onOpenFilters && (
          <Button
            type="button"
            variant="secondary"
            size="xs"
            onClick={onOpenFilters}
          >
            <Filter aria-hidden />
            {labels.filters}
            {filterCount > 0 && (
              <span
                className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-foreground px-1.5 text-xs text-background"
                aria-label={`${filterCount} ${filterCount === 1 ? labels.filter : labels.filterPlural}`}
              >
                {filterCount}
              </span>
            )}
          </Button>
        )}
        {actions && (
          <div className="ml-auto flex items-center gap-3">{actions}</div>
        )}
      </div>
      {chips.length > 0 && (
        <div className="flex items-center gap-2 overflow-x-auto pb-1 sm:flex-wrap">
          {chips.map((chip) => (
            <span
              key={chip.key}
              className="inline-flex h-8 shrink-0 items-center gap-1 rounded-control border border-input pr-1 pl-3 text-sm font-semibold"
            >
              {chip.label}
              <button
                type="button"
                className="inline-flex size-6 items-center justify-center rounded-control hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                aria-label={`${labels.removeFilter}: ${typeof chip.label === "string" ? chip.label : chip.key}`}
                onClick={chip.onRemove}
              >
                <X aria-hidden className="size-4" />
              </button>
            </span>
          ))}
          {onClearAll && (
            <button
              type="button"
              className="shrink-0 text-sm font-semibold text-link hover:underline"
              onClick={onClearAll}
            >
              {labels.clearAll}
            </button>
          )}
        </div>
      )}
    </div>
  );
}

/** The filter panel: closes and writes the URL on "Alkalmazás". */
export function FilterSheet({
  open,
  onOpenChange,
  onApply,
  onReset,
  children,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onApply: () => void;
  onReset?: () => void;
  children: ReactNode;
}) {
  const labels = useLabels();
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="sm:max-w-md">
        <form
          className="flex min-h-0 flex-1 flex-col"
          onSubmit={(event) => {
            event.preventDefault();
            onApply();
          }}
        >
          <SheetHeader>
            <SheetTitle className="text-xl">{labels.filters}</SheetTitle>
          </SheetHeader>
          <SheetBody className="flex flex-col gap-4">{children}</SheetBody>
          <SheetFooter>
            {onReset && (
              <Button
                type="button"
                variant="outline"
                size="xs"
                onClick={onReset}
              >
                {labels.reset}
              </Button>
            )}
            <Button type="submit" size="xs">
              {labels.apply}
            </Button>
          </SheetFooter>
        </form>
      </SheetContent>
    </Sheet>
  );
}

/**
 * A confirmation with consequences: a title, one sentence on the effect, the
 * fields the action needs and a required reason, then Mégse and the action.
 * Escape and clicking outside cancel, but ask first when something is typed.
 */
export function ActionDialog({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel,
  confirmDisabled = false,
  variant = "default",
  pending = false,
  dirty = false,
  error,
  onConfirm,
  children,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: ReactNode;
  description?: ReactNode;
  confirmLabel: string;
  /** Prevent unchanged or invalid drafts from submitting, including through Enter. */
  confirmDisabled?: boolean;
  variant?: "default" | "destructive";
  pending?: boolean;
  /** Something is typed: dismissing asks before it is lost. */
  dirty?: boolean;
  /** A form-level error (e.g. a network failure), shown above the buttons. */
  error?: ReactNode;
  onConfirm: () => void;
  children: ReactNode;
}) {
  const labels = useLabels();
  const close = (next: boolean) => {
    if (next || pending) {
      if (!pending) onOpenChange(next);
      return;
    }
    if (dirty && !window.confirm(labels.discard)) return;
    onOpenChange(false);
  };
  return (
    <Sheet open={open} onOpenChange={close}>
      <SheetContent className="sm:max-w-[480px]">
        <form
          noValidate
          className="flex min-h-0 flex-1 flex-col"
          onSubmit={(event: FormEvent) => {
            event.preventDefault();
            if (!pending && !confirmDisabled) onConfirm();
          }}
        >
          <SheetHeader>
            <SheetTitle className="text-xl">{title}</SheetTitle>
            {description && <SheetDescription>{description}</SheetDescription>}
          </SheetHeader>
          <SheetBody className="flex flex-col gap-4">
            <fieldset disabled={pending} className="flex flex-col gap-4">
              {children}
            </fieldset>
            {error && (
              <p role="alert" className="text-sm text-destructive">
                {error}
              </p>
            )}
          </SheetBody>
          <SheetFooter>
            <Button
              type="button"
              variant="outline"
              size="xs"
              disabled={pending}
              onClick={() => close(false)}
            >
              {labels.cancel}
            </Button>
            <Button
              type="submit"
              variant={variant}
              size="xs"
              disabled={pending || confirmDisabled}
            >
              {pending ? labels.saving : confirmLabel}
            </Button>
          </SheetFooter>
        </form>
      </SheetContent>
    </Sheet>
  );
}

/** The required "Indoklás" of an ActionDialog; it goes into the history. */
export function ReasonField({
  value,
  onChange,
  error,
  placeholder,
}: {
  value: string;
  onChange: (value: string) => void;
  error?: string;
  placeholder?: string;
}) {
  const labels = useLabels();
  return (
    <Field>
      {labels.reason}
      <Textarea
        rows={3}
        className="min-h-20"
        required
        value={value}
        placeholder={placeholder}
        aria-invalid={error ? true : undefined}
        aria-describedby="action-reason-help"
        onChange={(event) => onChange(event.target.value)}
      />
      <FieldMessage id="action-reason-help" error={Boolean(error)}>
        {error ?? labels.historyHint}
      </FieldMessage>
    </Field>
  );
}
