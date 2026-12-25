import { useLabels } from "./labels";
import { Search } from "lucide-react";
import { Suspense, useEffect, useRef, useState, type ReactNode } from "react";
import {
  Sheet,
  SheetTrigger,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetBody,
} from "./sheet";

/** Shared command surface; applications own queries, permissions and destinations. */
export function CommandSearch({
  compact = false,
  children,
}: {
  compact?: boolean;
  children: (close: () => void) => ReactNode;
}) {
  const labels = useLabels();
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (
        event.defaultPrevented ||
        event.repeat ||
        event.isComposing ||
        trigger.current?.checkVisibility?.() === false
      )
        return;
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setOpen((value) => !value);
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);
  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <button
          ref={trigger}
          type="button"
          aria-label={labels.search}
          title={`${labels.search} (⌘K / Ctrl+K)`}
          className={
            compact
              ? "inline-flex size-10 items-center justify-center rounded-control border border-input bg-background text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
              : "flex h-11 w-full items-center gap-2 rounded-sm border border-input bg-background px-3 text-sm text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
          }
        >
          <Search className="size-4 shrink-0" aria-hidden />
          {!compact && (
            <>
              <span className="flex-1 text-left">{labels.search}</span>
              <kbd
                className="rounded-xs bg-muted px-1.5 py-0.5 font-sans text-xs"
                aria-hidden
              >
                ⌘K
              </kbd>
            </>
          )}
        </button>
      </SheetTrigger>
      <SheetContent
        className="sm:top-24 sm:translate-y-0 sm:max-w-xl"
        aria-describedby={undefined}
        data-testid="command-search"
      >
        <SheetHeader>
          <SheetTitle>{labels.search}</SheetTitle>
        </SheetHeader>
        <SheetBody className="min-h-72">
          <Suspense fallback={<p role="status">{labels.loading}</p>}>
            {open && children(() => setOpen(false))}
          </Suspense>
        </SheetBody>
      </SheetContent>
    </Sheet>
  );
}

/** Keyboard navigation over an application's rendered command links. */
export function useCommandNavigation(count: number) {
  const [active, setActive] = useState(0);
  const results = useRef<HTMLDivElement>(null);
  const activeIndex = count === 0 ? -1 : Math.min(active, count - 1);
  const onKeyDown = (event: React.KeyboardEvent) => {
    if (event.nativeEvent.isComposing) return;
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      const delta = event.key === "ArrowDown" ? 1 : -1;
      setActive((value) =>
        count === 0 ? 0 : (Math.min(value, count - 1) + delta + count) % count,
      );
    } else if (event.key === "Enter" && activeIndex >= 0) {
      event.preventDefault();
      const links = results.current?.querySelectorAll<HTMLAnchorElement>("a[href]");
      links?.[activeIndex]?.click();
    }
  };
  return { activeIndex, results, onKeyDown, reset: () => setActive(0) };
}
