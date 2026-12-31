import preview, { describe } from "../.storybook/preview";
import ReadOnlyFieldExample from "../examples/components/read-only-field";
import { ReadOnlyField } from "../src";

const meta = preview.meta({
  title: "02 Komponensek/Adatbevitel/ReadOnlyField",
  id: "űrlap-readonlyfield",
  component: ReadOnlyField,
  parameters: describe("read-only-field"),
  args: { label: "Azonosító", value: "test-modul-1" },
  argTypes: {
    label: { control: "text" },
    value: { control: "text" },
    help: { control: "text" },
  },
});

export const Example = meta.story({ name: "Másolható azonosító", render: () => <ReadOnlyFieldExample /> });
export const Default = meta.story({ name: "Alap" });
export const WithHelp = meta.story({
  name: "Segítséggel",
  args: { help: "A rendszer adja, nem módosítható." },
});
/** Több sorba törik, teljes egészében olvasható marad. */
export const LongValue = meta.story({
  name: "Hosszú érték keskeny helyen",
  args: {
    label: "Hivatkozás",
    value: "https://example.com/modulok/test-erzelmek?valtozat=2026-12&nezet=reszletes",
  },
  decorators: [(Story) => <div className="max-w-64"><Story /></div>],
});
