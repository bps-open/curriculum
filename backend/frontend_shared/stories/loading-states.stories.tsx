import preview, { describe } from "../.storybook/preview";
import LoadingStatesExample from "../examples/components/loading-states";

const meta = preview.meta({
  title: "03 Minták/Betöltés, üres és hibás állapotok",
  id: "loading-states",
  parameters: describe("loading-states"),
});

export const Example = meta.story({ name: "Ugyanaz a lista hat állapotban", render: () => <LoadingStatesExample /> });
