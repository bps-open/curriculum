import { useEffect, useId, useState } from "react";
import { EditorContent, useEditor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Image from "@tiptap/extension-image";
import {
  richTextClass,
  richTextLink,
  RichTextToolbar,
} from "./rich-text-toolbar";
import { cn } from "./utils";

import type { RichTextEditorProps } from "./rich-text-editor";

/** Controlled HTML editor. Parsing/display never marks a draft changed; only user edits emit HTML. */
export default function RichTextEditorContent({
  label,
  value,
  onChange,
  disabled = false,
  readOnly = false,
  className,
}: RichTextEditorProps) {
  const id = useId();
  const [linkOpen, setLinkOpen] = useState(false);
  const editor = useEditor({
    immediatelyRender: false,
    extensions: [
      StarterKit.configure({
        code: false,
        codeBlock: false,
        strike: false,
        horizontalRule: false,
        heading: { levels: [2, 3] },
        trailingNode: false,
        link: richTextLink,
      }),
      Image.configure({ allowBase64: false }),
    ],
    content: value,
    editable: !disabled && !readOnly,
    editorProps: {
      attributes: {
        role: "textbox",
        "aria-multiline": "true",
        "aria-labelledby": `${id}-label`,
        class: richTextClass,
      },
    },
    onUpdate: ({ editor: current }) =>
      onChange?.(current.isEmpty ? "" : current.getHTML()),
  });
  useEffect(() => {
    if (
      editor &&
      value !== editor.getHTML() &&
      !(value === "" && editor.isEmpty)
    )
      editor.commands.setContent(value, { emitUpdate: false });
  }, [editor, value]);
  useEffect(() => {
    editor?.setEditable(!disabled && !readOnly, false);
  }, [editor, disabled, readOnly]);
  useEffect(() => {
    if (!editor) return;
    editor.setOptions({
      editorProps: {
        attributes: {
          ...editor.options.editorProps.attributes,
          "aria-readonly": String(readOnly || disabled),
          "aria-disabled": String(disabled),
          tabindex: disabled ? "-1" : "0",
        },
      },
    });
  }, [editor, readOnly, disabled]);

  return (
    <div className={cn("grid min-w-0 gap-2", className)}>
      <span id={`${id}-label`} className="text-sm font-semibold">
        {label}
      </span>
      <div
        className={cn(
          "min-w-0 rounded-sm border border-input bg-background focus-within:border-ring focus-within:ring-1 focus-within:ring-ring",
          disabled && "opacity-60",
          readOnly && "bg-muted/30",
        )}
      >
        {!readOnly && (
          <RichTextToolbar
            editor={editor}
            label={label}
            disabled={disabled}
            linkOpen={linkOpen}
            setLinkOpen={setLinkOpen}
          />
        )}
        <EditorContent editor={editor} />
      </div>
    </div>
  );
}
