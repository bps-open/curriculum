import { useState } from "react";
import { DateTimeField, Field, FieldRow } from "../../src";

export default function DateTimeFieldExample() {
  const [start, setStart] = useState("2027-01-14T18:00");
  const [day, setDay] = useState("");
  return (
    <FieldRow>
      <Field label="Kezdés">
        <DateTimeField value={start} onChange={setStart} />
      </Field>
      <Field label="Határidő" optional>
        <DateTimeField withTime={false} value={day} onChange={setDay} />
      </Field>
    </FieldRow>
  );
}
