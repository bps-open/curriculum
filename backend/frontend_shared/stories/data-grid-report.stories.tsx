import preview, { describe } from "../.storybook/preview";
import DataGridReportExample from "../examples/components/data-grid-report";

const meta = preview.meta({
  title: "03 Minták/Pénzügyi kimutatás",
  id: "data-grid-report",
  parameters: describe("data-grid-report"),
});

export const Example = meta.story({ name: "Költségek területenként", render: () => <DataGridReportExample /> });
/** 360 tétel 12 területen, rendezhető oszlopokkal. A fejléc és a végösszeg görgetéskor is a helyén marad. */
export const ManyRows = meta.story({ name: "Több száz tétel", render: () => <DataGridReportExample many /> });
/** A tétel neve a helyén marad, az összegek oldalra görgethetők. */
export const Phone = meta.story({
  name: "Telefonon",
  parameters: { screen: "phone" },
  globals: { viewport: { value: "mobile1" } },
  render: () => (
    <div className="p-4">
      <DataGridReportExample />
    </div>
  ),
});
