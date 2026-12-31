import preview, { describe } from "../.storybook/preview";
import FileListFieldExample from "../examples/components/file-list-field";
import { FileListField } from "../src";

const meta = preview.meta({
  title: "Űrlap/FileListField",
  component: FileListField,
  parameters: describe("file-list-field"),
});

// The gallery's own example: the state and the handlers live there.
export const Example = meta.story({ name: "Példa", render: () => <FileListFieldExample /> });
