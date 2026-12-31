import preview, { describe } from "../.storybook/preview";
import MobileDataExample from "../examples/components/mobile-data";

const meta = preview.meta({
  title: "03 Minták/Mobilos adatmegjelenítés",
  id: "mobile-data",
  parameters: { ...describe("mobile-data"), layout: "fullscreen" },
});

export const Example = meta.story({ name: "Három megoldás telefonon", render: () => <MobileDataExample /> });
/** Ugyanez az oldal asztali szélességben. */
export const Desktop = meta.story({
  name: "Asztali képernyőn",
  parameters: { screen: "desktop" },
  render: () => <MobileDataExample />,
});
