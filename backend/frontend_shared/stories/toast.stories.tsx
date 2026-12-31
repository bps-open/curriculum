import preview, { describe } from "../.storybook/preview";
import ToastExample from "../examples/components/toast";
import { ToastProvider } from "../src";

const meta = preview.meta({
  title: "Visszajelzés/Toast",
  component: ToastProvider,
  parameters: describe("toast"),
});

// The gallery's own example: the state and the handlers live there.
export const Example = meta.story({ name: "Példa", render: () => <ToastExample /> });
