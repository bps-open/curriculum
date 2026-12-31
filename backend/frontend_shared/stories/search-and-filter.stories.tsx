import preview, { describe } from "../.storybook/preview";
import SearchAndFilterExample from "../examples/components/search-and-filter";

const meta = preview.meta({
  title: "03 Minták/Keresés és szűrés/Szűrhető lista",
  id: "search-and-filter",
  parameters: describe("search-and-filter"),
});

export const Example = meta.story({ name: "Modulok keresése és szűrése", render: () => <SearchAndFilterExample /> });
