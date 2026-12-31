import preview, { describe } from "../.storybook/preview";
import FileUploadExample from "../examples/components/file-upload";

const meta = preview.meta({
  title: "03 Minták/Fájlfeltöltés",
  id: "file-upload",
  parameters: describe("file-upload"),
});

export const Example = meta.story({ name: "Haladás, megszakadás és újrapróbálás", render: () => <FileUploadExample /> });
