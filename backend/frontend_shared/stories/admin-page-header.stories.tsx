import preview, { describe } from "../.storybook/preview";
import AdminPageHeaderExample from "../examples/components/admin-page-header";
import { AdminPageHeader, Button } from "../src";

const meta = preview.meta({
  title: "02 Komponensek/Elrendezés/AdminPageHeader",
  id: "admin-page-header",
  component: AdminPageHeader,
  parameters: describe("admin-page-header"),
  args: { title: "Modulok" },
});

export const Example = meta.story({ name: "Modul állapottal és műveletekkel", render: () => <AdminPageHeaderExample /> });
/** Listaoldalon a cím mellett a darabszám áll. */
export const WithCount = meta.story({
  name: "Darabszámmal",
  args: { title: "Jelentkezők", count: 1234, actions: <Button size="xs">Új jelentkező</Button> },
});
export const LongTitle = meta.story({
  name: "Hosszú cím",
  args: {
    eyebrow: "Modul",
    title: "Test Önismeret, kapcsolatok és közösségi felelősségvállalás a tavaszi félévben",
    actions: <Button size="xs">Szerkesztés</Button>,
  },
  decorators: [(Story) => <div className="max-w-80"><Story /></div>],
});
