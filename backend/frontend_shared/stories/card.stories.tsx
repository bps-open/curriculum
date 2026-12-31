import preview, { describe } from "../.storybook/preview";
import CardExample from "../examples/components/card";
import { Card } from "../src";

const meta = preview.meta({
  title: "Tartalom/Card",
  component: Card,
  parameters: describe("card"),
  args: { children: "Elérted a célodat." },
});

export const Default = meta.story({ name: "Alap" });
export const Success = meta.story({ name: "Siker", args: { tone: "success" } });
export const Todo = meta.story({
  name: "Teendő",
  args: { tone: "todo", children: "Írd meg a hét végi összegzést." },
});

// The gallery's own example: the state and the handlers live there.
export const Example = meta.story({ name: "Példa", render: () => <CardExample /> });
