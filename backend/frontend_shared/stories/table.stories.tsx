import preview, { describe } from "../.storybook/preview";
import TableExample from "../examples/components/table";
import { Table } from "../src";

const meta = preview.meta({
  title: "Tartalom/Table",
  component: Table,
  parameters: describe("table"),
});

// The gallery's own example: the state and the handlers live there.
export const Example = meta.story({ name: "Példa", render: () => <TableExample /> });
