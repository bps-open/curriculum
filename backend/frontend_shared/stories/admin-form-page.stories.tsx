import { FormGallery } from "../examples/form-gallery";
import preview, { describe } from "../.storybook/preview";
import AdminFormPageExample from "../examples/components/admin-form-page";
import { AdminFormPage, FieldRow, FormSection } from "../src";

const meta = preview.meta({
  title: "04 Oldalsablonok/AdminFormPage",
  id: "navigáció-és-oldal-adminformpage",
  component: AdminFormPage,
  subcomponents: { FormSection, FieldRow },
  parameters: { ...describe("admin-form-page"), layout: "fullscreen" },
});

export const Example = meta.story({ name: "Modul szerkesztése", render: () => <AdminFormPageExample /> });
/** Teljes adatlap minden mezőfajtával: szakaszok, dátum, kép, sablonválasztó és hibás befejezési időpont. */
export const ManyFields = meta.story({ name: "Sok mezős adatlap", render: () => <FormGallery /> });
/** A mentősáv a képernyő aljára tapad, az oldalpanel a mezők alá kerül. */
export const Phone = meta.story({
  name: "Telefonon",
  parameters: { screen: "phone" },
  render: () => <AdminFormPageExample />,
  globals: { viewport: { value: "mobile1" } },
});
