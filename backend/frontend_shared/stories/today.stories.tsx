import preview, { describe } from "../.storybook/preview";
import TodayExample from "../examples/components/today";

const meta = preview.meta({
  title: "05 BPS-élmények/Diák",
  id: "tanulás-mai-teendők",
  parameters: { ...describe("today"), layout: "fullscreen" },
});

export const Example = meta.story({ name: "Mai teendők", render: () => <TodayExample /> });
