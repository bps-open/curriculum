import preview, { describe } from "../.storybook/preview";
import DataTableExample from "../examples/components/data-table";
import { DataTable } from "../src";

const meta = preview.meta({
  title: "Tartalom/DataTable",
  component: DataTable,
  parameters: describe("data-table"),
});

// The gallery's own example: the state and the handlers live there.
export const Example = meta.story({ name: "Példa", render: () => <DataTableExample /> });
