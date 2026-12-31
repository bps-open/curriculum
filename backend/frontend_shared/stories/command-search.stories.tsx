import preview, { describe } from "../.storybook/preview";
import CommandSearchExample from "../examples/components/command-search";
import { CommandSearch } from "../src";

const meta = preview.meta({
  title: "02 Komponensek/Navigáció és keresés/CommandSearch",
  id: "műveletek-commandsearch",
  component: CommandSearch,
  parameters: describe("command-search"),
});

export const Example = meta.story({ name: "Oldal keresése", render: () => <CommandSearchExample /> });
/** Megnyitva: a kereső azonnal gépelhető. */
export const Open = meta.story({
  name: "Nyitva",
  tags: ["!autodocs"],
  render: () => <CommandSearchExample />,
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button"));
  },
});
/** Csak ikon, szűk fejlécbe. */
export const Compact = meta.story({
  name: "Csak ikon",
  render: () => <CommandSearch compact>{() => <p>Itt jelennek meg a találatok.</p>}</CommandSearch>,
});
