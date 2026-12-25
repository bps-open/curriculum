import { useLabels, List, ListRow } from "../../src";

export default function ListExample() {
  const en = useLabels().language === "en";
  return (
    <List>
      <ListRow
        title={en ? "Example Learning journal" : "Test Tanulási napló"}
        meta={en ? "Due Friday" : "Határidő: péntek"}
        aside={en ? "Submitted" : "Beadva"}
      />
      <ListRow
        asChild
        title={en ? "Example Research plan" : "Test Kutatási terv"}
        meta={en ? "Due Monday" : "Határidő: hétfő"}
        aside={en ? "Open" : "Nyitott"}
      >
        <a href="#/list" />
      </ListRow>
    </List>
  );
}
