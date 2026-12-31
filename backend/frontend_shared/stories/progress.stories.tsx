import preview, { describe } from "../.storybook/preview";
import ProgressExample from "../examples/components/progress";
import { Progress } from "../src";

const meta = preview.meta({
  title: "02 Komponensek/Visszajelzés/Progress",
  id: "visszajelzés-progress",
  component: Progress,
  parameters: describe("progress"),
  args: { value: 3, max: 5, "aria-label": "Elért célok" },
});

export const Example = meta.story({ name: "Haladás szöveggel", render: () => <ProgressExample /> });
export const Partial = meta.story({ name: "Félúton" });
export const Empty = meta.story({ name: "Még nincs haladás", args: { value: 0 } });
export const Complete = meta.story({ name: "Kész", args: { value: 5 } });
