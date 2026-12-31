import { AdminGallery } from "../examples/gallery";
import preview, { describe } from "../.storybook/preview";
import ListDetailExample from "../examples/components/list-detail";
import { ToastProvider } from "../src";

const meta = preview.meta({
  title: "03 Minták/Lista és részlet",
  id: "teljes-oldalak-oldalminták",
  parameters: { ...describe("list-detail"), layout: "fullscreen" },
});

export const Example = meta.story({ name: "Modulok és egy modul oldala", render: () => <ListDetailExample /> });
/** Felszólítások: szűrhető lista, alatta egy tétel részletei, előzményekkel és módosítással. */
export const Admin = meta.story({
  name: "Admin lista és részlet egy oldalon",
  render: () => (
    <ToastProvider>
      <AdminGallery />
    </ToastProvider>
  ),
});
