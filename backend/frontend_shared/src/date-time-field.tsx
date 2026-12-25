import { useLabels, type UILanguage } from "./labels";
import {
  useEffect,
  useId,
  useImperativeHandle,
  useLayoutEffect,
  useRef,
  useState,
  type ComponentProps,
} from "react";
import * as Popover from "@radix-ui/react-popover";
import { Calendar, ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "./button";
import { Input } from "./input";
import { useDensity } from "./density";
import { cn } from "./utils";

/** Budapest wall time: "2026-11-19T18:00", or "2026-11-19" without time. */
export type WallTime = string;

const pad = (value: number) => String(value).padStart(2, "0");

/** "2026-11-19T18:00" → "2026. 11. 19. 18:00" */
export function formatWallTime(value: WallTime, language: UILanguage = "hu"): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2}))?$/.exec(value);
  if (!match) return "";
  const [, y, m, d, hh, mm] = match;
  if (language === "en") return value.replace("T", " ");
  return hh ? `${y}. ${m}. ${d}. ${hh}:${mm}` : `${y}. ${m}. ${d}.`;
}

/** Accepts "2026. 11. 19. 18:00", "2026.11.19 18:00" and "2026-11-19T18:00". */
export function parseWallTime(text: string, withTime: boolean): WallTime | null {
  const match =
    /^\s*(\d{4})[.\-/]\s*(\d{1,2})[.\-/]\s*(\d{1,2})\.?(?:[\sT]+(\d{1,2})[:.](\d{2}))?\s*$/.exec(
      text,
    );
  if (!match) return null;
  const [, y, m, d, hh, mm] = match;
  const year = Number(y);
  const month = Number(m);
  const day = Number(d);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) return null;
  const datePart = `${y}-${pad(month)}-${pad(day)}`;
  if (!withTime) return hh === undefined ? datePart : null;
  if (hh === undefined) return null;
  if (Number(hh) > 23 || Number(mm) > 59) return null;
  return `${datePart}T${pad(Number(hh))}:${mm}`;
}

function useNarrowScreen() {
  const query = "(max-width: 767px)";
  const [narrow, setNarrow] = useState(
    () => typeof window !== "undefined" && window.matchMedia?.(query).matches === true,
  );
  useEffect(() => {
    const media = window.matchMedia?.(query);
    if (!media) return;
    const update = () => setNarrow(media.matches);
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);
  return narrow;
}

type Props = Omit<ComponentProps<"input">, "value" | "onChange" | "type"> & {
  value: WallTime;
  onChange: (value: WallTime) => void;
  /** Date and time (default) or date only. */
  withTime?: boolean;
  /** Minute step of the time select. */
  minuteStep?: number;
};

/**
 * Type a local date or use the calendar. Commit valid drafts on blur or Enter.
 * Invalid drafts participate in form validation and keep the previous model value.
 * Phones use a native picker unless a text draft is still being edited.
 */
export function DateTimeField({
  value,
  onChange,
  withTime = true,
  minuteStep = 5,
  className,
  disabled,
  ...props
}: Props) {
  const labels = useLabels();
  const errorId = useId();
  const input = useRef<HTMLInputElement>(null);
  const narrow = useNarrowScreen();
  const density = useDensity();
  const [draft, setDraft] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [touched, setTouched] = useState(false);
  const [badInput, setBadInput] = useState(false);
  const text = draft ?? formatWallTime(value, labels.language);
  const parsed = text.trim() ? parseWallTime(text, withTime) : "";
  const native = narrow && draft === null;
  const invalid = native ? badInput : parsed === null;
  const error = withTime ? labels.invalidDateTime : labels.invalidDate;
  const showError = invalid && touched;

  // External resets replace drafts. Changing only the language preserves them.
  const [previousValue, setPreviousValue] = useState(value);
  if (previousValue !== value) {
    setPreviousValue(value);
    setDraft(null);
    setTouched(false);
    setBadInput(false);
  }
  useImperativeHandle(props.ref, () => input.current!);
  useLayoutEffect(() => {
    input.current?.setCustomValidity(invalid ? error : "");
  }, [invalid, error, native]);

  const commit = () => {
    setTouched(true);
    if (parsed === null) return;
    if (parsed !== value) onChange(parsed);
    setDraft(null);
  };
  const validation = {
    "aria-invalid": showError || props["aria-invalid"],
    "aria-describedby": [props["aria-describedby"], showError && errorId].filter(Boolean).join(" ") || undefined,
    onInvalid: (event: React.InvalidEvent<HTMLInputElement>) => {
      setTouched(true);
      props.onInvalid?.(event);
    },
  };
  const message = showError && (
    <p id={errorId} role="alert" className="mt-1 text-sm text-destructive">{error}</p>
  );

  if (native)
    return (
      <div className="min-w-0">
        <Input
          {...props}
          {...validation}
          ref={input}
          lang={props.lang ?? labels.language}
          type={withTime ? "datetime-local" : "date"}
          value={value}
          disabled={disabled}
          onChange={(event) => {
            setBadInput(event.target.validity.badInput);
            if (!event.target.validity.badInput) onChange(event.target.value);
          }}
          onBlur={() => setTouched(true)}
          className={cn("tabular-nums", className)}
        />
        {message}
      </div>
    );

  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <div className={cn("w-full md:max-w-60", className)}>
        <div className="relative">
          <Input
            {...props}
            {...validation}
            ref={input}
            disabled={disabled}
            lang={props.lang ?? labels.language}
            inputMode="text"
            autoComplete="off"
            placeholder={withTime ? `${labels.dateHint} ${labels.timeHint}` : labels.dateHint}
            value={text}
            className="pr-10 tabular-nums"
            onChange={(event) => {
              setDraft(event.target.value);
              setTouched(false);
            }}
            onBlur={commit}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                event.preventDefault();
                commit();
              }
            }}
          />
          <Popover.Trigger asChild>
            <button
              type="button"
              disabled={disabled}
              aria-label={labels.calendar}
              className="absolute top-1/2 right-0.5 inline-flex size-8 -translate-y-1/2 items-center justify-center rounded-full hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none disabled:opacity-50"
            >
              <Calendar aria-hidden className="size-4" />
            </button>
          </Popover.Trigger>
        </div>
        {message}
      </div>
      <Popover.Portal>
        <Popover.Content
          lang={labels.language}
          aria-label={labels.calendar}
          data-density={density}
          align="end"
          sideOffset={4}
          className="z-50 w-[280px] rounded-lg border bg-card p-3 text-sm shadow-card"
        >
          <CalendarPanel
            value={value}
            withTime={withTime}
            minuteStep={minuteStep}
            onChange={(next, close) => {
              setDraft(null);
              onChange(next);
              if (close) setOpen(false);
            }}
          />
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}

function CalendarPanel({
  value,
  withTime,
  minuteStep,
  onChange,
}: {
  value: WallTime;
  withTime: boolean;
  minuteStep: number;
  onChange: (value: WallTime, close: boolean) => void;
}) {
  const labels = useLabels();
  const english = labels.language === "en";
  const today = new Date();
  const todayKey = `${today.getFullYear()}-${pad(today.getMonth() + 1)}-${pad(today.getDate())}`;
  const selectedDate = value.slice(0, 10);
  const time = withTime ? value.slice(11, 16) || "09:00" : "";
  const [month, setMonth] = useState(() => {
    const [y, m] = (selectedDate || todayKey).split("-").map(Number);
    return { year: y, month: m - 1 };
  });
  const first = new Date(Date.UTC(month.year, month.month, 1));
  const monthName = new Intl.DateTimeFormat(labels.language, {
    month: "long", timeZone: "UTC",
  }).format(first);
  const offset = (first.getUTCDay() + 6) % 7;
  const days = new Date(Date.UTC(month.year, month.month + 1, 0)).getUTCDate();
  const cells = [
    ...Array.from({ length: offset }, () => null),
    ...Array.from({ length: days }, (_, index) => index + 1),
  ];
  const shift = (delta: number) =>
    setMonth(({ year, month: m }) => {
      const next = m + delta;
      return { year: year + Math.floor(next / 12), month: ((next % 12) + 12) % 12 };
    });
  const pick = (day: number) => {
    const date = `${month.year}-${pad(month.month + 1)}-${pad(day)}`;
    onChange(withTime ? `${date}T${time}` : date, !withTime);
  };
  const setTime = (hours: string, minutes: string) => {
    if (selectedDate) onChange(`${selectedDate}T${hours}:${minutes}`, false);
  };
  const [hours, minutes] = time.split(":");
  const minuteOptions = Array.from(
    { length: Math.ceil(60 / minuteStep) },
    (_, index) => pad(index * minuteStep),
  );
  if (minutes && !minuteOptions.includes(minutes)) minuteOptions.push(minutes);
  minuteOptions.sort();

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between">
        <Button type="button" variant="ghost" size="icon-xs" aria-label={labels.prevMonth} onClick={() => shift(-1)}>
          <ChevronLeft aria-hidden />
        </Button>
        <span className="font-semibold" aria-live="polite">
          {english ? `${monthName} ${month.year}` : `${month.year}. ${monthName}`}
        </span>
        <Button type="button" variant="ghost" size="icon-xs" aria-label={labels.nextMonth} onClick={() => shift(1)}>
          <ChevronRight aria-hidden />
        </Button>
      </div>
      <div className="grid grid-cols-7 gap-0.5 text-center">
        {labels.weekdays.split(" ").map((day) => (
          <span key={day} className="py-1 text-xs font-semibold text-muted-foreground">
            {day}
          </span>
        ))}
        {cells.map((day, index) => {
          if (day === null) return <span key={`empty-${index}`} />;
          const key = `${month.year}-${pad(month.month + 1)}-${pad(day)}`;
          const selected = key === selectedDate;
          return (
            <button
              key={key}
              type="button"
              aria-pressed={selected}
              aria-label={english ? `${monthName} ${day}, ${month.year}` : `${month.year}. ${monthName} ${day}.`}
              onClick={() => pick(day)}
              className={cn(
                "inline-flex h-8 items-center justify-center rounded-full tabular-nums hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
                key === todayKey && "ring-1 ring-foreground ring-inset",
                selected && "bg-foreground font-semibold text-background hover:bg-foreground",
              )}
            >
              {day}
            </button>
          );
        })}
      </div>
      {withTime && (
        <div className="flex items-center gap-2 border-t pt-3">
          <span className="text-sm font-semibold">{labels.time}</span>
          <select
            aria-label={labels.hour}
            className="bps-select h-9 rounded-sm border border-input bg-background pr-9 pl-3 text-sm tabular-nums disabled:opacity-50"
            disabled={!selectedDate}
            value={hours}
            onChange={(event) => setTime(event.target.value, minutes)}
          >
            {Array.from({ length: 24 }, (_, hour) => (
              <option key={hour} value={pad(hour)}>
                {pad(hour)}
              </option>
            ))}
          </select>
          <span aria-hidden>:</span>
          <select
            aria-label={labels.minute}
            className="bps-select h-9 rounded-sm border border-input bg-background pr-9 pl-3 text-sm tabular-nums disabled:opacity-50"
            disabled={!selectedDate}
            value={minutes}
            onChange={(event) => setTime(hours, event.target.value)}
          >
            {minuteOptions.map((minute) => (
              <option key={minute} value={minute}>
                {minute}
              </option>
            ))}
          </select>
        </div>
      )}
    </div>
  );
}
