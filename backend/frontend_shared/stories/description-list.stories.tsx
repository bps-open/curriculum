import preview, { describe } from "../.storybook/preview";
import DescriptionListExample from "../examples/components/description-list";
import { DescriptionList } from "../src";

const meta = preview.meta({
  title: "02 Komponensek/Adatmegjelenítés/DescriptionList",
  id: "description-list",
  component: DescriptionList,
  parameters: describe("description-list"),
});

export const Example = meta.story({ name: "Modul adatai", render: () => <DescriptionListExample /> });
/** Az üres érték helyén gondolatjel áll, így látszik, hogy hiányzik. */
export const EmptyValues = meta.story({
  name: "Hiányzó értékek",
  args: { items: [{ label: "Évfolyam", value: "9." }, { label: "Határidő", value: "" }] },
});
/** A `span` érték mindkét hasábot elfoglalja. */
export const LongValue = meta.story({
  name: "Hosszú érték",
  args: {
    items: [
      { label: "Évfolyam", value: "9." },
      { label: "Foglalkozás", value: 6 },
      {
        label: "Leírás",
        span: true,
        value: "A diákok megnevezik az érzéseiket, észreveszik, mi váltja ki őket, és kipróbálják, hogyan mondhatják el a másiknak.",
      },
    ],
  },
});
