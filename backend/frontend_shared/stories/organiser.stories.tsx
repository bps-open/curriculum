import preview, { describe } from "../.storybook/preview";
import OrganiserExample from "../examples/components/organiser";

const meta = preview.meta({
  title: "05 BPS-élmények/Iskolaszervező",
  id: "organiser",
  parameters: { ...describe("organiser"), layout: "fullscreen" },
});

export const Example = meta.story({ name: "Időpontok és meghívók", render: () => <OrganiserExample /> });
/** Egy hasáb, 44 px-es célpontokkal. */
export const Phone = meta.story({
  name: "Telefonon",
  parameters: { screen: "phone" },
  render: () => <OrganiserExample />,
  globals: { viewport: { value: "mobile1" } },
});
