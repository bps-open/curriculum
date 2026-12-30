import type { ReactNode } from "react";
import { CircleAlert, Redo2, TriangleAlert, Undo2 } from "lucide-react";
import { Alert, AlertDescription } from "./alert";
import { Button } from "./button";
import { DropdownMenuItem, DropdownMenuSeparator } from "./dropdown-menu";
import { useLabels } from "./labels";
import { SplitButton } from "./split-button";
import { cn } from "./utils";

/**
 * - `published`: readers see everything the editor wrote.
 * - `saving`: typing or saving; `draft`: the draft is on the server.
 * - `paused`: a conflict (or the application) stopped saving.
 * - `failed`: the last save failed, the text is only on this page.
 * SaveStatus tells these apart; the bar only says what readers see.
 */
export type PublishState = "published" | "saving" | "draft" | "paused" | "failed";

/**
 * The sticky bar of a page whose draft saves itself: what readers see
 * on the left, publishing on the right. SaveStatus shows the saving itself. There is no save button. Every
 * "…" action only asks for a dialog; the application confirms and performs it.
 * Actions without a handler are not shown.
 */
export function PublishBar({
  state,
  hasPublished,
  item,
  message,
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
  /**
   * A published version exists: only then can a draft be discarded or the page
   * unpublished. Undefined while it is not known: the bar says nothing yet.
   */
  hasPublished: boolean | undefined;
  /** Names the edited item when the page has several. */
  item?: ReactNode;
  /** Replaces the built-in explanation above the bar in `paused` and `failed`. */
  message?: ReactNode;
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
  const text = labels.publishBar;
  const published = state === "published";
  const stopped = state === "paused" || state === "failed";
  const status = published
    ? text.allPublished
    : hasPublished
      ? `${text.unpublished} · ${text.readersSee}`
      : hasPublished === false && text.neverPublished;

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

  return (
    <div
      className={cn(
        "sticky bottom-0 z-20 flex flex-col gap-2 border-t bg-background px-[var(--screen-padding,16px)] pt-2 pb-[max(8px,env(safe-area-inset-bottom))] md:py-3",
        className,
      )}
    >
      {stopped && (
        <Alert role="alert" variant={state === "failed" ? "destructive" : "warning"}>
          {state === "failed" ? <CircleAlert aria-hidden /> : <TriangleAlert aria-hidden />}
          <AlertDescription>
            {message || (state === "failed" ? text.failedHelp : text.pausedHelp)}
          </AlertDescription>
        </Alert>
      )}
      <div className="flex flex-col gap-2 md:flex-row md:items-center">
        <p
          role="status"
          className="min-w-0 text-center text-sm break-words text-muted-foreground md:mr-auto md:text-left"
        >
          {item && <span className="font-semibold text-foreground">{item}{status && " · "}</span>}
          {status}
        </p>
        <div className="flex shrink-0 gap-2">
          {onUndo && (
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label={labels.undo}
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
              aria-label={labels.redo}
              disabled={!canRedo}
              onClick={onRedo}
            >
              <Redo2 aria-hidden />
            </Button>
          )}
          <SplitButton
            className="flex-1 md:flex-none"
            disabled={published || stopped}
            onClick={onPublish}
            menuSide="top"
            menuLabel={text.moreActions}
            menu={menu}
          >
            {published ? text.published : text.publish}
          </SplitButton>
        </div>
      </div>
    </div>
  );
}
