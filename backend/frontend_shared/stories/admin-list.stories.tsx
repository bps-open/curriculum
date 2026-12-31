import preview, { describe } from "../.storybook/preview";
import AdminListExample from "../examples/components/admin-list";

const meta = preview.meta({
  title: "04 Oldalsablonok/Adminisztrációs lista",
  id: "admin-list",
  parameters: { ...describe("admin-list"), layout: "fullscreen" },
});

export const Example = meta.story({ name: "Jelentkezők listája", render: () => <AdminListExample /> });
/** Oldalsáv helyett felső sáv, táblázat helyett kártyák, 44 px-es mezők. */
export const Phone = meta.story({
  name: "Telefonon",
  parameters: { screen: "phone" },
  render: () => <AdminListExample />,
  globals: { viewport: { value: "mobile1" } },
});
