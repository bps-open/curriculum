import * as React from "react";
import * as SliderPrimitive from "@radix-ui/react-slider";
import { FieldLabelContext } from "./field";
import { cn } from "./utils";

/**
 * A relative value where the exact number matters little (image focus).
 * Black fill and a white 20px thumb with a black ring: never the browser's
 * blue. Show the current value next to the Field label. Arrows step 1,
 * PageUp/PageDown 10, Home/End to the ends.
 */
export function Slider({
  className,
  "aria-label": ariaLabel,
  "aria-labelledby": labelledBy,
  "aria-describedby": describedBy,
  "aria-invalid": invalid,
  id,
  ...props
}: React.ComponentProps<typeof SliderPrimitive.Root>) {
  const fieldLabel = React.useContext(FieldLabelContext);
  const values = props.value ?? props.defaultValue ?? [0];
  return (
    <SliderPrimitive.Root
      id={id}
      className={cn(
        "relative flex h-11 w-full touch-none items-center select-none data-[disabled]:opacity-50 md:h-5",
        className,
      )}
      {...props}
    >
      <SliderPrimitive.Track className="relative h-1 grow overflow-hidden rounded-full bg-muted shadow-[inset_0_0_0_1px_var(--border)]">
        <SliderPrimitive.Range className="absolute h-full bg-foreground" />
      </SliderPrimitive.Track>
      {values.map((_, index) => (
        <SliderPrimitive.Thumb
          key={index}
          aria-label={ariaLabel}
          aria-labelledby={labelledBy ?? (ariaLabel ? undefined : fieldLabel)}
          aria-describedby={describedBy}
          aria-invalid={invalid}
          className="block size-5 rounded-full border-2 border-foreground bg-background focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:outline-none"
        />
      ))}
    </SliderPrimitive.Root>
  );
}
