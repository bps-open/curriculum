import { ToolEditor } from "./ToolEditor";
import { FormSection, SearchSelect } from "@bps/ui/react";
import type { Dispatch, SetStateAction } from "react";
import { type Choice, fieldLabel, SchemaField } from "./SchemaForm";
import { Provenance } from "./OriginLabels";
import { moduleGoalTargets, ownedOutcomes } from "./outcome-context";
import type { Document } from "./workflow-model";
import { curriculumTree } from "./CurriculumTree";

const groups = [
  [
    "Alapok",
    ["name", "status", "visibility", "summary", "description", "body"],
  ],
  ["Tanulási eredmények", ["outcomes", "learningOutcomes", "stageOutcomes"]],
  [
    "Fogalmak és kapcsolatok",
    [
      "strands",
      "subStrands",
      "concepts",
      "related",
      "broader",
      "priorKnowledge",
      "tools",
      "threads",
      "buildsTowards",
    ],
  ],
  [
    "Megvalósítás és idő",
    [
      "units",
      "lessons",
      "sections",
      "duration",
      "yearGroups",
      "yearGroup",
      "term",
      "semester",
      "unitNumber",
    ],
  ],
  [
    "Tevékenységek",
    [
      "phases",
      "activities",
      "steps",
      "materials",
      "keyQuestions",
      "debriefQuestions",
    ],
  ],
  ["Értékelés", ["rubric", "assessmentTasks", "evidenceOfLearning"]],
  [
    "Források és átnézés",
    [
      "source",
      "provenance",
      "rights",
      "alignments",
      "resources",
      "contributors",
    ],
  ],
] as const;
export function EntityFields({
  draft,
  original,
  defs,
  properties,
  choices,
  doc,
  stages,
  blocked,
  setDraft,
  onUploading,
}: {
  draft: any;
  original: any;
  defs: any;
  properties: Record<string, any>;
  choices: Choice[];
  doc?: Document;
  stages: string[];
  blocked: boolean;
  onUploading?: (busy: boolean) => void;
  setDraft: Dispatch<SetStateAction<any>>;
}) {
  const tool = draft.type === "tool";
  const fieldGroups = tool
    ? ([
        [
          "Besorolás és kapcsolatok",
          [
            "status",
            "visibility",
            "participants",
            "strands",
            "concepts",
            "activities",
            "rulerSkills",
            "introducedInYear",
            "aliases",
            "tags",
          ],
        ],
        [
          "Források és átnézés",
          ["source", "provenance", "rights", "alignments", "contributors"],
        ],
      ] as const)
    : draft.type === "lesson"
      ? ([
          [
            "Foglalkozás alapadatai",
            [
              "name",
              "sessionLabel",
              "status",
              "visibility",
              "optional",
              "durationMinutes",
            ],
          ],
          ["Foglalkozásváz", ["brief", "focus", "learningSituation", "body"]],
          [
            "Részletes óraterv",
            [
              "phases",
              "activities",
              "materials",
              "keyQuestions",
              "pupilOutcome",
              "keyLearningPoints",
              "homework",
              "misconceptions",
            ],
          ],
          ...groups.slice(1),
        ] as const)
      : draft.type === "unit"
        ? ([
            [
              "Modul alapadatai",
              [
                "name",
                "strands",
                "summary",
                "body",
                "duration",
                "status",
                "visibility",
              ],
            ],
            ["Tanulási eredmények", ["learningOutcomes"]],
            [
              "Pedagógiai keret",
              ["bigQuestion", "whyThisWhyNow", "priorKnowledge"],
            ],
            ...groups.slice(1),
          ] as const)
        : groups;
  const primaryFields =
    draft.type === "lesson"
      ? ["name", "brief", "focus", "learningSituation"]
      : draft.type === "unit"
        ? ["name", "summary", "body", "strands"]
        : [];
  const period = ["term", "semester", "unitNumber"].find((key) =>
    Object.hasOwn(draft, key),
  );
  const timing =
    draft.type === "unit" ? ["yearGroup", "programme", period ?? "term"] : [];
  const used = new Set<string>([
    "id",
    "type",
    ...timing,
    ...(tool
      ? [
          "name",
          "summary",
          "body",
          "questionGroups",
          "usageContexts",
          "tips",
          "resources",
        ]
      : []),
    ...fieldGroups.flatMap(([, fields]) => [...fields]),
  ]);
  const other = Object.keys(properties).filter((k) => !used.has(k));
  const groupedKeys = new Set<string>();
  const outcomeIds = ownedOutcomes(draft).map((outcome) => outcome.id);
  const targets =
    doc && draft.type === "unit" ? moduleGoalTargets(draft, doc) : undefined;
  const supportChoices =
    targets && choices.filter((choice) => targets.has(choice.reference));
  const pillarRows =
    doc && draft.type === "unit" ? curriculumTree(doc).rows : [];
  const pillarOptions = choices
    .filter((choice) => choice.type === "strand")
    .map((choice) => {
      const root = pillarRows.find((row) => row.strand.id === choice.id)
        ?.ancestors[0];
      const pillar =
        root && pillarRows.find((row) => row.strand.id === root)?.strand.name;
      return {
        value: choice.id,
        label: pillar ? `${pillar} · ${choice.name}` : choice.name,
      };
    });
  function updateField(key: string, value: any) {
    setDraft((old: any) => {
      if (value !== undefined && value !== "") return { ...old, [key]: value };
      const next = { ...old };
      delete next[key];
      return next;
    });
  }
  const timingField = (key: string) => (
    <SchemaField
      key={key}
      label={fieldLabel(key, properties[key])}
      field={key}
      schema={properties[key]}
      defs={defs}
      value={draft[key]}
      choices={choices}
      disabled={blocked}
      onChange={(value) => updateField(key, value)}
    />
  );
  const directField = (key: string) =>
    key === "strands" ? (
      <SearchSelect
        key={key}
        multiple
        label="Pillér és témakör"
        disabled={blocked}
        value={draft.strands ?? []}
        options={pillarOptions}
        onValueChange={(value) => updateField(key, value)}
      />
    ) : (
      <div className="object-property" key={key}>
        <Provenance compact entity={original} field={key} />
        <SchemaField
          label={tool && key === "name" ? "Cím" : tool && key === "summary" ? "Rövid leírás" : fieldLabel(key, properties[key])}
          field={key}
          schema={properties[key]}
          defs={defs}
          value={draft[key]}
          choices={choices}
          stages={stages}
          disabled={blocked}
          required={key === "name"}
          onChange={(value) =>
            tool
              ? updateField(key, value)
              : setDraft((old: any) => ({ ...old, [key]: value }))
          }
        />
        {key !== "name" && !tool && Object.hasOwn(draft, key) && (
          <button
            type="button"
            className="text-link text-xs"
            aria-label={`${fieldLabel(key, properties[key])} mező eltávolítása`}
            disabled={blocked}
            onClick={() => updateField(key, undefined)}
          >
            Mező eltávolítása
          </button>
        )}
      </div>
    );
  return (
    <>
      {tool && (
        <ToolEditor
          onUploading={onUploading}
          draft={draft}
          disabled={blocked}
          field={(key) => properties[key] && directField(key)}
          change={updateField}
          append={(resource) =>
            setDraft((old: any) => ({
              ...old,
              resources: [...(old.resources ?? []), resource],
            }))
          }
        />
      )}
      {[...fieldGroups, ["További részletek", other] as const].map(
        ([label, fields], index) => {
          const keys = [...fields].filter(
            (k) =>
              k !== "visibility" &&
              k in properties &&
              !groupedKeys.has(k) &&
              !(draft.type === "unit" && k === "lessons"),
          );
          keys.forEach((k) => groupedKeys.add(k));
          if (!keys.length) return null;
          const directKeys = keys.filter((k) => primaryFields.includes(k));
          const structuredKeys = keys.filter((k) => !primaryFields.includes(k));
          const section = {
            type: "object",
            properties: Object.fromEntries(
              structuredKeys.map((k) => [k, properties[k]]),
            ),
            required: (
              defs[draft.type.charAt(0).toUpperCase() + draft.type.slice(1)]
                ?.required ?? []
            ).filter((k: string) => structuredKeys.includes(k)),
          };
          const value = Object.fromEntries(
            structuredKeys
              .filter((k) => Object.hasOwn(draft, k))
              .map((k) => [k, draft[k]]),
          );
          const structuredField = (
            <SchemaField
              label={label}
              schema={section}
              defs={defs}
              choices={choices}
              supportChoices={supportChoices}
              stages={stages}
              value={value}
              outcomeIds={outcomeIds}
              originEntity={original}
              disabled={blocked}
              onChange={(v) =>
                setDraft((old: any) => {
                  const next = { ...old };
                  for (const key of structuredKeys) delete next[key];
                  return { ...next, ...v };
                })
              }
            />
          );
          return (
            <details
              className="editor-group"
              key={label}
              open={!tool && (index === 0 || index === 1)}
            >
              <summary>
                {label}{" "}
                <span className="muted text-sm font-normal">
                  · {keys.filter((k) => Object.hasOwn(draft, k)).length}/
                  {keys.length} kitöltve
                </span>
              </summary>
              {draft.type === "unit" && index === 0 ? (
                <div className="module-basics">
                  <FormSection title="Azonosítás">
                    {directKeys
                      .filter((key) => key !== "strands")
                      .map(directField)}
                  </FormSection>
                  <FormSection title="Besorolás">
                    <div className="grid items-start gap-4 md:grid-cols-3 md:gap-3">
                      {timing.map(timingField)}
                    </div>
                    {directKeys.includes("strands") && directField("strands")}
                  </FormSection>
                  {structuredKeys.length > 0 && (
                    <FormSection title="Állapot és terjedelem">
                      {structuredField}
                    </FormSection>
                  )}
                </div>
              ) : (
                <>
                  {directKeys.map(directField)}
                  {structuredKeys.length > 0 && structuredField}
                </>
              )}
            </details>
          );
        },
      )}
    </>
  );
}
