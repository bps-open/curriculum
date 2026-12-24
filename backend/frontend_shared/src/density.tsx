import { createContext, useContext, useSyncExternalStore } from "react";

export type Density = "comfortable" | "compact" | "admin";

/**
 * The density of the content the component sits in. AppFrame provides it for
 * its content column; sheets, dialogs and menus render in a portal under
 * <body>, so they read it here and carry the same data-density themselves.
 * The navigation and the breadcrumb bar are outside it on purpose: the
 * frame looks the same on every page.
 */
export const DensityContext = createContext<Density | undefined>(undefined);

export function useDensity(): Density | undefined {
  return useContext(DensityContext);
}

/** Work mode starts where a desk starts: tablets and wider (Tailwind `md`). */
export const DESK_QUERY = "(min-width: 768px)";

/**
 * Whether a CSS media query matches, following changes. Without matchMedia
 * (jsdom tests, server rendering) it answers `fallback`.
 */
export function useMediaQuery(query: string, fallback = true): boolean {
  return useSyncExternalStore(
    (notify) => {
      if (typeof window === "undefined" || typeof window.matchMedia !== "function")
        return () => undefined;
      const media = window.matchMedia(query);
      media.addEventListener("change", notify);
      return () => media.removeEventListener("change", notify);
    },
    () =>
      typeof window === "undefined" || typeof window.matchMedia !== "function"
        ? fallback
        : window.matchMedia(query).matches,
    () => fallback,
  );
}

/**
 * The density the screen actually gets. Work mode (admin) is a desk layout:
 * square shapes, a grey canvas, frameless sections, small type. On a phone it
 * reads as an industrial form, so below 768px a staff page is airy like every
 * other phone page.
 */
export function useScreenDensity(
  requested: Density | undefined,
): Density | undefined {
  const desk = useMediaQuery(DESK_QUERY);
  return requested === "admin" && !desk ? undefined : requested;
}
