import {
  useEffect,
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

const MONTHS = [
  "január", "február", "március", "április", "május", "június",
  "július", "augusztus", "szeptember", "október", "november", "december",
];
const WEEKDAYS = ["H", "K", "Sze", "Cs", "P", "Szo", "V"];
const pad = (value: number) => String(value).padStart(2, "0");

/** "2026-11-19T18:00" → "2026. 11. 19. 18:00" */
export function formatWallTime(value: WallTime): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2}))?$/.exec(value);
  if (!match) return "";
  const [, y, m, d, hh, mm] = match;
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
  if (!withTime) return datePart;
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
 * Date and time in one field, in Hungarian order and 24-hour time
 * ("2026. 11. 19. 18:00"). Type it, or open the calendar (Monday first) with
 * the time below it. Times are Budapest wall times and the label does not say
 * so. Phones get the native picker. Two fields make a range.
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
  const narrow = useNarrowScreen();
  const density = useDensity();
  const [text, setText] = useState(() => formatWallTime(value));
  const [open, setOpen] = useState(false);
  useEffect(() => setText(formatWallTime(value)), [value]);

  if (narrow)
    return (
      <Input
        type={withTime ? "datetime-local" : "date"}
        value={value}
        disabled={disabled}
        onChange={(event) => onChange(event.target.value)}
        className={cn("tabular-nums", className)}
        {...props}
      />
    );

  const commit = () => {
    if (text.trim() === "") {
      if (value !== "") onChange("");
      return;
    }
    const parsed = parseWallTime(text, withTime);
    if (parsed === null) setText(formatWallTime(value));
    else if (parsed !== value) onChange(parsed);
    else setText(formatWallTime(value));
  };

  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <div className={cn("relative w-full md:max-w-60", className)}>
        <Input
          {...props}
          disabled={disabled}
          inputMode="numeric"
          autoComplete="off"
          placeholder={withTime ? "ÉÉÉÉ. HH. NN. ÓÓ:PP" : "ÉÉÉÉ. HH. NN."}
          value={text}
          className="pr-10 tabular-nums"
          onChange={(event) => setText(event.target.value)}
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
            aria-label="Naptár megnyitása"
            className="absolute top-1/2 right-0.5 inline-flex size-8 -translate-y-1/2 items-center justify-center rounded-full hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none disabled:opacity-50"
          >
            <Calendar aria-hidden className="size-4" />
          </button>
        </Popover.Trigger>
      </div>
      <Popover.Portal>
        <Popover.Content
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
  const today = new Date();
  const todayKey = `${today.getFullYear()}-${pad(today.getMonth() + 1)}-${pad(today.getDate())}`;
  const selectedDate = value.slice(0, 10);
  const time = withTime ? value.slice(11, 16) || "09:00" : "";
  const [month, setMonth] = useState(() => {
    const [y, m] = (selectedDate || todayKey).split("-").map(Number);
    return { year: y, month: m - 1 };
  });
  const first = new Date(Date.UTC(month.year, month.month, 1));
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
        <Button type="button" variant="ghost" size="icon-xs" aria-label="Előző hónap" onClick={() => shift(-1)}>
          <ChevronLeft aria-hidden />
        </Button>
        <span className="font-semibold" aria-live="polite">
          {month.year}. {MONTHS[month.month]}
        </span>
        <Button type="button" variant="ghost" size="icon-xs" aria-label="Következő hónap" onClick={() => shift(1)}>
          <ChevronRight aria-hidden />
        </Button>
      </div>
      <div className="grid grid-cols-7 gap-0.5 text-center" role="grid">
        {WEEKDAYS.map((day) => (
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
              aria-label={`${month.year}. ${MONTHS[month.month]} ${day}.`}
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
          <span className="text-sm font-semibold">Idő</span>
          <select
            aria-label="Óra"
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
            aria-label="Perc"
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
