import SaveBarExample from "../examples/components/save-bar";
import preview, { describe } from "../.storybook/preview";
import DraftAndPublishExample from "../examples/components/draft-and-publish";

const meta = preview.meta({
  title: "03 Minták/Mentés és közzététel/Piszkozat és közzététel",
  id: "navigáció-és-oldal-piszkozat-és-közzététel",
  parameters: { ...describe("draft-and-publish"), layout: "fullscreen" },
});

export const Example = meta.story({ name: "Szerkesztéstől a közzétételig", render: () => <DraftAndPublishExample /> });
/** Összevetésül: Mentés és Mégse gomb, közzététel nélkül. Sikertelen mentést is kérhetsz. */
export const ManualSave = meta.story({
  name: "Kézi mentés",
  parameters: { frameHeight: 420 },
  render: () => (
    <main className="p-6">
      <SaveBarExample />
    </main>
  ),
});
/** A sáv a képernyő tetejére tapad: a mentés állapota és a közzététel görgetés közben is látszik. */
export const Phone = meta.story({
  name: "Telefonon",
  parameters: { screen: "phone" },
  render: () => <DraftAndPublishExample />,
  globals: { viewport: { value: "mobile1" } },
});
