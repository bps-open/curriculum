import { useLabels } from "./labels";
import { useId, type ReactNode } from "react";
import { Copy } from "lucide-react";
import { Button } from "./button";
import { FieldMessage } from "./field";
import { cn } from "./utils";

/**
 * A value to see and copy but never edit (a generated id, a template's text,
 * a computed preview). Full-contrast text on muted with a border: not a
 * disabled input, which means "temporarily not editable".
 */
export function ReadOnlyField({
  label,
  value,
  help,
  onCopy,
  className,
}: {
  label: ReactNode;
  /** A string, or paragraphs (several lines grow the box). */
  value: ReactNode;
  help?: ReactNode;
  /** Shows a copy button; the caller copies and shows "Kimásoltad." */
  onCopy?: () => void;
  className?: string;
}) {
  const labels = useLabels();
  const id = useId();
  return (
    <div
      role="group"
      aria-labelledby={`${id}-label`}
      className={cn("flex min-w-0 flex-col gap-2", className)}
    >
      <span id={`${id}-label`} className="text-sm font-semibold">
        {label}
      </span>
      <div className="flex min-h-[var(--field-h,48px)] items-start gap-2 rounded-sm border bg-muted px-3 py-2 text-[length:var(--field-font,16px)] break-words [&_p+p]:mt-2">
        <div className="min-w-0 flex-1 self-center">{value}</div>
        {onCopy && (
          <Button
            type="button"
            variant="ghost"
            className="-my-1 size-7 p-0"
            aria-label={labels.copy}
            onClick={onCopy}
          >
            <Copy aria-hidden />
          </Button>
        )}
      </div>
      {help && <FieldMessage className="-mt-1">{help}</FieldMessage>}
    </div>
  );
}
