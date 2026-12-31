import preview, { describe } from "../.storybook/preview";
import NavigationTreeExample from "../examples/components/navigation-tree";
import { NavigationTree } from "../src";

const meta = preview.meta({
  title: "02 Komponensek/Navigáció és keresés/NavigationTree",
  id: "navigáció-és-oldal-navigationtree",
  component: NavigationTree,
  parameters: describe("navigation-tree"),
  args: {
    nodes: [{ id: "a", label: "Test Érzelmek", href: "#a" }],
    current: "a",
    scrollToCurrent: false,
    onSelect: (_node, event) => event.preventDefault(),
  },
  decorators: [(Story) => <nav aria-label="Tartalomfa" className="max-w-72"><Story /></nav>],
});

export const Example = meta.story({ name: "Tartalomfa két szinttel", render: () => <NavigationTreeExample /> });
/** A hosszú név több sorba törik. A névtelen elem is kap feliratot, hogy meg lehessen nyitni. */
export const LongLabels = meta.story({
  name: "Hosszú és hiányzó nevek",
  args: {
    current: "b",
    nodes: [
      {
        id: "a",
        label: "Test Önismeret, kapcsolatok és közösségi felelősségvállalás",
        href: "#a",
        children: [
          { id: "b", label: "Test Konfliktusok felismerése és megbeszélése", href: "#b" },
          { id: "c", label: "", href: "#c" },
        ],
      },
    ],
  },
});
