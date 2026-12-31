import preview, { describe } from "../.storybook/preview";
import ListEditorExample from "../examples/components/list-editor";
import { ListEditor } from "../src";

const meta = preview.meta({
  title: "Tartalom/ListEditor",
  component: ListEditor,
  parameters: describe("list-editor"),
});

// The gallery's own example: the state and the handlers live there.
export const Example = meta.story({ name: "Példa", render: () => <ListEditorExample /> });
