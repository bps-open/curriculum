import preview, { describe } from "../.storybook/preview";
import { Field, Input } from "../src";

const meta = preview.meta({
  title: "Űrlap/Field",
  component: Field,
  parameters: describe("field"),
  args: { label: "Modul neve", children: <Input defaultValue="Test Érzelmek" /> },
});

export const Basic = meta.story({ name: "Alap" });
export const Help = meta.story({
  name: "Segítséggel",
  args: { help: "Így jelenik meg a listában." },
});
export const Invalid = meta.story({
  name: "Hibás",
  args: { error: "Adj nevet a modulnak.", children: <Input /> },
});
export const Optional = meta.story({ name: "Nem kötelező", args: { optional: true } });
