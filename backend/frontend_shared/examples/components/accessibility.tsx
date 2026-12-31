import { useState } from "react";
import { Ellipsis } from "lucide-react";
import {
  useLabels,
  Alert,
  AlertTitle,
  Button,
  Checkbox,
  CheckboxField,
  Field,
  Input,
  StatusBadge,
  Switch,
} from "../../src";

export default function AccessibilityExample() {
  const en = useLabels().language === "en";
  const [gray, setGray] = useState(false);
  const [focused, setFocused] = useState("");
  return (
    <div className="flex flex-col gap-10">
      <section className="flex flex-col gap-4">
        <h3 className="font-semibold">{en ? "Meaning without colour" : "Jelentés szín nélkül"}</h3>
        <Switch label={en ? "Grey scale" : "Szürkeárnyalat"} checked={gray} onCheckedChange={setGray} />
        <div className={`flex flex-col gap-3 ${gray ? "grayscale" : ""}`}>
          <div className="flex flex-wrap gap-3">
            <StatusBadge tone="success">{en ? "Accepted" : "Elfogadva"}</StatusBadge>
            <StatusBadge tone="warning">{en ? "Expired" : "Lejárt"}</StatusBadge>
            <StatusBadge tone="destructive">{en ? "Rejected" : "Elutasítva"}</StatusBadge>
          </div>
          <Alert variant="destructive">
            <AlertTitle>{en ? "Unable to save. Try again." : "Nem sikerült menteni. Próbáld újra."}</AlertTitle>
          </Alert>
        </div>
      </section>
      <section
        className="flex flex-col gap-4"
        onFocus={(event) => {
          const { ariaLabel, textContent, id } = event.target;
          setFocused(ariaLabel || textContent || document.querySelector(`label[for="${id}"]`)?.textContent || event.target.closest("label")?.textContent || "");
        }}
        onBlur={() => setFocused("")}
      >
        <h3 className="font-semibold">
          {en ? "Click into the field, then walk on with Tab" : "Kattints a mezőbe, majd lépkedj Tabbal"}
        </h3>
        <Field label={en ? "Name" : "Név"} className="max-w-sm">
          <Input autoComplete="off" />
        </Field>
        <CheckboxField label={en ? "Show in the public list" : "Megjelenik a nyilvános listában"}>
          <Checkbox />
        </CheckboxField>
        <div className="flex flex-wrap items-center gap-3">
          <Button type="button">{en ? "Save" : "Mentés"}</Button>
          <Button type="button" variant="outline">{en ? "Cancel" : "Mégse"}</Button>
          <Button type="button" variant="ghost" size="icon" aria-label={en ? "More actions" : "További műveletek"}>
            <Ellipsis aria-hidden />
          </Button>
        </div>
        <p className="text-sm text-muted-foreground">
          {en ? "The focus is here: " : "Itt a fókusz: "}
          <strong className="text-foreground">{focused || "–"}</strong>
        </p>
      </section>
    </div>
  );
}
