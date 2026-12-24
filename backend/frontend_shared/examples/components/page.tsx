import { useState } from "react";
import { Button, List, ListRow, Page } from "../../src";

const tasks = [
  { title: "Test Kutatási terv", done: false },
  { title: "Test Tanulási napló", done: false },
  { title: "Test Bemutató", done: true },
];

export default function PageExample() {
  const [list, setList] = useState("open");
  const [search, setSearch] = useState("");
  const inList = (id: string) => tasks.filter(({ done }) => done === (id === "done"));
  const rows = inList(list).filter(({ title }) => title.toLowerCase().includes(search.toLowerCase()));
  return (
    <Page type="list" className="p-[var(--screen-padding)]">
      <Page.Header
        title="Feladatok"
        count={tasks.length}
        meta={["Test Kék csapat", "9. évfolyam"]}
        actions={[{ label: "Exportálás", onSelect: () => {} }]}
        primary={<Button>Új feladat</Button>}
      />
      <Page.Toolbar
        lists={[
          { id: "open", label: "Nyitott", count: inList("open").length },
          { id: "done", label: "Kész", count: inList("done").length },
        ]}
        list={list}
        onListChange={setList}
        search={search}
        onSearchChange={setSearch}
      />
      <Page.Body>
        <List>
          {rows.map(({ title }) => (
            <ListRow key={title} title={title} />
          ))}
        </List>
      </Page.Body>
    </Page>
  );
}
