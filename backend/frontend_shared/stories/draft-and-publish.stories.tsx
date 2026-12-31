import preview, { describe } from "../.storybook/preview";
import DraftAndPublishExample from "../examples/components/draft-and-publish";

const meta = preview.meta({
  title: "03 Minták/Mentés és közzététel/A teljes folyamat",
  id: "navigáció-és-oldal-piszkozat-és-közzététel",
  parameters: { ...describe("draft-and-publish"), layout: "fullscreen" },
});

export const Example = meta.story({ name: "Szerkesztéstől a közzétételig", render: () => <DraftAndPublishExample /> });
/** A sáv a képernyő tetejére tapad: a mentés állapota és a közzététel görgetés közben is látszik. */
export const Phone = meta.story({
  name: "Telefonon",
  parameters: { screen: "phone" },
  render: () => <DraftAndPublishExample />,
  globals: { viewport: { value: "mobile1" } },
});
