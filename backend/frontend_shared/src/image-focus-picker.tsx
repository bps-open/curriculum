import { useId, useRef, type KeyboardEvent, type PointerEvent } from "react";
import { Field, FieldMessage } from "./field";
import { Input } from "./input";

export type ImageFocus = { x: number; y: number };
export type ImageCropPreview = { label: string; aspectRatio: number };

type Props = {
  label: string;
  src: string;
  alt: string;
  value: ImageFocus;
  onChange: (value: ImageFocus) => void;
  previews?: readonly ImageCropPreview[];
  disabled?: boolean;
};

const percent = (value: number) =>
  Math.round(Math.min(100, Math.max(0, value)));

/** Coordinates use CSS object-position percentages, shared with the renderer. */
export function ImageFocusPicker({
  label,
  src,
  alt,
  value,
  onChange,
  previews = [],
  disabled = false,
}: Props) {
  const helpId = useId();
  const pointer = useRef<number | null>(null);
  const x = percent(value.x);
  const y = percent(value.y);

  function change(next: ImageFocus) {
    if (disabled || !Number.isFinite(next.x) || !Number.isFinite(next.y))
      return;
    const bounded = { x: percent(next.x), y: percent(next.y) };
    if (bounded.x !== x || bounded.y !== y) onChange(bounded);
  }

  function move(event: PointerEvent<HTMLButtonElement>) {
    const rect = event.currentTarget.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;
    change({
      x: ((event.clientX - rect.left) / rect.width) * 100,
      y: ((event.clientY - rect.top) / rect.height) * 100,
    });
  }

  function keyDown(event: KeyboardEvent<HTMLButtonElement>) {
    const step = event.shiftKey ? 10 : 1;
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
    <fieldset disabled={disabled} className="grid min-w-0 gap-3 border-0 p-0">
      <legend className="mb-2 text-sm font-semibold">{label} fókusza</legend>
      <FieldMessage id={helpId}>
        Kattints a kép fontos részére, vagy húzd oda a jelölőt. Billentyűzettel
        a nyilakkal állíthatod, Shift mellett nagyobb lépéssel. A Home középre
        állít.
      </FieldMessage>
      <div className="p-3">
        <div className="relative mx-auto w-fit max-w-full">
          <img
            src={src}
            alt={alt}
            draggable={false}
            className="block max-h-80 max-w-full rounded-md"
          />
          <button
            type="button"
            aria-label={`${label}: fókuszpont beállítása`}
            aria-describedby={helpId}
            disabled={disabled}
            className="absolute inset-0 touch-none cursor-crosshair rounded-md focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring disabled:cursor-default"
            onKeyDown={keyDown}
            onPointerDown={(event) => {
              if (disabled || !event.isPrimary || event.button !== 0) return;
              pointer.current = event.pointerId;
              event.currentTarget.setPointerCapture(event.pointerId);
              event.currentTarget.focus();
              move(event);
            }}
            onPointerMove={(event) => {
              if (pointer.current === event.pointerId) move(event);
            }}
            onPointerUp={() => {
              pointer.current = null;
            }}
            onPointerCancel={() => {
              pointer.current = null;
            }}
            onLostPointerCapture={() => {
              pointer.current = null;
            }}
          >
            <span
              aria-hidden="true"
              className="pointer-events-none absolute size-6 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-background bg-primary ring-2 ring-foreground shadow-md"
              style={{ left: `${x}%`, top: `${y}%` }}
            >
              <span className="absolute inset-2 rounded-full bg-background" />
            </span>
          </button>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Field>
          Vízszintes fókusz (%)
          <Input
            type="number"
            min={0}
            max={100}
            step={1}
            value={x}
            onChange={(event) => {
              if (event.target.value !== "")
                change({ x: event.target.valueAsNumber, y });
            }}
          />
        </Field>
        <Field>
          Függőleges fókusz (%)
          <Input
            type="number"
            min={0}
            max={100}
            step={1}
            value={y}
            onChange={(event) => {
              if (event.target.value !== "")
                change({ x, y: event.target.valueAsNumber });
            }}
          />
        </Field>
      </div>
      {previews.length > 0 && (
        <div className="grid gap-4 sm:grid-cols-2">
          {previews.map((preview) => (
            <figure
              key={preview.label}
              className="m-0 grid content-start gap-2"
            >
              <figcaption className="text-sm font-semibold">
                {preview.label}
              </figcaption>
              <img
                src={src}
                alt={`${preview.label}: ${alt}`}
                draggable={false}
                className="block w-full rounded-md object-cover"
                style={{
                  aspectRatio: preview.aspectRatio,
                  objectPosition: `${x}% ${y}%`,
                }}
              />
            </figure>
          ))}
        </div>
      )}
    </fieldset>
  );
}
