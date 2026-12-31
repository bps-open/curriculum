import preview, { describe } from "../.storybook/preview";
import StatusBadgeExample from "../examples/components/status-badge";
import { StatusBadge } from "../src";

const meta = preview.meta({
  title: "02 Komponensek/Adatmegjelenítés/StatusBadge",
  id: "visszajelzés-statusbadge",
  component: StatusBadge,
  parameters: describe("status-badge"),
  args: { tone: "success", children: "Elfogadva" },
});

export const Example = meta.story({ name: "Egy folyamat állapotai", render: () => <StatusBadgeExample /> });
export const Accepted = meta.story({ name: "Elfogadva" });
export const Expired = meta.story({
  name: "Lejárt",
  args: { tone: "warning", children: "Lejárt" },
});
export const Rejected = meta.story({
  name: "Elutasítva",
  args: { tone: "destructive", children: "Elutasítva" },
});
