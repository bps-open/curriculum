import preview, { describe } from "../.storybook/preview";
import SeparatorExample from "../examples/components/separator";
import { Separator } from "../src";

const meta = preview.meta({
  title: "02 Komponensek/Elrendezés/Separator",
  id: "tartalom-separator",
  component: Separator,
  parameters: describe("separator"),
});

export const Example = meta.story({ name: "Két rész között", render: () => <SeparatorExample /> });
/** A szülő magasságát veszi fel. */
export const Vertical = meta.story({
  name: "Függőleges",
  render: () => (
    <div className="flex h-5 items-center gap-3 text-sm">
      <span>9. évfolyam</span>
      <Separator orientation="vertical" />
      <span>6 foglalkozás</span>
    </div>
  ),
});
