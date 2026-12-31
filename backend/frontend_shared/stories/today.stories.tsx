import preview, { describe } from "../.storybook/preview";
import TodayExample from "../examples/components/today";

const meta = preview.meta({
  title: "05 BPS-élmények/Diák",
  id: "tanulás-mai-teendők",
  parameters: { ...describe("today"), layout: "fullscreen" },
});

export const Example = meta.story({ name: "Mai teendők, teendő állapotban", render: () => <TodayExample /> });
/** A megkezdett munka megvan, a gomb folytatást kínál. */
export const Draft = meta.story({
  name: "Piszkozat",
  render: () => <TodayExample state="draft" />,
});
/** A diák a tanárra vár. Ezt az oldal ki is mondja. */
export const Submitted = meta.story({
  name: "Beadva",
  render: () => <TodayExample state="submitted" />,
});
/** A visszajelzés a kártyán olvasható, a gomb a javításhoz visz. */
export const Revision = meta.story({
  name: "Javítandó",
  render: () => <TodayExample state="revision" />,
});
/** Zöld pipa, szó és a tanár visszajelzése. */
export const Done = meta.story({
  name: "Kész",
  render: () => <TodayExample state="done" />,
});
/** A váz a kártya helyén áll. */
export const Loading = meta.story({
  name: "Betöltés",
  tags: ["!autodocs"],
  render: () => <TodayExample state="loading" />,
});
/** Mára minden kész. */
export const Empty = meta.story({
  name: "Nincs teendő",
  tags: ["!autodocs"],
  render: () => <TodayExample state="empty" />,
});
/** Újrapróbálás a lista helyén. */
export const Failure = meta.story({
  name: "Hiba",
  tags: ["!autodocs"],
  render: () => <TodayExample state="error" />,
});
/** A cím több sorba törik, a gomb a helyén marad. */
export const LongTitle = meta.story({
  name: "Hosszú cím",
  tags: ["!autodocs"],
  render: () => <TodayExample state="long" />,
});
