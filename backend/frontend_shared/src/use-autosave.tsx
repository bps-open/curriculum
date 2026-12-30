import { useCallback, useEffect, useMemo, useReducer, useRef } from "react";

const MAX_RETRY_DELAY = 60_000;

export type AutosaveStatus = "saved" | "saving" | "paused" | "failed";

/**
 * Times the saving of a draft; the application does the saving. It saves
 * `delay` after the last change, one save at a time, and retries a failed one
 * with a growing delay. ⌘S / Ctrl+S saves at once and never publishes.
 */
export function useAutosave<T>({
  value,
  save,
  isConflict,
  paused = false,
  savedAt,
  delay = 1500,
}: {
  /** The draft, JSON-serialisable. Its first value counts as saved. */
  value: T;
  /** Rejects when the draft was not saved. */
  save: (value: T) => Promise<unknown>;
  /** This error is a conflict: saving stops until markSaved. */
  isConflict?: (error: unknown) => boolean;
  /** The application's own reason not to save now. */
  paused?: boolean;
  /** The last save the server knows of, from anyone; an ISO text or a Date. */
  savedAt?: string | Date | null;
  delay?: number;
}) {
  const json = useMemo(() => JSON.stringify(value), [value]);
  const latest = useRef({ value, json, save, isConflict, paused });
  latest.current = { value, json, save, isConflict, paused };
  const progress = useRef({
    /** What the server holds; null when a failed save left that unknown. */
    saved: json as string | null,
    running: null as Promise<boolean> | null,
    conflict: false,
    failures: 0,
    retryAt: 0,
    savedAt: 0,
  });
  const [version, changed] = useReducer((count: number) => count + 1, 0);

  const isDirty = useCallback(
    () => progress.current.running !== null || latest.current.json !== progress.current.saved,
    [],
  );

  const attempt = useCallback((): Promise<boolean> => {
    const now = progress.current;
    if (now.running) return now.running;
    const { value, json, save, paused } = latest.current;
    if (paused || now.conflict) return Promise.resolve(false);
    now.running = Promise.resolve(value)
      .then(save)
      .then(
        () => {
          now.saved = json;
          now.failures = 0;
          now.savedAt = Date.now();
          return true;
        },
        (error: unknown) => {
          if (latest.current.isConflict?.(error)) {
            now.conflict = true;
          } else {
            now.saved = null;
            now.failures += 1;
            now.retryAt = Date.now() + Math.min(delay * 2 ** now.failures, MAX_RETRY_DELAY);
          }
          return false;
        },
      )
      .then((ok) => {
        now.running = null;
        changed();
        return ok;
      });
    return now.running;
  }, [delay]);

  /** Saves everything now. True once nothing is unsaved, false if it could not be saved. */
  const flush = useCallback(async (): Promise<boolean> => {
    // A save already running holds older text, so its failure does not count.
    await progress.current.running;
    while (isDirty()) if (!(await attempt())) return false;
    return true;
  }, [attempt, isDirty]);

  /**
   * The server now holds this value: after discarding a draft or loading the
   * other version in a conflict. Saving continues from here, so a draft that
   * differs from it is saved over it.
   */
  const markSaved = useCallback((value: T) => {
    Object.assign(progress.current, {
      saved: JSON.stringify(value),
      conflict: false,
      failures: 0,
    });
    changed();
  }, []);

  const { conflict, failures, retryAt } = progress.current;
  const dirty = isDirty();

  useEffect(() => {
    if (paused || conflict || !isDirty()) return;
    // Typing does not push a retry further away.
    const wait = failures ? Math.max(0, retryAt - Date.now()) : delay;
    const timer = window.setTimeout(() => void attempt(), wait);
    return () => window.clearTimeout(timer);
  }, [json, version, paused, conflict, failures, retryAt, delay, attempt, isDirty]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (!(event.metaKey || event.ctrlKey) || event.altKey || event.shiftKey) return;
      if (event.key.toLowerCase() !== "s") return;
      event.preventDefault();
      if (!event.repeat) void flush();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [flush]);

  const status: AutosaveStatus =
    paused || conflict ? "paused" : !dirty ? "saved" : failures ? "failed" : "saving";
  const known = Math.max(progress.current.savedAt, savedAt ? new Date(savedAt).getTime() : 0);
  /** `dirty` drives the application's warning before leaving the page. */
  return { status, dirty, savedAt: known ? new Date(known) : null, flush, markSaved };
}
