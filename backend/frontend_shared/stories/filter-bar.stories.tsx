import preview, { describe } from "../.storybook/preview";
import FilterBarExample from "../examples/components/filter-bar";
import { FilterBar } from "../src";

const meta = preview.meta({
  title: "Tartalom/FilterBar",
  component: FilterBar,
  parameters: describe("filter-bar"),
});

// The gallery's own example: the state and the handlers live there.
export const Example = meta.story({ name: "Példa", render: () => <FilterBarExample /> });
