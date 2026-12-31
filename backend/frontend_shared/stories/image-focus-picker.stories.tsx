import preview, { describe } from "../.storybook/preview";
import ImageFocusPickerExample from "../examples/components/image-focus-picker";
import { ImageFocusPicker } from "../src";

const meta = preview.meta({
  title: "Űrlap/ImageFocusPicker",
  component: ImageFocusPicker,
  parameters: describe("image-focus-picker"),
});

// The gallery's own example: the state and the handlers live there.
export const Example = meta.story({ name: "Példa", render: () => <ImageFocusPickerExample /> });
