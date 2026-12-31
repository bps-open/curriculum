import { useState } from "react";
import preview, { describe } from "../.storybook/preview";
import DateTimeFieldExample from "../examples/components/date-time-field";
import { DateTimeField, Field } from "../src";

function Demo({ label, initial, ...props }: { label: string; initial: string; withTime?: boolean; disabled?: boolean }) {
  const [value, setValue] = useState(initial);
  return (
    <Field label={label}>
      <DateTimeField {...props} value={value} onChange={setValue} />
    </Field>
  );
}

const meta = preview.meta({
  title: "02 Komponensek/Adatbevitel/DateTimeField",
  id: "űrlap-datetimefield",
  component: DateTimeField,
  parameters: describe("date-time-field"),
});

export const Example = meta.story({ name: "Kezdés és határidő", render: () => <DateTimeFieldExample /> });
export const DateOnly = meta.story({
  name: "Csak dátum",
  render: () => <Demo label="Határidő" initial="2027-01-14" withTime={false} />,
});
/** Írj be értelmetlen dátumot, például „holnap”: a mező megtartja, és kéri a javítást. */
export const InvalidInput = meta.story({
  name: "Hibás dátum",
  render: () => <Demo label="Határidő" initial="" withTime={false} />,
  play: async ({ canvas, userEvent }) => {
    await userEvent.type(canvas.getByRole("textbox"), "holnap");
    await userEvent.tab();
  },
});
export const Disabled = meta.story({
  name: "Tiltott",
  render: () => <Demo label="Kezdés" initial="2027-01-14T18:00" disabled />,
});
