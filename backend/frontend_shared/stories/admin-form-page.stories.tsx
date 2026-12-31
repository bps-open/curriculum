import preview, { describe } from "../.storybook/preview";
import AdminFormPageExample from "../examples/components/admin-form-page";
import { AdminFormPage } from "../src";

const meta = preview.meta({
  title: "Navigáció és oldal/AdminFormPage",
  component: AdminFormPage,
  parameters: {
    ...describe("admin-form-page"),
    layout: "fullscreen",
  },
});

// The gallery's own example: the state and the handlers live there.
export const Example = meta.story({ name: "Példa", render: () => <AdminFormPageExample /> });
