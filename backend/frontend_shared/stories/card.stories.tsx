import preview, { describe } from "../.storybook/preview";
import CardExample from "../examples/components/card";
import { Card } from "../src";

const meta = preview.meta({
  title: "02 Komponensek/Adatmegjelenítés/Card",
  id: "tartalom-card",
  component: Card,
  parameters: describe("card"),
  args: { children: "Elérted a célodat." },
  argTypes: { tone: { control: "select", options: ["default", "todo", "success", "info"] } },
});

export const Example = meta.story({ name: "Modul, teendő és visszajelzés", render: () => <CardExample /> });
export const Default = meta.story({ name: "Alap" });
export const Success = meta.story({ name: "Siker", args: { tone: "success" } });
export const Todo = meta.story({
  name: "Teendő",
  args: { tone: "todo", children: "Írd meg a hét végi összegzést." },
});
export const News = meta.story({
  name: "Hír",
  args: { tone: "info", children: "Új visszajelzést kaptál." },
});
