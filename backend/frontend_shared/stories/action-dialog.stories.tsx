import { useState } from "react";
import preview, { describe } from "../.storybook/preview";
import ActionDialogExample from "../examples/components/action-dialog";
import { ActionDialog, Button, ReasonField } from "../src";

function Demo({ trigger, pending, error }: { trigger: string; pending?: boolean; error?: string }) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const change = (next: boolean) => {
    setOpen(next);
    if (!next) setReason("");
  };
  return (
    <>
      <Button variant="outline" onClick={() => setOpen(true)}>
        {trigger}
      </Button>
      <ActionDialog
        open={open}
        onOpenChange={change}
        title="Törlöd a modult?"
        description="A foglalkozásai is törlődnek."
        confirmLabel="Törlés"
        variant="destructive"
        confirmDisabled={!reason.trim()}
        dirty={reason !== ""}
        pending={pending}
        error={error}
        onConfirm={() => change(false)}
      >
        <ReasonField value={reason} onChange={setReason} />
      </ActionDialog>
    </>
  );
}

const meta = preview.meta({
  title: "02 Komponensek/Felugró felületek/ActionDialog",
  id: "visszajelzés-actiondialog",
  component: ActionDialog,
  subcomponents: { ReasonField },
  parameters: describe("action-dialog"),
});

export const Example = meta.story({ name: "Modul törlése indoklással", render: () => <ActionDialogExample /> });
/** Megnyitva, kitöltetlen indoklással: a törlés még nem indítható. */
export const Open = meta.story({
  name: "Nyitva",
  tags: ["!autodocs"],
  render: () => (
    <ActionDialog
      open
      onOpenChange={() => {}}
      title="Törlöd a modult?"
      description="A foglalkozásai is törlődnek."
      confirmLabel="Törlés"
      variant="destructive"
      confirmDisabled
      onConfirm={() => {}}
    >
      <ReasonField value="" onChange={() => {}} />
    </ActionDialog>
  ),
});
/** Küldés közben minden tiltott, és az ablak nem zárható be. */
export const Pending = meta.story({
  name: "Folyamatban",
  render: () => <Demo trigger="Megnyitás küldés közben" pending />,
});
/** Az ablak nyitva marad, a beírt adat megvan, és a hiba megmondja a teendőt. */
export const Failure = meta.story({
  name: "Sikertelen művelet",
  render: () => (
    <Demo trigger="Megnyitás hibával" error="Nem sikerült törölni. Ellenőrizd a kapcsolatot, és próbáld újra." />
  ),
});
/** Írj be valamit, és nyomj Escape-et: az ablak rákérdez, mielőtt a szöveg elveszne. */
export const Dirty = meta.story({
  name: "Beírt adat védelme",
  render: () => <Demo trigger="Megnyitás és kitöltés" />,
});
