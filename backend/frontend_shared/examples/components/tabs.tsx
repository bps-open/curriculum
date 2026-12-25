import { useLabels, Tabs, TabsContent, TabsList, TabsNav, TabsTrigger } from "../../src";

export default function TabsExample() {
  const en = useLabels().language === "en";
  return (
    <div className="flex flex-col gap-8">
      <Tabs defaultValue="goals">
        <TabsList aria-label={en ? "Views" : "Nézetek"} className="self-start">
          <TabsTrigger value="goals">{en ? "Goals" : "Célok"}</TabsTrigger>
          <TabsTrigger value="concepts">{en ? "Concepts" : "Fogalmak"}</TabsTrigger>
        </TabsList>
        <TabsContent value="goals">
          {en ? "Plans their own learning." : "Önálló tanulási tervet készít."}
        </TabsContent>
        <TabsContent value="concepts">
          {en ? "Recall, planning, self-reflection." : "Felidézés, tervezés, önreflexió."}
        </TabsContent>
      </Tabs>
      <TabsNav aria-label={en ? "Module pages" : "A modul oldalai"}>
        <a href="#/tabs" aria-current="page">
          {en ? "Basics" : "Alapadatok"}
        </a>
        <a href="#/tabs">{en ? "Programme" : "Program"}</a>
      </TabsNav>
    </div>
  );
}
