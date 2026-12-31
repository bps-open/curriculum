import { useState } from "react";
import { useLabels, Field, Textarea } from "../../src";

const limit = 200;

export default function TextareaExample() {
  const en = useLabels().language === "en";
  const [text, setText] = useState("");
  return (
    <Field
      label={en ? "Description" : "Leírás"}
      help={en ? `${text.length} of ${limit} characters` : `${limit} karakterből ${text.length}`}
      error={
        text.length > limit
          ? en
            ? `Shorten it by ${text.length - limit} characters.`
            : `Rövidítsd ${text.length - limit} karakterrel.`
          : undefined
      }
    >
      <Textarea
        rows={4}
        value={text}
        placeholder={en ? "What is the assignment?" : "Mi a feladat?"}
        onChange={(event) => setText(event.target.value)}
      />
    </Field>
  );
}
