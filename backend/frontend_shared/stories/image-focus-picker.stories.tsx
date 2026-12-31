import { fn } from "storybook/test";
import preview, { describe } from "../.storybook/preview";
import ImageFocusPickerExample from "../examples/components/image-focus-picker";
import { ImageFocusPicker } from "../src";

const image = `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="800"><rect width="1200" height="800" fill="#dbeafe"/><path d="M0 620L340 210L640 620L920 300L1200 620V800H0" fill="#365e47"/><circle cx="930" cy="150" r="80" fill="#f2bf56"/></svg>')}`;

const meta = preview.meta({
  title: "02 Komponensek/Szerkesztők és média/ImageFocusPicker",
  id: "űrlap-imagefocuspicker",
  component: ImageFocusPicker,
  parameters: describe("image-focus-picker"),
});

export const Example = meta.story({ name: "Borítókép fókusza", render: () => <ImageFocusPickerExample /> });
export const Disabled = meta.story({
  name: "Tiltott",
  args: { label: "Borítókép", src: image, alt: "Hegyek napsütésben", value: { x: 78, y: 20 }, onChange: fn(), disabled: true },
});
