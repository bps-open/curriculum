import preview, { describe } from "../.storybook/preview";
import ConfirmDeleteExample from "../examples/components/confirm-delete";

const meta = preview.meta({
  title: "03 Minták/Törlés és megerősítés",
  id: "confirm-delete",
  parameters: describe("confirm-delete"),
});

export const Example = meta.story({ name: "Törlés, mégse és sikertelen törlés", render: () => <ConfirmDeleteExample /> });
