import preview, { describe } from "../.storybook/preview";
import DateTimeFieldExample from "../examples/components/date-time-field";
import { DateTimeField } from "../src";

const meta = preview.meta({
  title: "Űrlap/DateTimeField",
  component: DateTimeField,
  parameters: describe("date-time-field"),
});

// The gallery's own example: the state and the handlers live there.
export const Example = meta.story({ name: "Példa", render: () => <DateTimeFieldExample /> });
