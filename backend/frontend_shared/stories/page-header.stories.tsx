import preview, { describe } from "../.storybook/preview";
import PageHeaderExample from "../examples/components/page-header";
import { PageHeader } from "../src";

const meta = preview.meta({
  title: "Navigáció és oldal/PageHeader",
  component: PageHeader,
  parameters: describe("page-header"),
});

// The gallery's own example: the state and the handlers live there.
export const Example = meta.story({ name: "Példa", render: () => <PageHeaderExample /> });
