import preview, { describe } from "../.storybook/preview";
import PageExample from "../examples/components/page";
import { Page } from "../src";

const meta = preview.meta({
  title: "02 Komponensek/Elrendezés/Page",
  id: "navigáció-és-oldal-page",
  component: Page,
  parameters: { ...describe("page"), layout: "fullscreen" },
});

export const Example = meta.story({ name: "Munkalista keresővel", render: () => <PageExample /> });
/** Részletoldal: visszaút a cím fölött, kereső és munkalisták nélkül. */
export const Detail = meta.story({
  name: "Részletoldal",
  render: () => (
    <Page type="detail" className="p-[var(--screen-padding)]">
      <Page.Header title="Test Kutatási terv" meta={["Test Kék csapat", "Határidő: péntek"]} />
      <Page.Body>
        <p>Írd le a kérdésedet, és azt, hogyan keresel rá választ.</p>
      </Page.Body>
    </Page>
  ),
});
