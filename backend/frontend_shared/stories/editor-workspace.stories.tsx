import { WorkspaceGallery } from "../examples/gallery";
import preview, { describe } from "../.storybook/preview";
import EditorWorkspaceExample from "../examples/components/editor-workspace";

const meta = preview.meta({
  title: "04 Oldalsablonok/Szerkesztői munkaterület",
  id: "editor-workspace",
  parameters: { ...describe("editor-workspace"), layout: "fullscreen" },
});

export const Example = meta.story({ name: "Modul szerkesztése", render: () => <EditorWorkspaceExample /> });
/** Hosszú tartalommal: a fa, a tartalom és a panel külön görgethető, a fejléc a helyén marad. */
export const Scrolling = meta.story({
  name: "Külön görgethető oszlopok",
  render: () => <WorkspaceGallery />,
});
/** A mentés sávja felül, alatta a fa, majd a szerkesztett elem. */
export const Phone = meta.story({
  name: "Telefonon",
  parameters: { screen: "phone" },
  render: () => <EditorWorkspaceExample />,
  globals: { viewport: { value: "mobile1" } },
});
