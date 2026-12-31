import { useState } from "react";
import { useLabels, Badge, Button, Card, Field, Input, Slider } from "../../src";

export default function LanguageExample() {
  const { language } = useLabels();
  const en = language === "en";
  const [width, setWidth] = useState([288]);
  const pairs = en
    ? [
        ["The save operation was unsuccessful.", "Unable to save. Try again."],
        ["Are you sure?", "Delete the module?"],
        ["OK", "Delete module"],
        ["No data", "There are no modules yet."],
        ["The form has been submitted by the user.", "You sent the form."],
      ]
    : [
        ["A mentési művelet végrehajtása sikertelen volt.", "Nem sikerült menteni. Próbáld újra."],
        ["Biztosan folytatja?", "Törlöd a modult?"],
        ["OK", "Modul törlése"],
        ["Nincs adat", "Még nincs modul."],
        ["Az űrlap beküldésre került.", "Elküldted az űrlapot."],
      ];
  const date = new Date(2027, 0, 14, 18, 0);
  const formats: [string, string][] = [
    [en ? "Date" : "Dátum", date.toLocaleDateString(language, { dateStyle: "long" })],
    [en ? "Time" : "Idő", date.toLocaleTimeString(language, { timeStyle: "short" })],
    [en ? "Number" : "Szám", (12345.6).toLocaleString(language)],
  ];
  return (
    <div className="flex flex-col gap-10">
      <section className="flex flex-col gap-3">
        <h3 className="font-semibold">{en ? "Say it plainly" : "Írd úgy, ahogy mondanád"}</h3>
        <ul className="divide-y border-y">
          {pairs.map(([bad, good]) => (
            <li key={good} className="grid gap-x-6 gap-y-1 py-3 sm:grid-cols-2">
              <span className="text-muted-foreground">
                <span className="text-sm">{en ? "Not this: " : "Ne így: "}</span>
                <s>{bad}</s>
              </span>
              <span>
                <span className="text-sm text-muted-foreground">{en ? "But this: " : "Hanem így: "}</span>
                {good}
              </span>
            </li>
          ))}
        </ul>
      </section>
      <section className="flex flex-col gap-4">
        <h3 className="font-semibold">{en ? "Long words, narrow space" : "Hosszú szavak, szűk hely"}</h3>
        <Field label={en ? "Width" : "Szélesség"} labelSuffix={`${width[0]} px`} className="max-w-xs">
          <Slider min={200} max={480} step={8} value={width} onValueChange={setWidth} />
        </Field>
        <div className="max-w-full" style={{ width: width[0] }}>
          <Card className="flex flex-col items-start gap-4 [overflow-wrap:anywhere]">
            <Badge>{en ? "Interdisciplinary" : "Természettudományos"}</Badge>
            <h4 className="text-lg font-semibold">
              {en
                ? "Example Self-knowledge, relationships and responsibility"
                : "Test Önismeret, kapcsolatok és közösségi felelősségvállalás"}
            </h4>
            <Field label={en ? "Participating micro-schools" : "Részt vevő mikroiskolák megnevezése"} className="w-full">
              <Input />
            </Field>
            <Button className="h-auto min-h-[var(--button-h)] w-full whitespace-normal py-2">
              {en ? "Apply for the project week" : "Jelentkezés a tavaszi projekthétre"}
            </Button>
          </Card>
        </div>
      </section>
      <section className="flex flex-col gap-3">
        <h3 className="font-semibold">{en ? "Dates and numbers" : "Dátum és szám"}</h3>
        <dl className="grid max-w-md grid-cols-[8rem_minmax(0,1fr)] gap-y-2">
          {formats.map(([name, value]) => (
            <div key={name} className="contents">
              <dt className="text-muted-foreground">{name}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
      </section>
    </div>
  );
}
