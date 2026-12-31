import { fn } from "storybook/test";
import preview, { describe } from "../.storybook/preview";
import { SaveBar } from "../src";

const meta = preview.meta({
  title: "Űrlap/SaveBar",
  component: SaveBar,
  parameters: describe("save-bar"),
  args: { dirty: true, onSave: fn(), onCancel: fn() },
});

export const Dirty = meta.story({ name: "Nem mentett módosítás" });
export const Saving = meta.story({ name: "Mentés közben", args: { saving: true } });
export const Saved = meta.story({ name: "Mentve", args: { dirty: false, saved: true } });
