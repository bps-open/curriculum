import preview, { describe } from "../.storybook/preview";
import ListExample from "../examples/components/list";
import { List, ListRow } from "../src";

const meta = preview.meta({
  title: "02 Komponensek/Adatmegjelenítés/List",
  id: "tartalom-list",
  component: List,
  subcomponents: { ListRow },
  parameters: describe("list"),
});

export const Example = meta.story({ name: "Feladatok határidővel", render: () => <ListExample /> });
/** Csak cím és rövid állapot. */
export const Simple = meta.story({
  name: "Egyszerű sorok",
  render: () => (
    <List>
      <ListRow title="Test Kutatási terv" aside="Nyitott" />
      <ListRow title="Test Bemutató" aside="Kész" />
    </List>
  ),
});
/** A cím több sorba törik, az állapot a jobb szélen marad. */
export const LongTitle = meta.story({
  name: "Hosszú cím keskeny helyen",
  render: () => (
    <List className="max-w-72">
      <ListRow
        title="Test Interjú egy olyan emberrel, aki a kerületben dolgozik önkéntesként"
        meta="Határidő: péntek"
        aside="Nyitott"
      />
      <ListRow title="Test Bemutató" meta="Határidő: hétfő" aside="Kész" />
    </List>
  ),
});
