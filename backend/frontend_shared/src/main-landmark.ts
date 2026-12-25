import { createContext } from "react";

/** The workspace frame owns its scrollable main, including across route boundaries. */
export const InsideMain = createContext(false);

/** The application owns its brand, even when a route renders a shared Page. */
export const TabTitleSuffix = createContext("");
