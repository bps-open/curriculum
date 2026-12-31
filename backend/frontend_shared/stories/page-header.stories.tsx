import preview, { describe } from "../.storybook/preview";
import PageHeaderExample from "../examples/components/page-header";
import { Button, PageHeader } from "../src";

const meta = preview.meta({
  title: "02 Komponensek/Elrendezés/PageHeader",
  id: "navigáció-és-oldal-pageheader",
  component: PageHeader,
  parameters: describe("page-header"),
  args: { title: "Modulok" },
});

export const Example = meta.story({ name: "Köszöntés a nyitóoldalon", render: () => <PageHeaderExample /> });
export const Title = meta.story({ name: "Csak cím", args: { title: "Modulok" } });
/** A cím több sorba törik, a műveletek alá kerülnek. */
export const LongTitle = meta.story({
  name: "Hosszú cím keskeny helyen",
  args: {
    title: "Tavaszi projekthét a mikroiskolák közös kertjében",
    actions: <Button>Jelentkezés</Button>,
  },
  decorators: [(Story) => <div className="max-w-80"><Story /></div>],
});
