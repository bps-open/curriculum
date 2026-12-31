import preview, { describe } from "../.storybook/preview";
import MarkdownEditorExample from "../examples/components/markdown-editor";
import { MarkdownEditor } from "../src";

const meta = preview.meta({
  title: "Űrlap/MarkdownEditor",
  component: MarkdownEditor,
  parameters: describe("markdown-editor"),
});

// The gallery's own example: the state and the handlers live there.
export const Example = meta.story({ name: "Példa", render: () => <MarkdownEditorExample /> });
