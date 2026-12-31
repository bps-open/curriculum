import { fn } from "storybook/test";
import preview, { describe } from "../.storybook/preview";
import ImageUploadExample from "../examples/components/image-upload";
import { ImageUpload } from "../src";

const image = `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="800"><rect width="1200" height="800" fill="#dbeafe"/><path d="M0 620L340 210L640 620L920 300L1200 620V800H0" fill="#365e47"/><circle cx="930" cy="150" r="80" fill="#f2bf56"/></svg>')}`;

const meta = preview.meta({
  title: "02 Komponensek/Szerkesztők és média/ImageUpload",
  id: "űrlap-imageupload",
  component: ImageUpload,
  parameters: describe("image-upload"),
  args: {
    src: null,
    focus: { x: 50, y: 50 },
    onFocusChange: fn(),
    alt: "Hegyek napsütésben",
    onAltChange: fn(),
    onSelectFile: fn(),
    onRemove: fn(),
    help: "JPG vagy PNG, legfeljebb 5 MB.",
  },
});

export const Example = meta.story({ name: "Borítókép feltöltése", render: () => <ImageUploadExample /> });
/** Feltöltött kép: a fókuszpont és az alternatív szöveg is beállítható. */
export const Filled = meta.story({ name: "Feltöltött kép", args: { src: image, fileName: "hegyek.jpg" } });
/** A sáv a haladást mutatja, addig a vezérlők tiltottak. */
export const Uploading = meta.story({
  name: "Feltöltés közben",
  args: { src: image, fileName: "hegyek.jpg", uploading: true, progress: 60 },
});
export const Invalid = meta.story({
  name: "Sikertelen feltöltés",
  args: { error: "A kép nagyobb 5 MB-nál. Válassz kisebbet." },
});
export const Disabled = meta.story({
  name: "Tiltott",
  args: { src: image, fileName: "hegyek.jpg", disabled: true },
});
