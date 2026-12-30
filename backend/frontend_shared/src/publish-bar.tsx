import {
  createContext,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import { CircleAlert, Redo2, TriangleAlert, Undo2 } from "lucide-react";
import { Alert, AlertDescription } from "./alert";
import { Badge } from "./badge";
import { Button } from "./button";
import { DensityContext } from "./density";
import { DropdownMenuItem, DropdownMenuSeparator } from "./dropdown-menu";
import { useLabels } from "./labels";
import { SaveStatus } from "./save-status";
import { SplitButton } from "./split-button";
import { cn } from "./utils";

const Slot = createContext<{
  element: HTMLElement | null;
  setElement: (element: HTMLElement | null) => void;
}>({ element: null, setElement: () => {} });

/** AppFrame provides it: the slot sits in the header, the bar in the page. */
export function PublishBarProvider({ children }: { children: ReactNode }) {
  const [element, setElement] = useState<HTMLElement | null>(null);
  const value = useMemo(() => ({ element, setElement }), [element]);
  return <Slot.Provider value={value}>{children}</Slot.Provider>;
}

/** The place of the page's PublishBar in the header, right after the breadcrumb. */
export function PublishBarSlot() {
  return <div ref={useContext(Slot).setElement} className="contents" />;
}

/**
 * - `published`: readers see everything the editor wrote.
 * - `saving`: typing or saving; `draft`: the draft is on the server.
 * - `paused`: a conflict (or the application) stopped saving.
 * - `failed`: the last save failed, the text is only on this page.
 */
export type PublishState = "published" | "saving" | "draft" | "paused" | "failed";

/**
 * The header of a page whose draft saves itself: whether the work is saved,
 * whether readers see it, and publishing. It moves into the header's
 * PublishBarSlot; without one it sticks to the top where it is rendered.
 * Render one at a time, for the item being edited. There is no save button.
 * Every "…" action only asks for a dialog; the application confirms and
 * performs it. Actions without a handler are not shown.
 */
export function PublishBar({
  state,
  savedAt,
  hasPublished,
  label,
  item,
  message,
  notice,
  onPublish,
  onPreview,
  onDiscard,
  onChangeAudience,
  onUnpublish,
  onUndo,
  canUndo = true,
  onRedo,
  canRedo = true,
  className,
}: {
  state: PublishState;
  /** The last successful save, from useAutosave; null when it is not known. */
  savedAt?: Date | null;
  /**
   * A published version exists: only then can a draft be discarded or the page
   * unpublished. Undefined while it is not known: the bar says nothing yet.
   */
  hasPublished: boolean | undefined;
  /** The region's accessible name. */
  label?: string;
  /** Names the edited item when it is not the one the page is about. */
  item?: ReactNode;
  /** Replaces the built-in explanation under the bar in `paused` and `failed`. */
  message?: ReactNode;
  /** A short message under the bar, e.g. who else has the page open. */
  notice?: ReactNode;
  /** Save the draft first (useAutosave's flush), then open the dialog. */
  onPublish: () => void;
  onPreview?: () => void;
  onDiscard?: () => void;
  onChangeAudience?: () => void;
  onUnpublish?: () => void;
  onUndo?: () => void;
  canUndo?: boolean;
  onRedo?: () => void;
  canRedo?: boolean;
  className?: string;
}) {
  const labels = useLabels();
  const { element } = useContext(Slot);
  const density = useContext(DensityContext);
  const text = labels.publishBar;
  const published = state === "published";
  const stopped = state === "paused" || state === "failed";
  const waiting =
    !published &&
    (hasPublished ? text.unpublished : hasPublished === false && text.neverPublished);

  const safe = published
    ? { label: text.changeAudience, run: onChangeAudience }
    : { label: text.preview, run: onPreview };
  const destructive = [
    { label: text.discardDraft, run: published ? undefined : onDiscard },
    { label: text.unpublish, run: onUnpublish },
  ].filter(({ run }) => run && (published || hasPublished));
  const menu = (safe.run || destructive.length > 0) && (
    <>
      {safe.run && <DropdownMenuItem onSelect={safe.run}>{safe.label}</DropdownMenuItem>}
      {safe.run && destructive.length > 0 && <DropdownMenuSeparator />}
      {destructive.map(({ label, run }) => (
        <DropdownMenuItem key={label} destructive onSelect={run}>
          {label}
        </DropdownMenuItem>
      ))}
    </>
  );

  const bar = (
    <section
      aria-label={label ?? text.label}
      // In the header its parts are the header's own flex items.
      className={cn(
        "bps-publish-bar",
        element
          ? "contents"
          : "sticky top-0 z-20 flex flex-wrap items-center justify-end gap-x-3 gap-y-2 border-b bg-background px-[var(--screen-padding,16px)] py-2",
        className,
      )}
    >
      {item && (
        <span className="min-w-0 flex-1 basis-0 truncate text-right font-semibold max-md:sr-only">
          {item}
        </span>
      )}
      <SaveStatus
        className="max-md:min-w-0 max-md:flex-1 max-md:basis-0 max-md:leading-4 max-md:whitespace-normal"
        status={published || state === "draft" ? "saved" : state}
        savedAt={savedAt}
      />
      {/* Below 1280px there is no room: the page shows it beside its title. */}
      {waiting && (
        <Badge variant="warning" className="max-xl:hidden">
          {waiting}
        </Badge>
      )}
      <div data-density={density} className="flex shrink-0 gap-1">
        {onUndo && (
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="max-md:w-9"
            aria-label={labels.undo}
            title={labels.undo}
            disabled={!canUndo}
            onClick={onUndo}
          >
            <Undo2 aria-hidden />
          </Button>
        )}
        {onRedo && (
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="max-md:w-9"
            aria-label={labels.redo}
            title={labels.redo}
            disabled={!canRedo}
            onClick={onRedo}
          >
            <Redo2 aria-hidden />
          </Button>
        )}
        <SplitButton
          // Five controls share a 375px wide row; their height stays 44px.
          className="max-md:[&>button]:w-9 max-md:[&>button:first-child]:w-auto max-md:[&>button:first-child]:px-3"
          disabled={published || stopped}
          onClick={onPublish}
          menuLabel={text.moreActions}
          menu={menu}
        >
          {published ? text.published : text.publish}
        </SplitButton>
      </div>
      {stopped && (
        <Alert
          role="alert"
          variant={state === "failed" ? "destructive" : "warning"}
          className="order-last basis-full"
        >
          {state === "failed" ? <CircleAlert aria-hidden /> : <TriangleAlert aria-hidden />}
          <AlertDescription>
            {message || (state === "failed" ? text.failedHelp : text.pausedHelp)}
          </AlertDescription>
        </Alert>
      )}
      {notice && (
        <div role="status" className="order-last basis-full text-sm">
          {notice}
        </div>
      )}
    </section>
  );
  return element ? createPortal(bar, element) : bar;
}
