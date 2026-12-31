import preview, { describe } from "../.storybook/preview";
import LanguageExample from "../examples/components/language";

const meta = preview.meta({
  title: "01 Alapok/Nyelv és szövegírás",
  id: "language",
  parameters: describe("language"),
});

export const Example = meta.story({ name: "Szövegpárok, hosszú szavak, dátum", render: () => <LanguageExample /> });
