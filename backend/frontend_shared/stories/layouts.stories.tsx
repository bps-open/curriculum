import preview from "../.storybook/preview";
import { FormGallery } from "../examples/form-gallery";
import { AdminGallery, WorkspaceGallery } from "../examples/gallery";
import { ToastProvider } from "../src";

const meta = preview.meta({
  title: "Teljes oldalak/Oldalminták",
  parameters: {
    layout: "fullscreen",
    docs: {
      description: { component: "Teljes képernyők a könyvtár elemeiből, kitalált adatokkal." },
      story: { inline: false, height: "640px" },
    },
  },
});

export const Workspace = meta.story({
  name: "Szerkesztői munkaterület",
  render: () => <WorkspaceGallery />,
});
export const Admin = meta.story({
  name: "Admin lista és részlet",
  render: () => (
    <ToastProvider>
      <AdminGallery />
    </ToastProvider>
  ),
});
export const Form = meta.story({ name: "Admin űrlapoldal", render: () => <FormGallery /> });
