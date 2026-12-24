import { useState } from "react";
import { BookOpen, Target, Wrench } from "lucide-react";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  MarkdownEditor,
  type LinkedEntity,
} from "../src";

const entities: Record<string, LinkedEntity> = {
  "tool/test-hangulatmero": {
    type: "tool",
    title: "Test Hangulatmérő",
    summary: "Test eszköz az érzések megnevezéséhez.",
  },
  "unit/test-erzelmek": { type: "unit", title: "Test Érzelmek modul" },
  "strand/test-kapcsolatok#tk-1": {
    type: "outcome",
    title: "Test cél: megnevezi az érzéseit.",
    subtitle: "Test Kapcsolatok",
  },
};
const entityTypes = {
  tool: { label: "Eszköz", icon: Wrench },
  unit: { label: "Modul", icon: BookOpen },
  outcome: { label: "Cél", icon: Target },
};
const searchEntities = async (query: string) =>
  Object.entries(entities)
    .map(([ref, entity]) => ({ ref, ...entity }))
    .filter(({ title }) => title.toLowerCase().includes(query.toLowerCase()));
const resolveEntity = (ref: string) => entities[ref] ?? null;

export function MarkdownGallery() {
  const [value, setValue] = useState(
    "## Test leírás\n\nA [[tool/test-hangulatmero]] segít, a [[tool/test-hianyzik]] hiányzik.\n\n- első elem\n- második elem\n\n| Test | táblázat |\n|---|---|\n| 1 | 2 |",
  );
  const [opened, setOpened] = useState("");
  return (
    <Card>
      <CardHeader>
        <CardTitle>Markdown-szerkesztő elemhivatkozásokkal</CardTitle>
      </CardHeader>
      <CardContent>
        <MarkdownEditor
          label="Markdown-leírás"
          value={value}
          onChange={setValue}
          searchEntities={searchEntities}
          resolveEntity={resolveEntity}
          onOpen={setOpened}
          entityTypes={entityTypes}
        />
        <output
          data-testid="markdown-value"
          className="whitespace-pre-wrap break-words text-xs text-muted-foreground"
        >
          {value}
        </output>
        <p role="status">{opened && `Megnyitva: ${opened}`}</p>
      </CardContent>
    </Card>
  );
}
