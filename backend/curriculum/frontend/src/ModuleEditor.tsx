import {
  Button,
  Field,
  Input,
  SearchSelect,
  Tabs,
  TabsList,
  TabsTrigger,
  Textarea,
} from "@bps/ui/react";
import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import type { Choice } from "./SchemaForm";

/** `flush` saves what is still being typed; false when it could not. */
export type EditorState = { busy: boolean; flush: () => Promise<boolean> };
export const idle: EditorState = { busy: false, flush: async () => true };
type Slot =
  string | { placeholder: true; sessionLabel?: string; note?: string };

/** Someone else's save can move the slots, so only an empty place is filled. */
function fillSlot(slots: Slot[], index: number | null, id: string) {
  if (index !== null && typeof slots[index] === "object") slots[index] = id;
  else slots.push(id);
}
export function ModuleEditor({
  unit,
  flush,
  disabled,
  choices,
  onChange,
  onActiveChange,
  reload,
  form,
  renderLesson,
  renderNewLesson,
}: {
  unit: any;
  /** Saves the module itself. */
  flush: () => Promise<boolean>;
  disabled: boolean;
  choices: Choice[];
  onChange: (value: any) => void;
  onActiveChange: (active: boolean) => void;
  reload: () => Promise<any>;
  form: ReactNode;
  renderLesson: (
    id: string,
    close: () => void,
    state: (value: EditorState) => void,
  ) => ReactNode;
  renderNewLesson: (
    created: (entity: any) => Promise<void>,
    cancel: () => void,
  ) => ReactNode;
}) {
  const [view, setView] = useState<"module" | "lessons">("module");
  const [selected, setSelected] = useState<number | null>(null);
  const [lessonState, setLessonState] = useState(idle);
  const [switching, setSwitching] = useState(false);
  const [addingAt, setAddingAt] = useState<number | null>(null);
  const [creating, setCreating] = useState(false);
  const [notice, setNotice] = useState("");
  const detail = useRef<HTMLElement>(null);
  const slots: Slot[] = unit.lessons ?? [];
  const active = selected !== null || creating;
  const waiting = disabled || switching || lessonState.busy;
  const locked = disabled || switching || active;
  useEffect(() => {
    onActiveChange(active);
    return () => onActiveChange(false);
  }, [active, onActiveChange]);
  useEffect(() => {
    if (!active) return;
    detail.current?.focus({ preventScroll: true });
    detail.current?.scrollIntoView({ block: "nearest" });
  }, [active, selected]);

  /** The next view opens only when nothing of this one is unsaved. */
  async function switchTo(open: () => void) {
    setSwitching(true);
    try {
      if (selected === null) {
        if (!(await flush())) {
          setNotice(
            "A modul módosításai még nincsenek elmentve. Előbb oldd meg, amit a mentési sáv jelez.",
          );
          return;
        }
      } else if (
        !(await lessonState.flush()) &&
        !window.confirm(
          "A foglalkozás módosításait nem sikerült elmenteni. Eldobod őket?",
        )
      )
        return;
      setNotice("");
      open();
    } finally {
      setSwitching(false);
    }
  }
  function select(index: number) {
    if (waiting || selected === index) return;
    void switchTo(() => setSelected(index));
  }
  const closeLesson = () => void switchTo(() => setSelected(null));
  function changeSlots(next: Slot[]) {
    const removed = new Set(
      slots.filter((slot) => typeof slot === "string" && !next.includes(slot)),
    );
    const updated = { ...unit, lessons: next };
    if (removed.size && unit.sections)
      updated.sections = unit.sections.map((section: any) => ({
        ...section,
        lessons: section.lessons.filter((id: string) => !removed.has(id)),
      }));
    onChange(updated);
    setNotice("");
  }
  function updatePlaceholder(
    index: number,
    field: "sessionLabel" | "note",
    value: string,
  ) {
    changeSlots(
      slots.map((slot, i) => {
        if (i !== index || typeof slot === "string") return slot;
        const next = { ...slot };
        if (value) next[field] = value;
        else delete next[field];
        return next;
      }),
    );
  }
  function move(index: number, direction: number) {
    const next = [...slots];
    [next[index], next[index + direction]] = [
      next[index + direction],
      next[index],
    ];
    changeSlots(next);
  }
  function attach(id: string) {
    if (addingAt === null) return;
    const next = [...slots];
    fillSlot(next, addingAt, id);
    changeSlots(next);
    setAddingAt(null);
  }
  async function created(entity: any) {
    const fresh = await reload();
    const next = [...(fresh.lessons ?? [])];
    fillSlot(next, addingAt, entity.id);
    onChange({ ...fresh, lessons: next });
    setCreating(false);
    setAddingAt(null);
    setNotice("A foglalkozás létrejött, és bekerült a modulba.");
  }
  const selectedSlot = selected === null ? undefined : slots[selected];
  const available = choices.filter(
    (c) => c.type === "lesson" && !slots.includes(c.id),
  );
  return (
    <section className="module-editor" aria-label="Modul munkafelülete">
      <Tabs
        value={view}
        onValueChange={(next) => {
          if (next === "lessons") setView("lessons");
          else if (selected === null) setView("module");
          else
            void switchTo(() => {
              setSelected(null);
              setView("module");
            });
        }}
      >
        <TabsList aria-label="Modulszerkesztő nézetei">
          <TabsTrigger
            value="module"
            disabled={waiting || creating}
          >
            Moduladatlap
          </TabsTrigger>
          <TabsTrigger value="lessons" disabled={disabled || creating}>
            Foglalkozások ({slots.length})
          </TabsTrigger>
        </TabsList>
      </Tabs>
      {notice && (
        <p role="status" className="muted">
          {notice}
        </p>
      )}
      {view === "module" ? (
        form
      ) : (
        <div className="module-lesson-workspace">
          <section
            className="module-lesson-list"
            aria-label="Rendezhető foglalkozáslista"
          >
            <h2>Foglalkozások sorrendje</h2>
            <p className="muted text-sm">
              A sorrendet a fel és le gombokkal módosíthatod. Az alkalmak
              eredeti jelölése megmarad.
            </p>
            {!slots.length && <p>Még nincs foglalkozás a modulban.</p>}
            <ol>
              {slots.map((slot, index) => {
                const name =
                  typeof slot === "string"
                    ? (choices.find((c) => c.type === "lesson" && c.id === slot)
                        ?.name ?? slot)
                    : "Üres foglalkozáshely";
                return (
                  <li key={index} data-selected={selected === index}>
                    <div className="module-lesson-row">
                      <span className="module-slot-number">{index + 1}.</span>
                      {typeof slot === "string" ? (
                        <Button
                          type="button"
                          variant="ghost"
                          className="module-lesson-name"
                          aria-pressed={selected === index}
                          disabled={waiting || creating}
                          onClick={() => select(index)}
                        >
                          {name}
                        </Button>
                      ) : (
                        <strong>
                          {name}
                          {slot.sessionLabel ? ` · ${slot.sessionLabel}` : ""}
                        </strong>
                      )}
                    </div>
                    {typeof slot !== "string" && (
                      <>
                        <Field className="field">
                          <span>Alkalom jelölése · {index + 1}. hely</span>
                          <Input
                            value={slot.sessionLabel ?? ""}
                            disabled={locked}
                            onChange={(e) =>
                              updatePlaceholder(
                                index,
                                "sessionLabel",
                                e.target.value,
                              )
                            }
                          />
                        </Field>
                        <Field className="field">
                          <span>Megjegyzés · {index + 1}. hely</span>
                          <Textarea
                            rows={2}
                            value={slot.note ?? ""}
                            disabled={locked}
                            onChange={(e) =>
                              updatePlaceholder(index, "note", e.target.value)
                            }
                          />
                        </Field>
                      </>
                    )}
                    <div className="actions">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        aria-label={`${name} fel · ${index + 1}. hely`}
                        title="Feljebb"
                        disabled={locked || index === 0}
                        onClick={() => move(index, -1)}
                      >
                        <ArrowUp size={14} />
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        aria-label={`${name} le · ${index + 1}. hely`}
                        title="Lejjebb"
                        disabled={locked || index === slots.length - 1}
                        onClick={() => move(index, 1)}
                      >
                        <ArrowDown size={14} />
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        aria-label={`${name} levétele · ${index + 1}. hely`}
                        title="Levétel a modulról"
                        disabled={locked}
                        onClick={() =>
                          changeSlots(slots.filter((_, i) => i !== index))
                        }
                      >
                        <Trash2 size={14} />
                      </Button>
                      {typeof slot !== "string" && (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          disabled={locked}
                          onClick={() => setAddingAt(index)}
                        >
                          Foglalkozás hozzárendelése
                        </Button>
                      )}
                    </div>
                  </li>
                );
              })}
            </ol>
            <div className="actions">
              <Button
                type="button"
                variant="outline"
                disabled={locked}
                onClick={() => setAddingAt(slots.length)}
              >
                <Plus size={16} />
                Foglalkozás hozzáadása
              </Button>
              <Button
                type="button"
                variant="outline"
                disabled={locked}
                onClick={() => changeSlots([...slots, { placeholder: true }])}
              >
                Üres hely hozzáadása
              </Button>
            </div>
            {addingAt !== null && !creating && (
              <section
                className="section"
                aria-label="Foglalkozás hozzárendelése"
              >
                <h3>
                  {addingAt < slots.length
                    ? "Üres hely kitöltése"
                    : "Foglalkozás hozzáadása"}
                </h3>
                <SearchSelect
                  label="Meglévő foglalkozás"
                  value={null}
                  disabled={locked}
                  options={available.map((c) => ({
                    value: c.id,
                    label: c.name,
                  }))}
                  onValueChange={(id) => {
                    if (id) attach(id);
                  }}
                />
                <div className="actions">
                  <Button
                    type="button"
                    variant="outline"
                    disabled={locked}
                    onClick={() => void switchTo(() => setCreating(true))}
                  >
                    Új foglalkozás létrehozása
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    disabled={locked}
                    onClick={() => setAddingAt(null)}
                  >
                    Mégse
                  </Button>
                </div>
              </section>
            )}
          </section>
          <section
            className="module-lesson-detail"
            aria-label="Foglalkozásrészletező"
            ref={detail}
            tabIndex={-1}
          >
            {creating ? (
              renderNewLesson(created, () => {
                setCreating(false);
                setAddingAt(null);
              })
            ) : typeof selectedSlot === "string" ? (
              <div key={selectedSlot}>
                {renderLesson(selectedSlot, closeLesson, setLessonState)}
              </div>
            ) : (
              <>
                <h2>Foglalkozásrészletező</h2>
                <p className="muted">
                  Válassz egy foglalkozást a listából. Itt szerkesztheted a
                  leírását, fókuszát, tanulási helyzetét és további részleteit.
                </p>
              </>
            )}
          </section>
        </div>
      )}
    </section>
  );
}
