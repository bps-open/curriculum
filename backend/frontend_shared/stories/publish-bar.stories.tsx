import { fn } from "storybook/test";
import preview, { describe } from "../.storybook/preview";
import PublishBarExample from "../examples/components/publish-bar";
import { PublishBar, SaveStatus } from "../src";

const minutesAgo = (minutes: number) => new Date(Date.now() - minutes * 60_000);

const meta = preview.meta({
  title: "03 Minták/Mentés és közzététel/PublishBar",
  id: "űrlap-publishbar",
  component: PublishBar,
  subcomponents: { SaveStatus },
  parameters: describe("publish-bar"),
  args: {
    state: "draft",
    hasPublished: true,
    savedAt: minutesAgo(0),
    onPublish: fn(),
    onPreview: fn(),
    onDiscard: fn(),
    onChangeAudience: fn(),
    onUnpublish: fn(),
  },
});

export const Example = meta.story({ name: "Mind a hat állapot", render: () => <PublishBarExample /> });
export const Published = meta.story({ name: "Minden közzétéve", args: { state: "published", savedAt: minutesAgo(3) } });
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
/** Más is szerkesztette. A mentés áll, amíg valaki nem dönt a két változat között. */
export const Conflict = meta.story({ name: "Ütközés", args: { state: "paused" } });
/** A szöveg a lapon marad, a mentés magától újrapróbálja. */
export const Failed = meta.story({ name: "Sikertelen mentés", args: { state: "failed" } });
/** Olyan oldalra, amely magától ment, de nincs közzététele. */
export const SaveStatusOnly = meta.story({
  name: "Csak a mentés állapota (SaveStatus)",
  render: () => (
    <div className="flex flex-col items-start gap-3">
      <SaveStatus status="saving" />
      <SaveStatus status="saved" savedAt={minutesAgo(0)} />
      <SaveStatus status="saved" savedAt={minutesAgo(3)} />
      <SaveStatus status="saved" savedAt={minutesAgo(120)} />
      <SaveStatus status="saved" savedAt={minutesAgo(3 * 24 * 60)} />
      <SaveStatus status="paused" />
      <SaveStatus status="failed" />
    </div>
  ),
});
/** Az idő elmarad, az állapot és a főgomb látszik. */
export const Phone = meta.story({
  name: "Telefonon",
  parameters: { screen: "phone", frameHeight: 140 },
  globals: { viewport: { value: "mobile1" } },
});
