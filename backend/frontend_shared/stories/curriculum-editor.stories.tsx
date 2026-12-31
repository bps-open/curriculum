import preview, { describe } from "../.storybook/preview";
import CurriculumEditorExample from "../examples/components/curriculum-editor";

const meta = preview.meta({
  title: "05 BPS-élmények/Kurikulumszerkesztő",
  id: "curriculum-editor",
  parameters: { ...describe("curriculum-editor"), layout: "fullscreen" },
});

export const Example = meta.story({ name: "Új modul közzététele", render: () => <CurriculumEditorExample /> });
/** Egy hasáb, 44 px-es célpontokkal. */
export const Phone = meta.story({
  name: "Telefonon",
  parameters: { screen: "phone" },
  render: () => <CurriculumEditorExample />,
  globals: { viewport: { value: "mobile1" } },
});
