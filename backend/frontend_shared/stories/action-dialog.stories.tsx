import preview, { describe } from "../.storybook/preview";
import ActionDialogExample from "../examples/components/action-dialog";
import { ActionDialog } from "../src";

const meta = preview.meta({
  title: "Visszajelzés/ActionDialog",
  component: ActionDialog,
  parameters: describe("action-dialog"),
});

// The gallery's own example: the state and the handlers live there.
export const Example = meta.story({ name: "Példa", render: () => <ActionDialogExample /> });
