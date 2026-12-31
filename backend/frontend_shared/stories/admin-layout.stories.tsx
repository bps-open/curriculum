import preview, { describe } from "../.storybook/preview";
import AdminLayoutExample from "../examples/components/admin-layout";
import { AdminSection } from "../src";

const meta = preview.meta({
  title: "Tartalom/Admin szakaszok",
  component: AdminSection,
  parameters: describe("admin-layout"),
});

// The gallery's own example: the state and the handlers live there.
export const Example = meta.story({ name: "Példa", render: () => <AdminLayoutExample /> });
