import preview, { describe } from "../.storybook/preview";
import RichTextEditorExample from "../examples/components/rich-text-editor";
import { RichTextEditor } from "../src";

const meta = preview.meta({
  title: "Űrlap/RichTextEditor",
  component: RichTextEditor,
  parameters: describe("rich-text-editor"),
});

// The gallery's own example: the state and the handlers live there.
export const Example = meta.story({ name: "Példa", render: () => <RichTextEditorExample /> });
