import { fn } from "storybook/test";
import preview, { describe } from "../.storybook/preview";
import SaveBarExample from "../examples/components/save-bar";
import { SaveBar } from "../src";

const meta = preview.meta({
  title: "03 Minták/Mentés és közzététel/SaveBar",
  id: "űrlap-savebar",
  component: SaveBar,
  parameters: describe("save-bar"),
  args: { dirty: true, onSave: fn(), onCancel: fn() },
});

export const Example = meta.story({ name: "Mentés és visszavonás", render: () => <SaveBarExample /> });
export const Dirty = meta.story({ name: "Nem mentett módosítás" });
/** Közben egyik gomb sem nyomható meg. */
export const Saving = meta.story({ name: "Mentés közben", args: { saving: true } });
/** Változás nélkül a Mentés tiltott. */
export const Saved = meta.story({ name: "Mentve", args: { dirty: false, saved: true } });
/** 768 px alatt az állapot a gombok fölött áll, a gombok osztoznak a soron. */
export const Phone = meta.story({
  name: "Telefonon",
  parameters: { screen: "phone", frameHeight: 140 },
  globals: { viewport: { value: "mobile1" } },
});
