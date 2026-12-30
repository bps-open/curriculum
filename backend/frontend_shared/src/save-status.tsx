import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useReducer,
  useState,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import { createLucideIcon, LoaderCircle, TriangleAlert } from "lucide-react";
import { useLabels } from "./labels";
import type { AutosaveStatus } from "./use-autosave";
import { cn } from "./utils";

// lucide's own cloud-check; the installed version does not have it yet.
const CloudCheck = createLucideIcon("CloudCheck", [
  ["path", { d: "M17.5 19H9a7 7 0 1 1 6.71-9h1.79a4.5 4.5 0 1 1 0 9Z", key: "cloud" }],
  ["path", { d: "m9 14.5 2 2 4-4", key: "check" }],
]);

const Slot = createContext<{
  element: HTMLElement | null;
  setElement: (element: HTMLElement | null) => void;
}>({ element: null, setElement: () => {} });

/** AppFrame provides it: the slot sits in the header, the status in the page. */
export function SaveStatusProvider({ children }: { children: ReactNode }) {
  const [element, setElement] = useState<HTMLElement | null>(null);
  const value = useMemo(() => ({ element, setElement }), [element]);
  return <Slot.Provider value={value}>{children}</Slot.Provider>;
}

/** Marks the place of the page's SaveStatus in the header, after the breadcrumb. */
export function SaveStatusSlot({ className }: { className?: string }) {
  return (
    <span
      ref={useContext(Slot).setElement}
      className={cn("mr-auto inline-flex shrink-0", className)}
    />
  );
}

/**
 * Whether the editor's work is on the server, always visible: it moves into
 * the header's SaveStatusSlot, without one it stays where it is rendered.
 * Render one at a time, for the item being edited. Publishing is PublishBar's.
 */
export function SaveStatus({
  status,
  savedAt,
  className,
}: {
  /** From useAutosave. */
  status: AutosaveStatus;
  /** The last successful save; null when it is not known. */
  savedAt?: Date | null;
  className?: string;
}) {
  const labels = useLabels();
  const text = labels.saveStatus;
  const { element } = useContext(Slot);
  const [, tick] = useReducer((count: number) => count + 1, 0);
  useEffect(() => {
    const timer = window.setInterval(tick, 30_000);
    return () => window.clearInterval(timer);
  }, []);

  const stopped = status === "paused" || status === "failed";
  const Icon = stopped ? TriangleAlert : status === "saving" ? LoaderCircle : CloudCheck;
  const time = status === "saved" && savedAt ? savedAt : null;
  const exact = time && `${text.lastSaved}: ${exactTime(time, labels.language, true)}`;
  const content = (
    <span
      title={exact ?? undefined}
      className={cn(
        "bps-save-status inline-flex items-center gap-1.5 whitespace-nowrap",
        stopped ? "font-semibold text-destructive" : "text-muted-foreground",
        className,
      )}
    >
      <Icon
        aria-hidden
        className={cn("size-4 shrink-0", status === "saving" && "motion-safe:animate-spin")}
      />
      {/* Only the state is announced, the passing minutes are not. */}
      <span role="status">
        {{ saved: text.saved, saving: labels.saving, paused: text.paused, failed: text.notSaved }[status]}
      </span>
      {time && (
        <>
          <span aria-hidden className="max-md:hidden">
            · {savedAgo(time, labels.language, text)}
          </span>
          <span className="sr-only">{exact}</span>
        </>
      )}
    </span>
  );
  return element ? createPortal(content, element) : content;
}

function savedAgo(
  time: Date,
  language: string,
  text: ReturnType<typeof useLabels>["saveStatus"],
) {
  // The server's clock may be a little ahead.
  const minutes = Math.max(0, Math.floor((Date.now() - time.getTime()) / 60_000));
  if (minutes < 1) return text.now;
  if (minutes < 60) return `${minutes} ${text.minutesAgo}`;
  if (minutes < 24 * 60) return `${Math.floor(minutes / 60)} ${text.hoursAgo}`;
  return exactTime(time, language, time.getFullYear() !== new Date().getFullYear());
}

function exactTime(time: Date, language: string, withYear: boolean) {
  const format = (options: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat(language, options).format(time);
  const day = format({ year: withYear ? "numeric" : undefined, month: "short", day: "numeric" });
  return `${day}, ${format({ hour: "2-digit", minute: "2-digit" })}`;
}
