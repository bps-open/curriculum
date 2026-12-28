import { Tabs, TabsContent, TabsList, TabsTrigger } from "@bps/ui/react";
import type { ReactNode } from "react";
import { useLocation } from "./router";
import { type Choice, SchemaField } from "./SchemaForm";
import { placedGoals } from "./stage-goals";
import { StageGoalList } from "./StageGoalList";
import type { Document } from "./workflow-model";

/** Stage goals, the text for teachers and the full record of one level of the tree. */
export function StrandEditor({
  code,
  strand,
  doc,
  defs,
  properties,
  choices,
  disabled,
  onChange,
  onEditingChange,
  form,
}: {
  code: string;
  strand: any;
  doc: Document;
  defs: any;
  properties: any;
  choices: Choice[];
  disabled: boolean;
  onChange: (change: (strand: any) => any) => void;
  /** An opened goal is not part of the draft until it is finished. */
  onEditingChange?: (editing: boolean) => void;
  form: ReactNode;
}) {
  const { fragment } = useLocation();
  const linked = [...placedGoals(strand).keys()].includes(fragment);
  return (
    <Tabs defaultValue={linked ? "goals" : "text"}>
      <TabsList aria-label="Az elem részei">
        <TabsTrigger value="text">Leírás a tanároknak</TabsTrigger>
        <TabsTrigger value="goals">Szakaszcélok</TabsTrigger>
        <TabsTrigger value="record">Minden mező</TabsTrigger>
      </TabsList>
      <TabsContent value="goals" className="flex flex-col gap-4">
        <StageGoalList
          strand={strand}
          code={code}
          doc={doc}
          disabled={disabled}
          onChange={onChange}
          onEditingChange={onEditingChange}
          focus={linked ? fragment : undefined}
        />
      </TabsContent>
      <TabsContent value="text" className="flex flex-col gap-4">
        {["summary", "body"].map((key) => (
          <SchemaField
            key={key}
            label={key === "body" ? "Leírás" : "Összefoglaló"}
            field={key}
            schema={properties[key] ?? { type: "string" }}
            defs={defs}
            value={strand[key]}
            choices={choices}
            disabled={disabled}
            onChange={(value) => onChange((old) => ({ ...old, [key]: value }))}
          />
        ))}
      </TabsContent>
      <TabsContent value="record">{form}</TabsContent>
    </Tabs>
  );
}
