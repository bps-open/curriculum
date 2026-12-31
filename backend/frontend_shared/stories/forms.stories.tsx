import preview, { describe } from "../.storybook/preview";
import FormsExample from "../examples/components/forms";

const meta = preview.meta({
  title: "03 Minták/Űrlapok és validáció",
  id: "forms",
  parameters: describe("forms"),
});

export const Example = meta.story({ name: "Diák felvétele, hibák javításával", render: () => <FormsExample /> });
