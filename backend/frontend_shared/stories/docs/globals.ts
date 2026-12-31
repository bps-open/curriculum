import { useSyncExternalStore } from "react";
import { addons } from "storybook/preview-api";
import type { Density, UILanguage } from "../../src";

type Globals = { density: Density; language: UILanguage };

let globals: Globals = { density: "comfortable", language: "hu" };
const listeners = new Set<() => void>();
const update = (event: { globals: Partial<Globals> }) => {
  globals = { ...globals, ...event.globals };
  listeners.forEach((listener) => listener());
};
const channel = addons.getChannel();
// Sent once with the address's values, then on every change in the toolbar.
channel.on("setGlobals", update);
channel.on("globalsUpdated", update);

/** The toolbar's language and density, for pages that show examples outside a story. */
export const useToolbar = () =>
  useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => globals,
  );
