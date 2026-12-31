import { useEffect, useRef, useState } from "react";
import { Trash2 } from "lucide-react";
import {
  useLabels,
  useToast,
  ActionDialog,
  Button,
  EmptyState,
  Field,
  List,
  ListRow,
  Select,
  ToastProvider,
} from "../../src";

function Modules() {
  const en = useLabels().language === "en";
  const toast = useToast();
  const all = [
    { id: 1, name: en ? "Example Emotions" : "Test Érzelmek", sessions: 6 },
    { id: 2, name: en ? "Example Movement" : "Test Mozgás", sessions: 8 },
    { id: 3, name: en ? "Example Decisions" : "Test Döntések", sessions: 4 },
  ];
  const [modules, setModules] = useState(all);
  const [chosen, setChosen] = useState<(typeof all)[number] | null>(null);
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [next, setNext] = useState("ok");

  // The dialog opens without a trigger, so the application gives the keyboard back:
  // to the button that opened it, or to the list's title when that row is gone.
  const title = useRef<HTMLHeadingElement>(null);
  const opener = useRef<HTMLElement | null>(null);
  useEffect(() => {
    if (open || !opener.current) return;
    const timer = setTimeout(() => {
      (opener.current?.isConnected ? opener.current : title.current)?.focus();
    });
    return () => clearTimeout(timer);
  }, [open]);

  async function remove() {
    if (!chosen) return;
    setPending(true);
    setError("");
    await new Promise((resolve) => setTimeout(resolve, 700));
    setPending(false);
    if (next === "fail") {
      setNext("ok");
      setError(en ? "Unable to delete the module. Try again." : "Nem sikerült törölni a modult. Próbáld újra.");
      return;
    }
    setModules(modules.filter(({ id }) => id !== chosen.id));
    setOpen(false);
    toast({ message: en ? `${chosen.name} deleted` : `Töröltük: ${chosen.name}` });
  }

  return (
    <div className="flex flex-col gap-4">
      <h3 ref={title} tabIndex={-1} className="font-semibold outline-none">
        {en ? "Modules" : "Modulok"} <span className="font-normal text-muted-foreground">{modules.length}</span>
      </h3>
      {modules.length > 0 ? (
        <List>
          {modules.map((module) => (
            <ListRow
              key={module.id}
              title={module.name}
              meta={en ? `${module.sessions} sessions` : `${module.sessions} foglalkozás`}
              aside={
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={en ? `Delete ${module.name}…` : `Törlés: ${module.name}…`}
                  onClick={(event) => {
                    opener.current = event.currentTarget;
                    setChosen(module);
                    setError("");
                    setOpen(true);
                  }}
                >
                  <Trash2 aria-hidden />
                </Button>
              }
            />
          ))}
        </List>
      ) : (
        <EmptyState
          message={en ? "There are no modules left." : "Nincs több modul."}
          action={
            <Button variant="outline" onClick={() => setModules(all)}>
              {en ? "Start again" : "Újrakezdem"}
            </Button>
          }
        />
      )}
      <Field label={en ? "Try it out: the next deletion" : "Kipróbálás: a következő törlés"} className="max-w-xs">
        <Select value={next} onChange={(event) => setNext(event.target.value)}>
          <option value="ok">{en ? "Succeeds" : "Sikerül"}</option>
          <option value="fail">{en ? "Fails" : "Nem sikerül"}</option>
        </Select>
      </Field>
      <ActionDialog
        open={open}
        onOpenChange={setOpen}
        title={en ? `Delete ${chosen?.name}?` : `Törlöd ezt a modult: ${chosen?.name}?`}
        description={
          en
            ? "Its sessions will be deleted too. This cannot be undone."
            : "A foglalkozásai is törlődnek. Ezt nem lehet visszavonni."
        }
        confirmLabel={en ? "Delete module" : "Modul törlése"}
        variant="destructive"
        pending={pending}
        error={error}
        onConfirm={() => void remove()}
      >
        {null}
      </ActionDialog>
    </div>
  );
}

export default function ConfirmDeleteExample() {
  // Once, at the application's root.
  return (
    <ToastProvider>
      <Modules />
    </ToastProvider>
  );
}
