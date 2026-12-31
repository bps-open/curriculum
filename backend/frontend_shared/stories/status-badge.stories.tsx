import preview, { describe } from "../.storybook/preview";
import StatusBadgeExample from "../examples/components/status-badge";
import { StatusBadge } from "../src";

const meta = preview.meta({
  title: "Visszajelzés/StatusBadge",
  component: StatusBadge,
  parameters: describe("status-badge"),
  args: { tone: "success", children: "Elfogadva" },
});

export const Accepted = meta.story({ name: "Elfogadva" });
export const Expired = meta.story({
  name: "Lejárt",
  args: { tone: "warning", children: "Lejárt" },
});
export const Rejected = meta.story({
  name: "Elutasítva",
  args: { tone: "destructive", children: "Elutasítva" },
});

// The gallery's own example: the state and the handlers live there.
export const Example = meta.story({ name: "Példa", render: () => <StatusBadgeExample /> });
