import { useLabels } from "./labels";
import type { ReactNode } from "react";
import { Button } from "./button";
import { cn } from "./utils";

/**
 * The form page's sticky save bar across the whole content width: the state
 * on the left, Mégse and Mentés on the right. Mentés is active only with a
 * real change. On phones the two buttons share the width and the state text
 * moves above them.
 */
export function SaveBar({
  dirty,
  saving = false,
  saved = false,
  onCancel,
  saveLabel,
  cancelLabel,
  formId,
  onSave,
  className,
}: {
  dirty: boolean;
  saving?: boolean;
  /** After a successful save: "Minden változás mentve." */
  saved?: boolean;
  onCancel: () => void;
  saveLabel?: ReactNode;
  cancelLabel?: ReactNode;
  /** Submit this form instead of calling onSave. */
  formId?: string;
  onSave?: () => void;
  className?: string;
}) {
  const labels = useLabels();
  const saveText = saveLabel === undefined ? labels.save : saveLabel;
  const state = saving
    ? labels.saving
    : dirty
      ? labels.unsaved
      : saved
        ? labels.saved
        : "";
  return (
    <div
      className={cn(
        "sticky bottom-0 z-20 flex flex-col gap-2 border-t bg-background px-[var(--screen-padding,16px)] pt-2 pb-[max(8px,env(safe-area-inset-bottom))] md:min-h-15 md:flex-row md:items-center md:py-3",
        className,
      )}
    >
      <p
        role="status"
        className="text-center text-sm text-muted-foreground md:mr-auto md:text-left"
      >
        {state}
      </p>
      <div className="flex gap-2 [&>*]:flex-1 md:[&>*]:flex-none">
        <Button
          type="button"
          variant="outline"
          disabled={saving}
          onClick={onCancel}
        >
          {cancelLabel === undefined ? labels.cancel : cancelLabel}
        </Button>
        <Button
          type={formId ? "submit" : "button"}
          form={formId}
          disabled={!dirty || saving}
          onClick={formId ? undefined : onSave}
        >
          {saving ? labels.saving : saveText}
        </Button>
      </div>
    </div>
  );
}
