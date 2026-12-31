import { useRef, useState } from "react";
import preview, { describe } from "../.storybook/preview";
import ListEditorExample from "../examples/components/list-editor";
import { ListEditor, type ListEditorEntry, type ListEditorItem } from "../src";

function Steps({ initial }: { initial: ListEditorEntry<ListEditorItem>[] }) {
  const counter = useRef(0);
  const [rows, setRows] = useState(initial);
  return (
    <ListEditor
      label="Lépések"
      value={rows}
      onChange={setRows}
      addLabel="Új lépés"
      createItem={() => ({ id: `new-${++counter.current}`, title: "" })}
    />
  );
}

const meta = preview.meta({
  title: "02 Komponensek/Szerkesztők és média/ListEditor",
  id: "tartalom-listeditor",
  component: ListEditor,
  parameters: describe("list-editor"),
});

export const Example = meta.story({ name: "Feladatlista és fejezetes célok", render: () => <ListEditorExample /> });
/** Az első tétel is a lista alján lévő gombbal kezdődik. */
export const Empty = meta.story({ name: "Üres lista", render: () => <Steps initial={[]} /> });
/** A cím több sorba törik, a fogantyú és a menü a helyén marad. */
export const LongTitles = meta.story({
  name: "Hosszú tételek keskeny helyen",
  render: () => (
    <div className="max-w-80">
      <Steps
        initial={[
          { id: "a", title: "Egyeztessétek a kirándulás időpontját a másik mikroiskola csapatával" },
          { id: "b", title: "Írjátok össze a közösen használt eszközöket" },
        ]}
      />
    </div>
  ),
});
