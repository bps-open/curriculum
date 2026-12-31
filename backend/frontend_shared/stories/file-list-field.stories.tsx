import { fn } from "storybook/test";
import preview, { describe } from "../.storybook/preview";
import FileListFieldExample from "../examples/components/file-list-field";
import { FileListField } from "../src";

const report = new File(["Test"], "beszamolo.pdf");
const video = new File(["Test"], "program.mp4");

const meta = preview.meta({
  title: "02 Komponensek/Szerkesztők és média/FileListField",
  id: "űrlap-filelistfield",
  component: FileListField,
  parameters: describe("file-list-field"),
  args: {
    label: "Csatolmányok",
    help: "PDF, JPG vagy PNG, legfeljebb 10 MB.",
    accept: ".pdf,.jpg,.png",
    files: [],
    onChange: fn(),
  },
});

export const Example = meta.story({ name: "Csatolmányok", render: () => <FileListFieldExample /> });
export const Empty = meta.story({ name: "Még nincs fájl" });
/** A hibás fájl a listában marad, hogy látszódjon, melyiket kell cserélni. */
export const Invalid = meta.story({
  name: "Hibás",
  args: { files: [report, video], error: "A program.mp4 nem csatolható. PDF-et, JPG-t vagy PNG-t válassz." },
});
/** A név vége rövidül, a méret és az eltávolítás gomb látszik. */
export const LongName = meta.story({
  name: "Hosszú fájlnév",
  args: { files: [new File(["Test"], "tavaszi-projekthet-reszletes-programja-es-koltsegvetese-vegleges.pdf")] },
  decorators: [(Story) => <div className="max-w-72"><Story /></div>],
});
export const Disabled = meta.story({ name: "Tiltott", args: { files: [report], disabled: true } });
