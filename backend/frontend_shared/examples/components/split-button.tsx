import { useState } from "react";
import { DropdownMenuItem, SplitButton, useLabels } from "../../src";

export default function SplitButtonExample() {
  const en = useLabels().language === "en";
  const [message, setMessage] = useState("");
  const actions = en
    ? { main: "Send", later: "Send later…", copy: "Send me a copy" }
    : { main: "Küldés", later: "Küldés később…", copy: "Másolat küldése nekem" };
  const menu = [actions.later, actions.copy].map((label) => (
    <DropdownMenuItem key={label} onSelect={() => setMessage(label)}>
      {label}
    </DropdownMenuItem>
  ));
  return (
    <div className="flex flex-col items-start gap-4">
      <SplitButton onClick={() => setMessage(actions.main)} menu={menu}>
        {actions.main}
      </SplitButton>
      <SplitButton disabled menu={menu}>
        {en ? "Sent" : "Elküldve"}
      </SplitButton>
      <p role="status" className="text-sm text-muted-foreground">{message}</p>
    </div>
  );
}
