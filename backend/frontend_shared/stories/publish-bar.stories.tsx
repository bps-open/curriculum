import { fn } from "storybook/test";
import preview, { describe } from "../.storybook/preview";
import { PublishBar } from "../src";

const meta = preview.meta({
  title: "Űrlap/PublishBar",
  component: PublishBar,
  parameters: describe("publish-bar"),
  args: {
    state: "draft",
    hasPublished: true,
    onPublish: fn(),
    onPreview: fn(),
    onDiscard: fn(),
    onChangeAudience: fn(),
    onUnpublish: fn(),
  },
});

export const Published = meta.story({ name: "Minden közzétéve", args: { state: "published" } });
export const Saving = meta.story({
  name: "Szerkesztés, mentés",
  args: { state: "saving", onUndo: fn(), onRedo: fn(), canRedo: false },
});
export const Draft = meta.story({
  name: "Piszkozat, van közzétett változat",
  args: { item: "Test modul" },
});
export const NeverPublished = meta.story({
  name: "Még sosem volt közzétéve",
  args: { hasPublished: false },
});
export const Conflict = meta.story({ name: "Ütközés", args: { state: "paused" } });
export const Failed = meta.story({ name: "Sikertelen mentés", args: { state: "failed" } });
