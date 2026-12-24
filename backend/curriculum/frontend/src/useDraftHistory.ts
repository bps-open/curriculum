import { useState, type SetStateAction } from "react";

/** Undo changes the local draft, even after Save; a new server base resets history. */
export function useDraftHistory<T>(initial: T) {
  const [history, setHistory] = useState(() => ({
    value: structuredClone(initial),
    past: [] as T[],
    future: [] as T[],
  }));
  function change(action: SetStateAction<T>) {
    setHistory((old) => {
      const value =
        typeof action === "function"
          ? (action as (previous: T) => T)(old.value)
          : action;
      if (JSON.stringify(value) === JSON.stringify(old.value)) return old;
      return { value, past: [...old.past.slice(-49), old.value], future: [] };
    });
  }
  function undo() {
    setHistory((old) =>
      old.past.length
        ? {
            value: old.past.at(-1)!,
            past: old.past.slice(0, -1),
            future: [old.value, ...old.future],
          }
        : old,
    );
  }
  function redo() {
    setHistory((old) =>
      old.future.length
        ? {
            value: old.future[0],
            past: [...old.past, old.value],
            future: old.future.slice(1),
          }
        : old,
    );
  }
  /** Moves the draft and every undo step onto a newer saved version. */
  function rebase(current: (value: T) => T, step: (value: T) => T) {
    setHistory((old) => ({
      value: current(old.value),
      past: old.past.map(step),
      future: old.future.map(step),
    }));
  }
  function reset(value: T) {
    setHistory({ value: structuredClone(value), past: [], future: [] });
  }
  return {
    value: history.value,
    change,
    undo,
    redo,
    rebase,
    reset,
    canUndo: !!history.past.length,
    canRedo: !!history.future.length,
  };
}
