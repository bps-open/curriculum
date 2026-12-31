import preview, { describe } from "../.storybook/preview";
import HistoryListExample from "../examples/components/history-list";
import { EmptyState, HistoryList } from "../src";

const meta = preview.meta({
  title: "02 Komponensek/Adatmegjelenítés/HistoryList",
  id: "history-list",
  component: HistoryList,
  parameters: describe("history-list"),
});

export const Example = meta.story({ name: "Modul előzményei", render: () => <HistoryListExample /> });
export const Simple = meta.story({
  name: "Indoklás nélkül",
  args: {
    entries: [
      { id: 2, title: "Közzétéve · Belső", meta: "Test Dóra · 2026. december 10., 14:12" },
      { id: 1, title: "Modul létrehozva", meta: "Test Anna · 2026. október 2., 9:05" },
    ],
  },
});
/** Üres előzmény helyett írd ki, hogy még nem történt semmi. */
export const Empty = meta.story({
  name: "Üres",
  render: () => <EmptyState message="Még nem módosította senki." />,
});
