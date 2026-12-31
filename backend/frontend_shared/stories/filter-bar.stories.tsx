import { fn } from "storybook/test";
import preview, { describe } from "../.storybook/preview";
import FilterBarExample from "../examples/components/filter-bar";
import { FilterBar, FilterSheet, SearchInput } from "../src";

const meta = preview.meta({
  title: "03 Minták/Keresés és szűrés/FilterBar",
  id: "tartalom-filterbar",
  component: FilterBar,
  subcomponents: { SearchInput, FilterSheet },
  parameters: describe("filter-bar"),
  args: { search: <SearchInput label="Keresés" placeholder="Név" value="" onSearch={fn()} /> },
  argTypes: { search: { control: false } },
});

export const Example = meta.story({ name: "Kereső, szűrők és aktív címkék", render: () => <FilterBarExample /> });
/** Még nincs aktív szűrő, ezért nincs címkesor. */
export const NoFilters = meta.story({
  name: "Szűrő nélkül",
  args: { onOpenFilters: fn() },
});
/** A címkék egyenként és együtt is levehetők. */
export const ManyFilters = meta.story({
  name: "Több aktív szűrő",
  args: {
    onOpenFilters: fn(),
    onClearAll: fn(),
    filterCount: 4,
    chips: ["9. évfolyam", "Test Kék iskola", "Tervezet", "Test Dóra felelős"].map((label) => ({
      key: label,
      label,
      onRemove: fn(),
    })),
  },
});
