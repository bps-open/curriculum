import { useState } from "react";
import { useLabels, DateTimeField, Field, FieldRow } from "../../src";

export default function DateTimeFieldExample() {
  const en = useLabels().language === "en";
  const [start, setStart] = useState("2027-01-14T18:00");
  const [day, setDay] = useState("");
  return (
    <FieldRow>
      <Field label={en ? "Start" : "Kezdés"}>
        <DateTimeField value={start} onChange={setStart} />
      </Field>
      <Field label={en ? "Deadline" : "Határidő"} optional>
        <DateTimeField withTime={false} value={day} onChange={setDay} />
      </Field>
    </FieldRow>
  );
}
