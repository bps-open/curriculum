import { useLabels } from "./labels";
import { useContext, useEffect, useId, useRef, useState } from "react";
import { Check, ChevronsUpDown, X } from "lucide-react";
import { FieldLabelContext } from "./field";
import { Input } from "./input";
import { cn } from "./utils";

export type SearchSelectOption = { value: string; label: string };

type SearchSelectProps = {
  /** Used for selection actions and as the visible label outside Field. */
  label: string;
  /** Keep the label for screen readers only, e.g. under a table column header. */
  hideLabel?: boolean;
  options: SearchSelectOption[];
  placeholder?: string;
  disabled?: boolean;
  required?: boolean;
  id?: string;
  className?: string;
  "aria-describedby"?: string;
  "aria-invalid"?: React.AriaAttributes["aria-invalid"];
} & (
  | {
      multiple?: false;
      value: string | null;
      onValueChange: (value: string | null) => void;
    }
  | {
      multiple: true;
      value: string[];
      onValueChange: (value: string[]) => void;
    }
);

const searchText = (value: string) =>
  value.normalize("NFKD").replace(/\p{M}/gu, "").toLocaleLowerCase("hu");

/** A keyboard-accessible, accent-insensitive picker, with optional multiple selection. */
export function SearchSelect(props: SearchSelectProps) {
  const labels = useLabels();
  const generatedId = useId();
  const fieldLabel = useContext(FieldLabelContext);
  const id = props.id ?? generatedId;
  const listId = `${id}-options`;
  const input = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const selected = props.multiple
    ? props.value
    : props.value === null
      ? []
      : [props.value];
  const labelOf = (value: string) =>
    props.options.find((option) => option.value === value)?.label ?? value;
  const matches = props.options.filter((option) =>
    searchText(option.label).includes(searchText(query.trim())),
  );
  const expanded = open && !props.disabled;
  const activeIndex = Math.min(active, matches.length - 1);

  useEffect(() => {
    if (expanded)
      (
        list.current?.children[activeIndex] as HTMLElement | undefined
      )?.scrollIntoView?.({ block: "nearest" });
  }, [expanded, activeIndex]);

  useEffect(() => {
    input.current?.setCustomValidity(
      props.required && selected.length === 0
        ? labels.selectOption
        : "",
    );
  }, [props.required, selected.length, labels.selectOption]);

  function choose(value: string) {
    if (props.disabled) return;
    if (props.multiple) {
      props.onValueChange(
        props.value.includes(value)
          ? props.value.filter((item) => item !== value)
          : [...props.value, value],
      );
      setQuery("");
    } else {
      props.onValueChange(value);
      setOpen(false);
    }
    setActive(0);
    input.current?.focus();
  }

  return (
    <div
      className={cn("relative grid min-w-0 gap-2", props.className)}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);
      }}
    >
      {!fieldLabel && (
        <label
          htmlFor={id}
          className={cn("text-sm font-semibold", props.hideLabel && "sr-only")}
        >
          {props.label}
        </label>
      )}
      {props.multiple && selected.length > 0 && (
        <ul
          className="flex flex-wrap gap-1.5"
          aria-label={`${props.label}: ${labels.selected}`}
        >
          {selected.map((value) => (
            <li
              key={value}
              className="inline-flex max-w-full items-center gap-1 rounded-sm border border-border bg-background py-0.5 pl-2.5 text-sm"
            >
              <span className="break-words">{labelOf(value)}</span>
              <button
                type="button"
                disabled={props.disabled}
                aria-label={`${labels.removeItem}: ${labelOf(value)}`}
                className="inline-flex size-8 shrink-0 items-center justify-center rounded-sm hover:bg-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50"
                onClick={() => {
                  if (props.multiple)
                    props.onValueChange(
                      props.value.filter((item) => item !== value),
                    );
                }}
              >
                <X aria-hidden className="size-4" />
              </button>
            </li>
          ))}
        </ul>
      )}
      <div className="relative">
        <Input
          ref={input}
          id={id}
          role="combobox"
          data-bps-popup-open={expanded || undefined}
          aria-autocomplete="list"
          aria-expanded={expanded}
          aria-controls={listId}
          aria-activedescendant={
            expanded && matches[activeIndex]
              ? `${id}-option-${activeIndex}`
              : undefined
          }
          aria-describedby={props["aria-describedby"]}
          aria-invalid={props["aria-invalid"]}
          autoComplete="off"
          disabled={props.disabled}
          required={props.required && selected.length === 0}
          placeholder={props.placeholder ?? labels.typeToSearch}
          value={
            !props.multiple && !expanded && props.value !== null
              ? labelOf(props.value)
              : query
          }
          className="pr-11"
          onClick={() => {
            if (!expanded) {
              setQuery("");
              setActive(0);
              setOpen(true);
            }
          }}
          onFocus={() => {
            setQuery("");
            setActive(0);
            setOpen(true);
          }}
          onChange={(event) => {
            setQuery(event.target.value);
            setActive(0);
            setOpen(true);
          }}
          onKeyDown={(event) => {
            if (event.key === "ArrowDown" || event.key === "ArrowUp") {
              event.preventDefault();
              if (!expanded) {
                setOpen(true);
                setQuery("");
                setActive(0);
                return;
              }
              if (matches.length)
                setActive(
                  (activeIndex +
                    (event.key === "ArrowDown" ? 1 : -1) +
                    matches.length) %
                    matches.length,
                );
            } else if (event.key === "Enter" && expanded) {
              event.preventDefault();
              if (matches[activeIndex]) choose(matches[activeIndex].value);
            } else if (event.key === "Escape" && expanded) {
              event.preventDefault();
              event.stopPropagation();
              setOpen(false);
            }
          }}
        />
        {!props.multiple && props.value !== null && !props.required ? (
          <button
            type="button"
            disabled={props.disabled}
            aria-label={`${labels.clearSelection}: ${props.label}`}
            className="absolute top-1.5 right-1.5 inline-flex size-9 items-center justify-center rounded-sm text-muted-foreground hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            onClick={() => {
              if (!props.multiple) props.onValueChange(null);
              setQuery("");
            }}
          >
            <X aria-hidden className="size-4" />
          </button>
        ) : (
          <ChevronsUpDown
            aria-hidden
            className="pointer-events-none absolute top-4 right-4 size-4 text-muted-foreground"
          />
        )}
      </div>
      {expanded && (
        <div
          ref={list}
          className="absolute inset-x-0 top-full z-40 mt-1 max-h-60 overflow-y-auto rounded-sm border bg-background p-1 shadow-card"
          role="listbox"
          id={listId}
          aria-label={`${props.label}: ${labels.results}`}
          aria-multiselectable={props.multiple || undefined}
        >
          {matches.length ? (
            matches.map((option, index) => (
              <button
                key={option.value}
                type="button"
                role="option"
                id={`${id}-option-${index}`}
                aria-selected={selected.includes(option.value)}
                tabIndex={-1}
                onMouseDown={(event) => event.preventDefault()}
                onMouseMove={() => setActive(index)}
                onClick={() => choose(option.value)}
                className={cn(
                  "flex w-full items-center gap-2 rounded-sm px-3 py-2.5 text-left text-sm",
                  index === activeIndex && "bg-muted",
                )}
              >
                <Check
                  aria-hidden
                  className={cn(
                    "size-4 shrink-0",
                    !selected.includes(option.value) && "invisible",
                  )}
                />
                <span className="break-words">{option.label}</span>
              </button>
            ))
          ) : (
            <p className="px-3 py-2.5 text-sm text-muted-foreground">
              {labels.noResults}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
