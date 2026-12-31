import preview, { describe } from "../.storybook/preview";
import DensityExample from "../examples/components/density";
import { Button, DensityContext, Field, Input, List, ListRow } from "../src";

const meta = preview.meta({
  title: "01 Alapok/Sűrűség",
  id: "alapok-sűrűség",
  parameters: describe("density"),
});

export const Example = meta.story({ name: "Levegős, sűrű és admin", render: () => <DensityExample /> });
/** Ugyanaz a három sor és mező egymás mellett. Az admin méretei 768 px-től érvényesek. */
export const SideBySide = meta.story({
  name: "Egymás mellett",
  render: () => (
    <div className="grid gap-8 md:grid-cols-3">
      {(
        [
          ["comfortable", "Levegős"],
          ["compact", "Sűrű"],
          ["admin", "Admin"],
        ] as const
      ).map(([density, title]) => (
        <DensityContext.Provider key={density} value={density}>
          <div data-density={density} className="flex min-w-0 flex-col gap-4">
            <h3 className="font-semibold">{title}</h3>
            <List className="border-y">
              {["Test Érzelmek", "Test Mozgás", "Test Döntések"].map((name) => (
                <ListRow
                  key={name}
                  className="min-h-[var(--row-h)] py-0 text-[length:var(--field-font)]"
                  title={name}
                />
              ))}
            </List>
            <Field label="Modul neve">
              <Input defaultValue="Test Érzelmek" />
            </Field>
            <Button className="self-start">Mentés</Button>
          </div>
        </DensityContext.Provider>
      ))}
    </div>
  ),
});
