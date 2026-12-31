import preview, { describe } from "../.storybook/preview";
import EmptyStateExample from "../examples/components/empty-state";
import { Button, EmptyState } from "../src";

const meta = preview.meta({
  title: "02 Komponensek/Visszajelzés/EmptyState",
  id: "empty-state",
  component: EmptyState,
  parameters: describe("empty-state"),
});

export const Example = meta.story({ name: "Még nincs adat", render: () => <EmptyStateExample /> });
/** A szűrő miatt üres: a kiút a szűrők törlése. */
export const NoResult = meta.story({
  name: "Nincs találat",
  args: {
    message: "Nincs a szűrőknek megfelelő modul.",
    action: (
      <Button variant="secondary" size="xs">
        Szűrők törlése
      </Button>
    ),
  },
});
/** Sikertelen betöltés: a kiút az újrapróbálás. */
export const Failure = meta.story({
  name: "Hiba",
  args: {
    message: "Nem sikerült betölteni a modulokat.",
    action: (
      <Button variant="outline" size="xs">
        Újrapróbálom
      </Button>
    ),
  },
});
/** Nincs teendő: művelet nélkül. */
export const NothingToDo = meta.story({ name: "Művelet nélkül", args: { message: "Ma nincs több feladatod." } });
