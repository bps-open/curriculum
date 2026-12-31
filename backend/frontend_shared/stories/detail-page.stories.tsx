import preview, { describe } from "../.storybook/preview";
import DetailPageExample from "../examples/components/detail-page";

const meta = preview.meta({
  title: "04 Oldalsablonok/Részletoldal",
  id: "tartalom-admin-szakaszok",
  parameters: { ...describe("detail-page"), layout: "fullscreen" },
});

export const Example = meta.story({ name: "Modul oldala", render: () => <DetailPageExample /> });
/** Egy hasáb, a műveletek a cím alatt. */
export const Phone = meta.story({
  name: "Telefonon",
  parameters: { screen: "phone" },
  render: () => <DetailPageExample />,
  globals: { viewport: { value: "mobile1" } },
});
