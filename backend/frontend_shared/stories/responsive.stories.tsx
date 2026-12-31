import preview, { describe } from "../.storybook/preview";
import ResponsiveExample from "../examples/components/responsive";

const meta = preview.meta({
  title: "01 Alapok/Reszponzivitás",
  id: "responsive",
  parameters: { ...describe("responsive"), layout: "fullscreen" },
});

export const Example = meta.story({ name: "Modulok listája", render: () => <ResponsiveExample /> });
/** 768 px-től oldalsáv és táblázat. A tartalom és a sorrend ugyanaz. */
export const Desktop = meta.story({
  name: "Asztali képernyőn",
  parameters: { screen: "desktop", frameHeight: 520 },
  render: () => <ResponsiveExample />,
});
