import preview, { describe } from "../.storybook/preview";
import MentorExample from "../examples/components/mentor";

const meta = preview.meta({
  title: "05 BPS-élmények/Mentor",
  id: "mentor",
  parameters: { ...describe("mentor"), layout: "fullscreen" },
});

export const Example = meta.story({ name: "Visszajelzés a beadott munkákra", render: () => <MentorExample /> });
/** Egy hasáb, 44 px-es célpontokkal. */
export const Phone = meta.story({
  name: "Telefonon",
  parameters: { screen: "phone" },
  render: () => <MentorExample />,
  globals: { viewport: { value: "mobile1" } },
});
