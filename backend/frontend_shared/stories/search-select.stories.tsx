import preview, { describe } from "../.storybook/preview";
import SearchSelectExample from "../examples/components/search-select";
import { SearchSelect } from "../src";

const meta = preview.meta({
  title: "Űrlap/SearchSelect",
  component: SearchSelect,
  parameters: describe("search-select"),
});

// The gallery's own example: the state and the handlers live there.
export const Example = meta.story({ name: "Példa", render: () => <SearchSelectExample /> });
