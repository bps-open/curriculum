import { useState } from "react";
import { useLabels, Button, List, ListRow, Page } from "../../src";

export default function PageExample() {
  const en = useLabels().language === "en";
  const tasks = [
    { title: en ? "Example Research plan" : "Test Kutatási terv", done: false },
    { title: en ? "Example Learning journal" : "Test Tanulási napló", done: false },
    { title: en ? "Example Presentation" : "Test Bemutató", done: true },
  ];

  const [list, setList] = useState("open");
  const [search, setSearch] = useState("");
  const inList = (id: string) => tasks.filter(({ done }) => done === (id === "done"));
  const rows = inList(list).filter(({ title }) =>
    title.toLowerCase().includes(search.toLowerCase()),
  );
  return (
    <Page type="list" className="p-[var(--screen-padding)]">
      <Page.Header
        title={en ? "Assignments" : "Feladatok"}
        count={tasks.length}
        meta={[en ? "Example Blue team" : "Test Kék csapat", en ? "Grade 9" : "9. évfolyam"]}
        actions={[{ label: en ? "Export" : "Exportálás", onSelect: () => {} }]}
        primary={<Button>{en ? "New assignment" : "Új feladat"}</Button>}
      />
      <Page.Toolbar
        lists={[
          { id: "open", label: en ? "Open" : "Nyitott", count: inList("open").length },
          { id: "done", label: en ? "Done" : "Kész", count: inList("done").length },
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
