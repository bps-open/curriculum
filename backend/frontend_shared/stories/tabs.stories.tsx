import preview, { describe } from "../.storybook/preview";
import TabsExample from "../examples/components/tabs";
import { Tabs, TabsContent, TabsList, TabsNav, TabsTrigger } from "../src";

const meta = preview.meta({
  title: "02 Komponensek/Navigáció és keresés/Tabs",
  id: "navigáció-és-oldal-tabs",
  component: Tabs,
  subcomponents: { TabsList, TabsTrigger, TabsNav },
  parameters: describe("tabs"),
});

export const Example = meta.story({ name: "Nézetek egy oldalon", render: () => <TabsExample /> });
/** Az inaktív fül tiltott, amíg nincs mit mutatnia. */
export const Disabled = meta.story({
  name: "Tiltott fül",
  render: () => (
    <Tabs defaultValue="goals">
      <TabsList aria-label="Nézetek" className="self-start">
        <TabsTrigger value="goals">Célok</TabsTrigger>
        <TabsTrigger value="results" disabled>
          Eredmények
        </TabsTrigger>
      </TabsList>
      <TabsContent value="goals">Az eredmények a modul végén jelennek meg.</TabsContent>
    </Tabs>
  ),
});
/** A fülsor oldalra görgethető, a feliratok nem törnek. */
export const Narrow = meta.story({
  name: "Sok fül keskeny helyen",
  render: () => (
    <Tabs defaultValue="basics" className="max-w-72">
      <TabsList aria-label="A modul nézetei">
        {["Alapadatok", "Program", "Eszközök", "Visszajelzések"].map((label, index) => (
          <TabsTrigger key={label} value={index ? label : "basics"}>
            {label}
          </TabsTrigger>
        ))}
      </TabsList>
    </Tabs>
  ),
});
