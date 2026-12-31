import preview, { describe } from "../.storybook/preview";
import PrinciplesExample from "../examples/components/principles";

const meta = preview.meta({
  title: "Kezdőlap/Tervezési alapelvek",
  id: "principles",
  parameters: describe("principles"),
});

export const Example = meta.story({ name: "Nyolc elv, jó és rossz megoldással", render: () => <PrinciplesExample /> });
