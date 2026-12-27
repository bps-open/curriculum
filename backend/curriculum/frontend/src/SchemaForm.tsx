import {
  Field,
  FieldMessage,
  Select,
  Input,
  Textarea,
  Button,
  SearchSelect,
  Checkbox,
  Sheet,
  SheetBody,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@bps/ui/react";
import {
  createContext,
  useContext,
  useEffect,
  useId,
  useRef,
  useState,
  type ReactNode,
} from "react";
import Markdown from "react-markdown";
import { ArrowDown, ArrowUp, Plus, Trash2, X } from "lucide-react";
import { CurriculumMarkdownEditor } from "./EntityLinks";
import { CurriculumImagePreviews } from "./CurriculumImages";
import { Provenance } from "./OriginLabels";
import { ChapterEditor } from "./ChapterEditor";
import { ChapterField, ChapterTitle } from "./OutcomeChapter";
import { RubricTable } from "./RubricTable";
import { base } from "./router";
import type { Entity } from "./workflow-model";
import {
  newValue,
  wikiLinks,
  outcomeKinds,
  resolveSchema,
  type StrandLevel,
} from "./model";

export type Choice = {
  id: string;
  name: string;
  type: string;
  reference: string;
  level?: StrandLevel;
};
type Props = {
  originEntity?: Entity;
  schema: any;
  defs: any;
  value: any;
  onChange: (value: any) => void;
  label: string;
  field?: string;
  choices: Choice[];
  supportChoices?: Choice[];
  outcomeIds?: string[];
  stages?: string[];
  required?: boolean;
  disabled?: boolean;
  /** The column header already names the field (table cells). */
  hideLabel?: boolean;
};
const references: Record<string, string> = {
  people: "editor",
  framework: "framework",
  strand: "strand",
  strands: "strand",
  subStrands: "strand",
  units: "unit",
  lessons: "lesson",
  programme: "programme",
  broader: "concept",
  related: "concept",
  concepts: "concept",
  tools: "tool",
  threads: "thread",
  activities: "activity",
  buildsTowards: "unit",
  alternativeTo: "",
  replaces: "",
};
const captions: Record<string, string> = {
  assessmentTasks: "Értékelési feladatok",
  crossCurricular: "Tantárgyi kapcsolódások",
  rubric: "Értékelési rubrika",
  subject: "Tantárgy / tanulási terület",
  programme: "Éves modulsorozat",
  programmes: "Éves modulsorozatok",
  term: "Trimeszter",
  semester: "Félév",
  unitNumber: "Modul sorszáma",
  rulerSkills: "RULER-készségek",
  rulerSkill: "RULER-készség",
  source: "Forrás",
  tags: "Címkék",
  alignments: "Külső megfeleltetések",
  framework: "Referenciakeret",
  targetCode: "Célazonosító",
  targetName: "Célmegnevezés",
  targetUrl: "Cél hivatkozása",
  relation: "Kapcsolat típusa",
  threads: "Tanulási szálak",
  subStrands: "Gyermekelemek",
  sections: "Modulrészek",
  duration: "Időkeret",
  weeks: "Hetek száma",
  sessionsPerWeek: "Alkalom / hét",
  durationMinutes: "Időtartam (perc)",
  evidenceOfLearning: "A tanulás bizonyítékai",
  indicators: "Indikátorok",
  materials: "Szükséges eszközök és anyagok",
  steps: "Lépések",
  keyQuestions: "Kulcskérdések",
  debriefQuestions: "Feldolgozó kérdések",
  learningSituation: "Tanulási helyzet",
  brief: "Rövid leírás",
  keyLearningPoints: "Kulcsfontosságú tanulási eredmények",
  activities: "Gyakorlatok",
  activityChoice: "Választható gyakorlat",
  whyThisWhyNow: "Miért ezt, miért most?",
  bigQuestion: "Központi kérdés",
  vocabulary: "Szókincs",
  misconceptions: "Gyakori tévképzetek",
  homework: "Otthoni feladat",
  facilitationTips: "Foglalkozásvezetési tanácsok",
  tips: "Tanácsok",
  optional: "Opcionális",
  title: "Cím",
  subtitle: "Alcím",
  authors: "Szerzők",
  contributors: "Közreműködők",
  language: "Nyelv",
  license: "Licenc",
  rights: "Felhasználási jogok",
  rightsHolder: "Jogtulajdonos",
  attribution: "Forrásmegjelölés",
  citation: "Hivatkozás",
  provenance: "Eredet és szerkesztési előzmények",
  origin: "Eredet",
  reviewedBy: "Átnézte",
  reviewedOn: "Átnézés dátuma",
  unreviewedFields: "Átnézendő mezők",
  dateModified: "Módosítás dátuma",
  version: "Verzió",
  versionNote: "Verziómegjegyzés",
  schemaVersion: "Sémaverzió",
  alternativeTo: "Alternatívája ennek",
  replaces: "Ezt váltja fel",
  translationOf: "Ennek a fordítása",
  variantLabel: "Változat megnevezése",
  buildsTowards: "Erre a modulra készít fel",
  broader: "Tágabb fogalmak",
  related: "Kapcsolódó fogalmak",
  aliases: "Más elnevezések",
  altLabels: "Más nyelvű megnevezések",
  introducedInYear: "Bevezetés évfolyama",
  aim: "Átfogó cél",
  vision: "Jövőkép",
  purpose: "Rendeltetés",
  context: "Kontextus",
  focus: "Fókusz",
  pedagogy: "Pedagógiai megközelítés",
  progression: "Fejlődési ív",
  endOfYear: "Év végi célok",
  stageGoals: "Szakaszcélok",
  stages: "Pedagógiai szakaszok",
  strand: "Pillér",
  curriculum: "Kurikulum",
  entities: "Tartalmi elemek",
  vocabularies: "Szótárak",
  frameworks: "Referenciakeretek",
  keywords: "Kulcsszavak",
  competencyAreas: "Kompetenciaterületek",
  usageContexts: "Felhasználási helyzetek",
  responsibilities: "Felelősségek",
  people: "Közreműködők",
  participants: "Résztvevők",
  groupSize: "Csoportlétszám",
  ageRange: "Életkori tartomány",
  min: "Minimum",
  max: "Maximum",
  prompt: "Feladatindító szöveg",
  statement: "Állítás",
  correction: "Pontosítás",
  questions: "Kérdések",
  questionGroups: "Kérdéscsoportok",
  pupilOutcome: "Tanulói produktum",
  url: "Webcím",
  code: "Kód",
  name: "Név",
  text: "Tanulási eredmény",
  chapter: "Fejezetcím",
  id: "Azonosító",
  type: "Tartalomtípus",
  body: "Leírás",
  status: "Kidolgozottság",
  visibility: "Láthatóság",
  kind: "Célfajta",
  "x-bps-goal": "Visszajelzési cél",
  summary: "Összefoglaló",
  outcomes: "Tanulási eredmények",
  learningOutcomes: "Tanulási eredmények",
  stageOutcomes: "Szakaszvégi eredmények",
  priorKnowledge: "Előzetes tudás",
  yearGroups: "Évfolyamok",
  yearGroup: "Évfolyam",
  supports: "Ezt a célt szolgálja",
  stage: "Pedagógiai szakasz",
  criterion: "Értékelési szempont",
  levels: "Teljesítményszintek",
  description: "Leírás",
  label: "Megnevezés",
  ref: "Hivatkozás",
  totalSessions: "Tervezett alkalomszám",
  minutesPerSession: "Perc / alkalom",
  placeholder: "Kidolgozandó hely",
  sessionLabel: "Alkalom jelölése",
  note: "Megjegyzés",
  resources: "Források és hivatkozások",
  strands: "Kapcsolódó pillérek",
  concepts: "Kapcsolódó fogalmak",
  tools: "Eszközök",
  units: "Modulok",
  lessons: "Foglalkozások",
  phases: "Óraszakaszok",
};
const enumNames: Record<string, string> = {
  planned: "Tervezett",
  draft: "Vázlat",
  developed: "Kidolgozott",
  tested: "Kipróbált",
  archived: "Archív",
  public: "Nyilvános",
  internal: "Belső",
  learners: "Tanulók",
  educators: "Tanárok",
  mixed: "Vegyes",
  school: "Az iskola egésze",
  ...outcomeKinds,
};
export function fieldLabel(key: string, schema: any) {
  return (
    captions[key] ?? schema?.["x-hu"]?.label ?? key.replace(/([A-Z])/g, " $1")
  );
}
/** Fields edited as formatted text that can link to elements of the curriculum `code`. */
const plainText: { code: string; fields: string[] } = { code: "", fields: [] };
export const FormattedTextContext = createContext(plainText);
/** Saved text fields read as text until clicked (Atlassian "inline edit"). New items use their own form, not SchemaField. */
export const InlineEditContext = createContext(true);

function InlineEdit({
  label,
  value,
  required,
  disabled,
  markdown,
  keepOpen = markdown,
  hideLabel,
  onChange,
  children,
}: {
  label: string;
  value: any;
  required?: boolean;
  disabled?: boolean;
  markdown?: boolean;
  /** For editors whose menus open outside the box: close with Kész or Escape only. */
  keepOpen?: boolean;
  hideLabel?: boolean;
  onChange: (value: any) => void;
  children: ReactNode;
}) {
  const inline = useContext(InlineEditContext);
  const formatted = useContext(FormattedTextContext);
  const labelId = useId();
  const [open, setOpen] = useState(false);
  const before = useRef<any>(undefined);
  const box = useRef<HTMLDivElement>(null);
  const reader = useRef<HTMLDivElement>(null);
  const refocus = useRef(false);
  useEffect(() => {
    if (open)
      box.current
        ?.querySelector<HTMLElement>("input, textarea, [contenteditable=true]")
        ?.focus();
    else if (refocus.current) reader.current?.focus();
    refocus.current = false;
  }, [open]);
  if (!inline) return <>{children}</>;
  if (open) {
    const close = (restore: boolean) => {
      if (restore) onChange(before.current);
      refocus.current = true;
      setOpen(false);
    };
    return (
      <div
        ref={box}
        className="inline-editing"
        onKeyDown={(e) => {
          if (e.key === "Escape") close(true);
          else if (e.key === "Enter" && e.target instanceof HTMLInputElement)
            close(false);
        }}
        onBlur={(e) => {
          if (!keepOpen && !e.currentTarget.contains(e.relatedTarget))
            setOpen(false);
        }}
      >
        {children}
        {keepOpen && (
          <Button size="sm" variant="outline" onClick={() => close(false)}>
            Kész
          </Button>
        )}
      </div>
    );
  }
  const empty =
    value === undefined ||
    value === null ||
    value === "" ||
    (Array.isArray(value) && !value.length);
  const edit = () => {
    if (disabled) return;
    before.current = value;
    setOpen(true);
  };
  return (
    <div className={hideLabel ? undefined : "field"}>
      <span id={labelId} className={hideLabel ? "sr-only" : undefined}>
        {label}
        {required ? " *" : ""}
      </span>
      <div
        ref={reader}
        role="button"
        tabIndex={disabled ? -1 : 0}
        aria-disabled={disabled || undefined}
        aria-describedby={labelId}
        title={disabled ? undefined : "Kattints a szerkesztéshez"}
        className={"inline-value" + (empty ? " empty" : "")}
        onClick={(e) => {
          // Links in the text still open their target.
          if (!(e.target as HTMLElement).closest("a")) edit();
        }}
        onKeyDown={(e) => {
          if (e.target !== e.currentTarget) return;
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            edit();
          }
        }}
      >
        {empty ? (
          hideLabel ? (
            "+ Hozzáadás"
          ) : (
            `+ ${label} hozzáadása`
          )
        ) : markdown ? (
          <div className="prose">
            <Markdown>
              {wikiLinks(String(value), base(formatted.code, true))}
            </Markdown>
          </div>
        ) : (
          String(value)
        )}
      </div>
    </div>
  );
}
const fold = (text: string) =>
  text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();

/** Linked goals as readable text; a wide picker shows each goal in full. */
function SupportLinks({
  label,
  hideLabel,
  picked,
  options,
  groupOf,
  disabled,
  onChange,
}: {
  label: string;
  hideLabel?: boolean;
  picked: string[];
  options: Map<string, string>;
  groupOf: (ref: string) => string;
  disabled?: boolean;
  onChange: (value: string[]) => void;
}) {
  const [query, setQuery] = useState("");
  const groups = new Map<string, [string, string][]>();
  for (const [ref, name] of options)
    if (fold(name).includes(fold(query.trim())))
      groups.set(groupOf(ref), [
        ...(groups.get(groupOf(ref)) ?? []),
        [ref, name],
      ]);
  const toggle = (ref: string, on: boolean) =>
    onChange(on ? [...picked, ref] : picked.filter((x) => x !== ref));
  return (
    <div className="support-links">
      <span className={hideLabel ? "sr-only" : "text-sm font-semibold"}>
        {label}
      </span>
      {!!picked.length && (
        <ul aria-label={label}>
          {picked.map((ref) => (
            <li key={ref}>
              <span>{options.get(ref)}</span>
              {!disabled && (
                <button
                  type="button"
                  aria-label={`Leválasztás: ${options.get(ref)}`}
                  onClick={() => toggle(ref, false)}
                >
                  <X size={14} />
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
      {!disabled && (
        <Sheet onOpenChange={(open) => open || setQuery("")}>
          <SheetTrigger asChild>
            <Button
              variant="ghost"
              size="sm"
              aria-label={`${label}: cél kapcsolása`}
            >
              <Plus size={14} /> Cél kapcsolása
            </Button>
          </SheetTrigger>
          <SheetContent className="sm:max-w-2xl">
            <SheetHeader>
              <SheetTitle>Melyik célt szolgálja?</SheetTitle>
              <SheetDescription>
                Jelöld be az összes célt, amelyhez ez a tanulási eredmény
                hozzájárul.
              </SheetDescription>
            </SheetHeader>
            <SheetBody>
              <Input
                type="search"
                aria-label="Keresés a célok között"
                placeholder="Keresés a célok között…"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
              {[...groups].map(([group, items]) => (
                <section key={group} className="support-group">
                  <h3>{group}</h3>
                  {items.map(([ref, name]) => (
                    <label key={ref} className="check">
                      <Checkbox
                        checked={picked.includes(ref)}
                        onCheckedChange={(on) => toggle(ref, on === true)}
                      />
                      <span>{name}</span>
                    </label>
                  ))}
                </section>
              ))}
              {!groups.size && <p className="muted">Nincs találat.</p>}
            </SheetBody>
            <SheetFooter>
              <SheetClose asChild>
                <Button>Kész</Button>
              </SheetClose>
            </SheetFooter>
          </SheetContent>
        </Sheet>
      )}
    </div>
  );
}

export function SchemaField(props: Props) {
  const {
    schema,
    defs,
    value,
    onChange,
    label,
    field = "",
    choices,
    stages = [],
    disabled = false,
  } = props;
  const id = useId();
  const formatted = useContext(FormattedTextContext);
  const s = resolveSchema(schema, defs);
  const alternatives = s.anyOf ?? s.oneOf;
  const [variant, setVariant] = useState(0);
  if (field === "supports") {
    const picked: string[] = value ?? [];
    const candidates =
      props.supportChoices ??
      choices.filter(
        (choice) =>
          choice.type === "outcome" &&
          (choice.reference.startsWith("strand/") ||
            choice.reference.startsWith("curriculum#")),
      );
    const named = new Map(
      candidates.map((choice) => [choice.reference, choice.name]),
    );
    for (const ref of picked) {
      if (!named.has(ref))
        named.set(
          ref,
          choices.find((choice) => choice.reference === ref)?.name ??
            "Nem elérhető cél",
        );
    }
    const strandName = (ref: string) =>
      ref.startsWith("strand/")
        ? (choices.find(
            (choice) =>
              choice.type === "strand" &&
              choice.id === ref.slice(7).split("#")[0],
          )?.name ?? "Egyéb")
        : "Kurikulum";
    return (
      <SupportLinks
        label={label}
        hideLabel={props.hideLabel}
        picked={picked}
        options={named}
        groupOf={strandName}
        disabled={disabled}
        onChange={onChange}
      />
    );
  }
  if (field === "programme" || (field === "units" && s.type === "string")) {
    return (
      <SearchSelect
        id={id}
        label={label}
        value={value || null}
        options={choices
          .filter((choice) => choice.type === references[field])
          .map((choice) => ({ value: choice.id, label: choice.name }))}
        disabled={disabled}
        required={field === "units" || props.required}
        onValueChange={(next) => onChange(next ?? undefined)}
      />
    );
  }
  if (alternatives) {
    const matches = (x: any) => {
      const r = resolveSchema(x, defs);
      const tag = r.properties?.type?.const;
      if (tag !== undefined) return value?.type === tag;
      return Array.isArray(value)
        ? r.type === "array"
        : typeof value === "object" && value !== null
          ? r.type === "object" || !!r.properties
          : typeof value === "number"
            ? ["integer", "number"].includes(r.type)
            : typeof value === r.type;
    };
    const selected =
      value === undefined
        ? variant
        : Math.max(0, alternatives.findIndex(matches));
    const options = alternatives.map((x: any) => {
      const r = resolveSchema(x, defs);
      return (
        r["x-hu"]?.label ??
        r.title ??
        (
          {
            object: "Részletes leírás",
            integer: "Perc / szám",
            string: "Szöveg",
            array: "Lista",
          } as Record<string, string>
        )[r.type] ??
        "Változat"
      );
    });
    return (
      <div className="field">
        <Field htmlFor={id}>{label} formátuma</Field>
        <Select
          id={id}
          disabled={disabled}
          value={selected}
          onChange={(e) => {
            const n = Number(e.target.value);
            setVariant(n);
            onChange(newValue(alternatives[n], defs));
          }}
        >
          {options.map((text: string, n: number) => (
            <option value={n} key={n}>
              {text}
            </option>
          ))}
        </Select>
        <SchemaField {...props} schema={alternatives[selected]} />
      </div>
    );
  }
  if (s.type === "array") return <ArrayField {...props} schema={s} />;
  if (s.type === "object" || s.properties || s.patternProperties)
    return <ObjectField {...props} schema={s} />;
  const listType = references[field];
  const items =
    field in references
      ? choices
          .filter((c) => !listType || c.type === listType)
          .map((c) => ({ value: c.id, label: c.name }))
      : field === "supports" || field === "ref"
        ? choices.map((c) => ({ value: c.reference, label: c.name }))
        : [];
  const help = s["x-hu"]?.definition;
  if (s.type === "boolean")
    return (
      <Field className="check">
        <Input
          type="checkbox"
          disabled={disabled}
          checked={!!value}
          onChange={(e) => onChange(e.target.checked)}
        />
        {label}
      </Field>
    );
  if (s.enum || field === "stage")
    return (
      <Field className="field" htmlFor={id}>
        <span>{label}</span>
        <Select
          id={id}
          disabled={disabled}
          value={value ?? ""}
          onChange={(e) => onChange(e.target.value)}
        >
          <option value="">Válassz…</option>
          {(s.enum ?? stages).map((v: string) => (
            <option key={v} value={v}>
              {s["x-enum-labels"]?.[v] ?? enumNames[v] ?? v}
            </option>
          ))}
        </Select>
        {help && <FieldMessage>{help}</FieldMessage>}
      </Field>
    );
  if (formatted.fields.includes(field))
    return (
      <div className="my-3.5">
        <InlineEdit
          markdown
          label={label}
          value={value}
          required={props.required}
          disabled={disabled}
          onChange={onChange}
        >
          <CurriculumMarkdownEditor
            code={formatted.code}
            label={label + (props.required ? " *" : "")}
            disabled={disabled}
            value={value ?? ""}
            onChange={onChange}
          />
          {help && <FieldMessage>{help}</FieldMessage>}
        </InlineEdit>
        <CurriculumImagePreviews value={value} />
      </div>
    );
  const numeric = s.type === "integer" || s.type === "number";
  const multiline =
    [
      "body",
      "text",
      "summary",
      "description",
      "brief",
      "learningSituation",
      "pedagogy",
      "evidenceOfLearning",
      "rationale",
      "note",
      "instruction",
      "homework",
    ].includes(field) ||
    (!s.maxLength &&
      s.type === "string" &&
      !items.length &&
      !["id", "name", "sessionLabel", "focus"].includes(field));
  const input = (
    <Field className="field" htmlFor={id}>
      <span>
        {label}
        {props.required ? " *" : ""}
      </span>
      {multiline ? (
        <Textarea
          id={id}
          rows={field === "body" ? 12 : 3}
          disabled={disabled}
          value={value ?? ""}
          onChange={(e) => onChange(e.target.value)}
        />
      ) : (
        <Input
          id={id}
          disabled={disabled || field === "type" || field === "id"}
          type={numeric ? "number" : s.format === "date" ? "date" : "text"}
          min={s.minimum}
          max={s.maximum}
          step={s.type === "integer" ? 1 : "any"}
          list={items.length ? id + "-list" : undefined}
          value={value ?? ""}
          onChange={(e) =>
            onChange(
              numeric
                ? e.target.value === ""
                  ? undefined
                  : Number(e.target.value)
                : e.target.value,
            )
          }
        />
      )}{" "}
      {!!items.length && (
        <>
          <datalist id={id + "-list"}>
            {items.map((v, i) => (
              <option value={v.value} key={i}>
                {v.label}
              </option>
            ))}
          </datalist>
          <Select
            aria-label={label + " kiválasztása"}
            disabled={disabled}
            value=""
            onChange={(e) => onChange(e.target.value)}
          >
            <option value="">Válassz név alapján…</option>
            {items.map((v, i) => (
              <option value={v.value} key={i}>
                {v.label} · {v.value}
              </option>
            ))}
          </Select>
        </>
      )}
      {help && <FieldMessage>{help}</FieldMessage>}
    </Field>
  );
  return (
    <>
      {items.length || field === "id" || field === "type" ? (
        input
      ) : (
        <InlineEdit
          label={label}
          value={value}
          required={props.required}
          disabled={disabled}
          onChange={onChange}
        >
          {input}
        </InlineEdit>
      )}
      <CurriculumImagePreviews value={value} />
    </>
  );
}

function ArrayField(props: Props) {
  const { schema, defs, value, onChange, label, field = "", disabled } = props;
  const values = Array.isArray(value) ? value : [];
  function add() {
    let item = newValue(schema.items, defs);
    const s = resolveSchema(schema.items, defs);
    if (s.properties?.id) {
      const used = new Set(values.map((v) => v?.id));
      if (field === "outcomes" || field === "learningOutcomes")
        props.outcomeIds?.forEach((id) => used.add(id));
      let n = 1;
      while (used.has("lo-" + n)) n++;
      item = { ...item, id: "lo-" + n };
    }
    onChange([...values, item]);
  }
  function move(index: number, by: number) {
    const next = [...values];
    [next[index], next[index + by]] = [next[index + by], next[index]];
    onChange(next);
  }
  const rowActions = (i: number) => (
    <div className="array-actions">
      <span>{i + 1}.</span>
      <button
        type="button"
        aria-label={label + ": feljebb " + (i + 1)}
        disabled={disabled || i === 0}
        onClick={() => move(i, -1)}
      >
        <ArrowUp size={16} />
      </button>
      <button
        type="button"
        aria-label={label + ": lejjebb " + (i + 1)}
        disabled={disabled || i === values.length - 1}
        onClick={() => move(i, 1)}
      >
        <ArrowDown size={16} />
      </button>
      <button
        type="button"
        aria-label={label + ": eltávolítás " + (i + 1)}
        disabled={disabled}
        onClick={() => onChange(values.filter((_, j) => j !== i))}
      >
        <Trash2 size={16} />
      </button>
    </div>
  );
  const itemSchema = resolveSchema(schema.items, defs);
  const isGoalList = field === "outcomes" || field === "learningOutcomes";
  const columns = [
    { key: "criterion", label: "Értékelési szempont" },
    { key: "description", label: "Leírás" },
    { key: "details", label: "Indikátorok, szintek és kapcsolatok" },
  ];
  return (
    <fieldset className="form-array">
      <legend>{label}</legend>
      {isGoalList && itemSchema.properties?.text && (
        <ChapterEditor
          goals={values}
          usedIds={props.outcomeIds}
          disabled={disabled}
          defs={defs}
          onApply={onChange}
          details={(goal, update) => {
            const { id, text, chapter, ...rest } = goal;
            const properties = Object.fromEntries(
              Object.entries(itemSchema.properties).filter(
                ([key]) => !["id", "text", "chapter"].includes(key),
              ),
            );
            return (
              <SchemaField
                {...props}
                field=""
                label="A cél adatai"
                value={rest}
                schema={{ ...itemSchema, properties, required: [] }}
                onChange={(next) =>
                  update({
                    id,
                    text,
                    ...(chapter !== undefined ? { chapter } : {}),
                    ...next,
                  })
                }
              />
            );
          }}
        />
      )}
      {!values.length && <p className="muted text-sm">Még nincs megadva.</p>}
      {field === "rubric" ? (
        // The narrow table cells keep plain, always open text fields.
        <FormattedTextContext.Provider value={plainText}>
          <InlineEditContext.Provider value={false}>
            <RubricTable
              rows={values}
              columns={columns}
              actions={rowActions}
              cell={(row, key, i) => {
                const scope = (k: string) =>
                  key === "details"
                    ? !["criterion", "description"].includes(k)
                    : k === key;
                const properties = Object.fromEntries(
                  Object.entries(itemSchema.properties ?? {}).filter(([k]) =>
                    scope(k),
                  ),
                );
                const part = Object.fromEntries(
                  Object.entries(row).filter(([k]) => scope(k)),
                );
                return (
                  <SchemaField
                    {...props}
                    field=""
                    schema={{
                      ...itemSchema,
                      properties,
                      required: (itemSchema.required ?? []).filter(scope),
                    }}
                    value={part}
                    label={columns.find((c) => c.key === key)!.label}
                    onChange={(next) =>
                      onChange(
                        values.map((old, j) =>
                          j === i
                            ? {
                                ...Object.fromEntries(
                                  Object.entries(old).filter(
                                    ([k]) => !scope(k),
                                  ),
                                ),
                                ...next,
                              }
                            : old,
                        ),
                      )
                    }
                  />
                );
              }}
            />
          </InlineEditContext.Provider>
        </FormattedTextContext.Provider>
      ) : isGoalList && itemSchema.properties?.text ? (
        <ol className="outcome-list" aria-label={label}>
          {values.map((row, i) => {
            const setRow = (next: any) =>
              onChange(values.map((old, index) => (index === i ? next : old)));
            const key = "supports";
            const { text, chapter, supports, ...details } = row;
            const fields = Object.fromEntries(
              Object.entries(itemSchema.properties).filter(
                ([name]) => !["text", "chapter", "supports"].includes(name),
              ),
            );
            return (
              <li key={row.id ?? i} className="outcome-item">
                <ChapterTitle goals={values} index={i} />
                <ChapterField
                  goal={row}
                  goals={values}
                  disabled={disabled}
                  onChange={setRow}
                />
                <div className="outcome-head">
                  <div className="min-w-0 flex-1">
                    <InlineEdit
                      hideLabel
                      label={`Tanulási eredmény ${i + 1}`}
                      value={row.text}
                      disabled={disabled}
                      onChange={(text) => setRow({ ...row, text })}
                    >
                      <Textarea
                        aria-label={`Tanulási eredmény ${i + 1}`}
                        className="min-h-0"
                        rows={2}
                        value={row.text ?? ""}
                        disabled={disabled}
                        onChange={(event) =>
                          setRow({ ...row, text: event.target.value })
                        }
                      />
                    </InlineEdit>
                  </div>
                  {rowActions(i)}
                </div>
                <SchemaField
                  {...props}
                  field={key}
                  schema={itemSchema.properties[key]}
                  label={
                    fieldLabel(key, itemSchema.properties[key]) + " " + (i + 1)
                  }
                  hideLabel
                  value={row[key]}
                  required={itemSchema.required?.includes(key)}
                  onChange={(next) => setRow({ ...row, [key]: next })}
                />
                <details>
                  <summary>Részletek</summary>
                  <SchemaField
                    {...props}
                    field=""
                    schema={{
                      ...itemSchema,
                      properties: fields,
                      required: ["id"],
                    }}
                    label={label + " " + (i + 1)}
                    value={details}
                    onChange={(next) =>
                      setRow({
                        ...next,
                        text,
                        ...(chapter !== undefined ? { chapter } : {}),
                        ...(supports !== undefined ? { supports } : {}),
                      })
                    }
                  />
                </details>
              </li>
            );
          })}
        </ol>
      ) : (
        values.map((v, i) => (
          <div className="array-item" key={i}>
            {rowActions(i)}
            <SchemaField
              {...props}
              schema={schema.items ?? { type: "string" }}
              value={v}
              label={label + " " + (i + 1)}
              field={field}
              onChange={(next) =>
                onChange(values.map((old, j) => (j === i ? next : old)))
              }
            />
          </div>
        ))
      )}
      <Button
        type="button"
        disabled={disabled}
        variant={"outline"}
        size={"sm"}
        onClick={add}
      >
        <Plus size={16} />
        Hozzáadás
      </Button>
    </fieldset>
  );
}
function ObjectField(props: Props) {
  const {
    schema: s,
    defs,
    value,
    onChange,
    choices,
    label,
    stages,
    disabled,
  } = props;
  const values = value ?? {};
  const properties = s.properties ?? {};
  const [keyName, setKeyName] = useState("");
  const known = Object.keys(properties);
  const existing = Object.keys(values);
  const optional = known.filter((k) => !Object.hasOwn(values, k));
  const dictionary =
    !known.length && Object.keys(s.patternProperties ?? {}).length > 0;
  const childSchema = (key: string) =>
    properties[key] ??
    Object.entries(s.patternProperties ?? {}).find(([p]) =>
      new RegExp(p).test(key),
    )?.[1] ??
    (typeof s.additionalProperties === "object"
      ? s.additionalProperties
      : { type: "string" });
  return (
    <fieldset className="form-object">
      <legend>{label}</legend>
      {existing.map((key) => (
        <div className="object-property" key={key}>
          {props.originEntity &&
            !["id", "type", "source", "provenance"].includes(key) && (
              <Provenance compact entity={props.originEntity} field={key} />
            )}
          {key.startsWith("x-") && !Object.hasOwn(properties, key) ? (
            <ExtensionField
              label={key}
              value={values[key]}
              onChange={(v) => onChange({ ...values, [key]: v })}
            />
          ) : (
            <SchemaField
              schema={childSchema(key)}
              defs={defs}
              value={values[key]}
              label={fieldLabel(key, properties[key])}
              field={key}
              choices={choices}
              supportChoices={props.supportChoices}
              outcomeIds={props.outcomeIds}
              stages={stages}
              required={s.required?.includes(key)}
              disabled={disabled}
              onChange={(v) => onChange({ ...values, [key]: v })}
            />
          )}{" "}
          {!s.required?.includes(key) && (
            <button
              type="button"
              className="text-link text-xs"
              aria-label={`${fieldLabel(key, properties[key])} mező eltávolítása`}
              disabled={disabled}
              onClick={() => {
                const next = { ...values };
                delete next[key];
                onChange(next);
              }}
            >
              Mező eltávolítása
            </button>
          )}
        </div>
      ))}
      {!disabled && optional.length > 0 && (
        <div
          className="add-field"
          role="group"
          aria-label={label + " üres mezői"}
        >
          <span className="muted text-xs">Üres mezők:</span>
          {optional.map((key) => (
            <Button
              key={key}
              variant={"outline"}
              size={"sm"}
              type="button"
              onClick={() =>
                onChange({ ...values, [key]: newValue(properties[key], defs) })
              }
            >
              <Plus size={14} aria-hidden />
              {fieldLabel(key, properties[key])}
            </Button>
          ))}
        </div>
      )}
      {!disabled && dictionary && (
        <div className="add-field">
          <Field className="field">
            <span>Új bejegyzés kulcsa</span>
            <Input
              value={keyName}
              onChange={(e) => setKeyName(e.target.value)}
            />
          </Field>
          <Button
            type="button"
            variant={"outline"}
            size={"sm"}
            disabled={!keyName || existing.includes(keyName)}
            onClick={() => {
              onChange({
                ...values,
                [keyName]: newValue(childSchema(keyName), defs),
              });
              setKeyName("");
            }}
          >
            Bejegyzés felvétele
          </Button>
        </div>
      )}
    </fieldset>
  );
}
function ExtensionField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: any;
  onChange: (v: any) => void;
}) {
  const [text, setText] = useState(JSON.stringify(value, null, 2));
  const [error, setError] = useState("");
  return (
    <Field className="field">
      <span>{label} · kiterjesztés</span>
      <Textarea
        value={text}
        onChange={(e) => {
          setText(e.target.value);
          try {
            onChange(JSON.parse(e.target.value));
            setError("");
          } catch {
            setError("Érvényes JSON szükséges.");
          }
        }}
      />
      {error && <span role="alert">{error}</span>}
    </Field>
  );
}
