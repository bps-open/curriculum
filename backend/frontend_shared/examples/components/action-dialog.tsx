import { useState } from "react";
import { useLabels, ActionDialog, Button, ReasonField } from "../../src";

export default function ActionDialogExample() {
  const en = useLabels().language === "en";
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const change = (next: boolean) => {
    setOpen(next);
    if (!next) setReason("");
  };
  return (
    <>
      <Button variant="outline" onClick={() => setOpen(true)}>
        {en ? "Delete module…" : "Modul törlése…"}
      </Button>
      <ActionDialog
        open={open}
        onOpenChange={change}
        title={en ? "Delete this module?" : "Törlöd a modult?"}
        description={en ? "Its sessions will also be deleted." : "A foglalkozásai is törlődnek."}
        confirmLabel={en ? "Delete" : "Törlés"}
        variant="destructive"
        confirmDisabled={!reason.trim()}
        dirty={reason !== ""}
        onConfirm={() => change(false)}
      >
        <ReasonField value={reason} onChange={setReason} />
      </ActionDialog>
    </>
  );
}
