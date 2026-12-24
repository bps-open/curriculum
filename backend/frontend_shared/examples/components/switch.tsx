import { useState } from "react";
import { Switch } from "../../src";

export default function SwitchExample() {
  const [compact, setCompact] = useState(true);
  return <Switch label="Tömör nézet" checked={compact} onCheckedChange={setCompact} />;
}
