import preview, { describe } from "../.storybook/preview";
import ProgressExample from "../examples/components/progress";
import { Progress } from "../src";

const meta = preview.meta({
  title: "Visszajelzés/Progress",
  component: Progress,
  parameters: describe("progress"),
  args: { value: 3, max: 5, "aria-label": "Elért célok" },
});

export const Partial = meta.story({ name: "Félúton" });
export const Empty = meta.story({ name: "Még nincs haladás", args: { value: 0 } });
export const Complete = meta.story({ name: "Kész", args: { value: 5 } });

// The gallery's own example: the state and the handlers live there.
export const Example = meta.story({ name: "Példa", render: () => <ProgressExample /> });
