import { Description, Markdown, Primary, Title } from "@storybook/addon-docs/blocks";
import preview, { describe } from "../.storybook/preview";
import DraftAndPublishExample from "../examples/components/draft-and-publish";
import { principles, rules } from "./draft-and-publish.docs";

const { docs } = describe("draft-and-publish");
const meta = preview.meta({
  title: "Navigáció és oldal/Piszkozat és közzététel",
  parameters: {
    docs: {
      ...docs,
      page: () => (
        <>
          <Title />
          <Description />
          <Primary />
          {/* Tailwind's reset takes the numbers; the table scrolls on a phone. */}
          <style>{".pattern ol { list-style: decimal } .pattern table { display: block; overflow-x: auto }"}</style>
          <div className="pattern">
            <Markdown>{`${principles}\n${rules}`}</Markdown>
          </div>
        </>
      ),
    },
    layout: "fullscreen",
  },
});

// The gallery's own example: the state and the handlers live there.
export const Example = meta.story({ name: "Példa", render: () => <DraftAndPublishExample /> });
export const Phone = meta.story({
  name: "Telefonon",
  tags: ["!autodocs"],
  render: () => <DraftAndPublishExample />,
  globals: { viewport: { value: "mobile1" } },
});
