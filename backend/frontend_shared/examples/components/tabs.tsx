import { Tabs, TabsContent, TabsList, TabsNav, TabsTrigger } from "../../src";

export default function TabsExample() {
  return (
    <div className="flex flex-col gap-8">
      <Tabs defaultValue="goals">
        <TabsList aria-label="Nézetek" className="self-start">
          <TabsTrigger value="goals">Célok</TabsTrigger>
          <TabsTrigger value="concepts">Fogalmak</TabsTrigger>
        </TabsList>
        <TabsContent value="goals">Önálló tanulási tervet készít.</TabsContent>
        <TabsContent value="concepts">Felidézés, tervezés, önreflexió.</TabsContent>
      </Tabs>
      <TabsNav aria-label="A modul oldalai">
        <a href="#/tabs" aria-current="page">Alapadatok</a>
        <a href="#/tabs">Program</a>
      </TabsNav>
    </div>
  );
}
