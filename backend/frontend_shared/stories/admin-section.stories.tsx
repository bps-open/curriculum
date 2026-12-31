import preview, { describe } from "../.storybook/preview";
import AdminSectionExample from "../examples/components/admin-section";
import { AdminSection } from "../src";

const meta = preview.meta({
  title: "02 Komponensek/Elrendezés/AdminSection",
  id: "admin-section",
  component: AdminSection,
  parameters: describe("admin-section"),
  args: { title: "Megjegyzés", children: null },
  argTypes: { children: { control: false } },
});

export const Example = meta.story({ name: "Adatok és csatolmányok", render: () => <AdminSectionExample /> });
/** Leírással, ha a cím magában nem elég. */
export const TextOnly = meta.story({
  name: "Műveletek nélkül",
  args: { title: "Megjegyzés", children: <p className="text-sm">A csapat több időt kért.</p> },
});
