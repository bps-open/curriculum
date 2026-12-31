import preview, { describe } from "../.storybook/preview";
import RadiusExample from "../examples/components/radius";

const meta = preview.meta({
  title: "01 Alapok/Lekerekítések és árnyékok",
  id: "radius",
  parameters: describe("radius"),
});

export const Example = meta.story({ name: "Sarkok és árnyék", render: () => <RadiusExample /> });
