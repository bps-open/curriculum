import { List, ListRow } from "../../src";

export default function ListExample() {
  return (
    <List>
      <ListRow title="Test Tanulási napló" meta="Határidő: péntek" aside="Beadva" />
      <ListRow asChild title="Test Kutatási terv" meta="Határidő: hétfő" aside="Nyitott">
        <a href="#/list" />
      </ListRow>
    </List>
  );
}
