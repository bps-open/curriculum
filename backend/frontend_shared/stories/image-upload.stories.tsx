import preview, { describe } from "../.storybook/preview";
import ImageUploadExample from "../examples/components/image-upload";
import { ImageUpload } from "../src";

const meta = preview.meta({
  title: "Űrlap/ImageUpload",
  component: ImageUpload,
  parameters: describe("image-upload"),
});

// The gallery's own example: the state and the handlers live there.
export const Example = meta.story({ name: "Példa", render: () => <ImageUploadExample /> });
