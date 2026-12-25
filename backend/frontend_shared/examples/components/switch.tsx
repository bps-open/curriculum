import { useState } from "react";
import { List, ListRow, Switch, useLabels } from "../../src";

export default function SwitchExample() {
  const en = useLabels().language === "en";
  const [compact, setCompact] = useState(false);
  return (
    <div className="flex flex-col gap-3">
      <Switch
        label={en ? "Compact view" : "Tömör nézet"}
        checked={compact}
        onCheckedChange={setCompact}
      />
      <List data-density={compact ? "compact" : "comfortable"}>
        <ListRow
          className="min-h-[var(--row-h)]"
          title={en ? "Reading journal" : "Olvasónapló"}
          meta={compact ? undefined : en ? "Due Friday" : "Határidő: péntek"}
        />
        <ListRow
          className="min-h-[var(--row-h)]"
          title={en ? "Research plan" : "Kutatási terv"}
          meta={compact ? undefined : en ? "Due Monday" : "Határidő: hétfő"}
        />
      </List>
    </div>
  );
}
