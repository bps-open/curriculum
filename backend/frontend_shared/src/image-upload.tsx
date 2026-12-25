import { useLabels } from "./labels";
import {
  useId,
  useRef,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
} from "react";
import { ImageIcon, Upload } from "lucide-react";
import { Button } from "./button";
import { Field, FieldMessage } from "./field";
import type { ImageCropPreview, ImageFocus } from "./image-focus-picker";
import { Input } from "./input";
import { Progress } from "./progress";
import { cn } from "./utils";

const percent = (value: number) => Math.round(Math.min(100, Math.max(0, value)));

/**
 * One image with a focus point (an event's cover): a 16:9 preview, replace and
 * remove, and the required alt text. The focus point is set on the image only:
 * click or drag the marker, or move it 5% with the arrow keys. Without an image only the
 * empty box and "Kép választása" show. Removal takes effect on Save: the
 * caller keeps the draft. Focus values are CSS object-position percentages.
 */
export function ImageUpload({
  label: labelOverride,
  src,
  fileName,
  focus,
  onFocusChange,
  alt,
  onAltChange,
  onSelectFile,
  onRemove,
  accept = "image/jpeg,image/png,image/webp",
  help: helpOverride,
  uploading = false,
  progress,
  error,
  previews = [],
  disabled = false,
  className,
}: {
  label?: ReactNode;
  /** The current preview; null shows the empty state. */
  src: string | null;
  fileName?: string;
  focus: ImageFocus;
  onFocusChange: (focus: ImageFocus) => void;
  alt: string;
  onAltChange: (alt: string) => void;
  onSelectFile: (file: File) => void;
  onRemove: () => void;
  accept?: string;
  /** The constraint and the consent sentence. */
  help?: ReactNode;
  uploading?: boolean;
  progress?: number;
  error?: ReactNode;
  /** Optional crop examples (desktop hero, mobile card). */
  previews?: readonly ImageCropPreview[];
  disabled?: boolean;
  className?: string;
}) {
  const labels = useLabels();
  const label = labelOverride === undefined ? labels.cover : labelOverride;
  const help = helpOverride === undefined ? labels.uploadHelp : helpOverride;
  const id = useId();
  const file = useRef<HTMLInputElement>(null);
  const pointer = useRef<number | null>(null);
  const marker = useRef<HTMLSpanElement>(null);
  const x = percent(focus.x);
  const y = percent(focus.y);
  const locked = disabled || uploading;

  function change(next: ImageFocus) {
    if (locked || !Number.isFinite(next.x) || !Number.isFinite(next.y)) return;
    const bounded = { x: percent(next.x), y: percent(next.y) };
    if (bounded.x !== x || bounded.y !== y) onFocusChange(bounded);
  }
  function move(event: PointerEvent<HTMLDivElement>) {
    const rect = event.currentTarget.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;
    change({
      x: ((event.clientX - rect.left) / rect.width) * 100,
      y: ((event.clientY - rect.top) / rect.height) * 100,
    });
  }
  function keyDown(event: KeyboardEvent<HTMLSpanElement>) {
    const step = 5;
    const moves: Record<string, ImageFocus> = {
      ArrowLeft: { x: x - step, y },
      ArrowRight: { x: x + step, y },
      ArrowUp: { x, y: y - step },
      ArrowDown: { x, y: y + step },
      Home: { x: 50, y: 50 },
    };
    const next = moves[event.key];
    if (next) {
      event.preventDefault();
      change(next);
    }
  }

  return (
    <div className={cn("flex min-w-0 flex-col gap-4", className)}>
      <div role="group" aria-labelledby={`${id}-label`} className="flex flex-col gap-2">
        <span id={`${id}-label`} className="text-sm font-semibold">
          {label}
        </span>
        <div className="flex flex-col gap-4 md:flex-row md:items-start">
          {src ? (
            <div className="relative aspect-video w-full shrink-0 overflow-hidden rounded-md bg-muted md:w-60">
              <img
                src={src}
                alt=""
                draggable={false}
                className="block size-full object-cover"
                style={{ objectPosition: `${x}% ${y}%` }}
              />
              <div
                aria-hidden
                className={cn(
                  "absolute inset-0 touch-none rounded-md",
                  locked ? "cursor-default" : "cursor-crosshair",
                )}
                onPointerDown={(event) => {
                  if (locked || !event.isPrimary || event.button !== 0) return;
                  // Keep the focus on the marker: no mousedown focus change.
                  event.preventDefault();
                  pointer.current = event.pointerId;
                  event.currentTarget.setPointerCapture?.(event.pointerId);
                  move(event);
                  marker.current?.focus();
                }}
                onPointerMove={(event) => {
                  if (pointer.current === event.pointerId) move(event);
                }}
                onPointerUp={() => (pointer.current = null)}
                onPointerCancel={() => (pointer.current = null)}
              />
              <span
                ref={marker}
                role="slider"
                tabIndex={locked ? -1 : 0}
                aria-label={labels.focusPoint}
                aria-describedby={`${id}-focus-help`}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={x}
                aria-valuetext={`${x}% ${labels.horizontal}, ${y}% ${labels.vertical}`}
                aria-disabled={locked || undefined}
                onKeyDown={keyDown}
                className="pointer-events-none absolute flex size-11 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full focus-visible:outline-2 focus-visible:outline-ring md:size-7"
                style={{ left: `${x}%`, top: `${y}%` }}
              >
                <span className="size-5 rounded-full border-2 border-background ring-1 ring-foreground" />
              </span>
              {fileName && (
                <span className="pointer-events-none absolute bottom-2 left-3 max-w-[85%] truncate rounded-sm bg-background/85 px-1.5 text-xs">
                  {fileName}
                </span>
              )}
            </div>
          ) : (
            <div className="flex aspect-video w-full shrink-0 flex-col items-center justify-center gap-2 rounded-md border border-dashed border-input bg-muted text-sm text-muted-foreground md:w-60">
              <ImageIcon aria-hidden className="size-6" />
              {labels.noCover}
            </div>
          )}
          <div className="flex min-w-0 flex-col gap-2">
            {src && (
              <FieldMessage id={`${id}-focus-help`} className="order-last">
                {labels.focusHint}
              </FieldMessage>
            )}
            <div className="flex gap-2 [&>*]:flex-1 md:[&>*]:flex-none">
              <Button
                type="button"
                variant="secondary"
                disabled={locked}
                onClick={() => file.current?.click()}
              >
                <Upload aria-hidden />
                {src ? labels.replaceImage : labels.chooseImage}
              </Button>
              {src && (
                <Button type="button" variant="outline" disabled={locked} onClick={onRemove}>
                  {labels.remove}
                </Button>
              )}
            </div>
            <input
              ref={file}
              type="file"
              accept={accept}
              className="sr-only"
              tabIndex={-1}
              aria-label={src ? labels.replaceImage : labels.chooseImage}
              disabled={locked}
              onChange={(event) => {
                const chosen = event.target.files?.[0];
                if (chosen) onSelectFile(chosen);
                event.target.value = "";
              }}
            />
            {uploading && <Progress value={progress} aria-label={labels.upload} />}
            {error ? (
              <FieldMessage error>{error}</FieldMessage>
            ) : (
              help && <FieldMessage>{help}</FieldMessage>
            )}
          </div>
        </div>
      </div>
      {src && (
        <>
          <Field label={labels.alt}>
            <Input
              value={alt}
              maxLength={300}
              disabled={disabled}
              onChange={(event) => onAltChange(event.target.value)}
            />
          </Field>
          {previews.length > 0 && (
            <div className="grid gap-4 sm:grid-cols-2">
              {previews.map((preview) => (
                <figure key={preview.label} className="m-0 grid content-start gap-2">
                  <figcaption className="text-sm font-semibold">{preview.label}</figcaption>
                  <img
                    src={src}
                    alt={`${preview.label}: ${alt}`}
                    draggable={false}
                    className="block w-full rounded-md object-cover"
                    style={{ aspectRatio: preview.aspectRatio, objectPosition: `${x}% ${y}%` }}
                  />
                </figure>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}
