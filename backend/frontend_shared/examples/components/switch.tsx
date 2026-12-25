import { useState } from "react";
import { useLabels, Switch } from "../../src";

export default function SwitchExample() {
  const en = useLabels().language === "en";
  const [compact, setCompact] = useState(true);
  return (
    <Switch
      label={en ? "Compact view" : "Tömör nézet"}
      checked={compact}
      onCheckedChange={setCompact}
    />
  );
}
