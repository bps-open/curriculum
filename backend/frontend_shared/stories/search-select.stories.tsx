import { useState } from "react";
import preview, { describe } from "../.storybook/preview";
import SearchSelectExample from "../examples/components/search-select";
import { Field, SearchSelect } from "../src";

const schools = [
  { value: "1", label: "Test Kék iskola" },
  { value: "2", label: "Test Őrmező" },
  { value: "3", label: "Test Zöld iskola" },
];
const people = [
  { value: "1", label: "Test Ágnes" },
  { value: "2", label: "Test Zoltán" },
  { value: "3", label: "Test Őze" },
];
const areas = [
  { value: "1", label: "Test Önismeret, kapcsolatok és közösségi felelősségvállalás" },
  { value: "2", label: "Test Természettudományos megfigyelés és kísérletezés" },
  { value: "3", label: "Test Mozgás" },
];
type Options = { label?: string; options?: typeof schools; disabled?: boolean; placeholder?: string };

function SingleSelect({ label = "Iskola", options = schools, initial = null, ...props }: Options & { initial?: string | null }) {
  const [value, setValue] = useState<string | null>(initial);
  return <SearchSelect {...props} label={label} options={options} value={value} onValueChange={setValue} />;
}

function MultipleSelect({ label = "Kezelők", options = people, initial = ["1", "3"], ...props }: Options & { initial?: string[] }) {
  const [value, setValue] = useState(initial);
  return <SearchSelect {...props} multiple label={label} options={options} value={value} onValueChange={setValue} />;
}

const meta = preview.meta({
  title: "02 Komponensek/Adatbevitel/SearchSelect",
  id: "űrlap-searchselect",
  component: SearchSelect,
  parameters: describe("search-select"),
});

export const Example = meta.story({ name: "Iskola és kezelők választása", render: () => <SearchSelectExample /> });
/** Egy érték, amelyet az X gomb töröl. */
export const Single = meta.story({
  name: "Egy elem választása",
  render: () => <SingleSelect label="Iskola" options={schools} initial="2" />,
});
/** A kiválasztottak címkeként a mező fölött állnak, egyenként eltávolíthatók. */
export const Multiple = meta.story({
  name: "Több elem választása",
  render: () => <MultipleSelect />,
});
/** Amíg a lista úton van, a mező tiltott, és a helykitöltő szövege mondja ki, mi történik. */
export const Loading = meta.story({
  name: "Betöltés közben",
  render: () => (
    <SingleSelect label="Iskola" options={[]} disabled placeholder="Iskolák betöltése…" />
  ),
});
/** Írj be olyat, ami nincs a listában, például „xyz”: a lista helyén „Nincs találat.” jelenik meg. */
export const EmptyResult = meta.story({
  name: "Nincs találat",
  render: () => (
    <div className="min-h-32">
      <SingleSelect label="Iskola" options={schools} />
    </div>
  ),
  play: async ({ canvas, userEvent }) => {
    await userEvent.type(canvas.getByRole("combobox"), "xyz");
  },
});
/** A Field írja ki a hibát, és köti össze a mezővel. */
export const Invalid = meta.story({
  name: "Hibás",
  render: () => (
    <Field label="Iskola" error="Válassz iskolát a listából.">
      <SingleSelect label="Iskola" options={schools} />
    </Field>
  ),
});
export const Disabled = meta.story({
  name: "Tiltott",
  render: () => <SingleSelect label="Iskola" options={schools} initial="1" disabled />,
});
/** Telefonnyi szélességben a hosszú nevek több sorba törnek, a listában és a címkéken is. */
export const LongNames = meta.story({
  name: "Hosszú nevek keskeny képernyőn",
  render: () => (
    <div className="flex max-w-72 flex-col gap-5">
      <SingleSelect label="Tanulási terület" options={areas} />
      <MultipleSelect label="Kapcsolódó területek" options={areas} initial={["1", "2"]} />
    </div>
  ),
});
