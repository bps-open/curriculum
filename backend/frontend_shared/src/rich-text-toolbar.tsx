import { useLabels } from "./labels";
import { useEffect, useId, useRef, useState } from "react";
import { useEditorState, type Editor } from "@tiptap/react";
import type { StarterKitOptions } from "@tiptap/starter-kit";
import {
  Bold,
  Italic,
  Underline,
  List,
  ListOrdered,
  Quote,
  Link,
  Undo2,
  Redo2,
} from "lucide-react";
import { Button } from "./button";
import { Input } from "./input";
import { Select } from "./select";

/** Link rules shared by the HTML and the Markdown editor. */
export const richTextLink: StarterKitOptions["link"] = {
  openOnClick: false,
  defaultProtocol: "https",
  HTMLAttributes: { target: null, rel: "noopener noreferrer" },
  isAllowedUri: (uri, context) =>
    context.defaultValidate(uri) &&
    (!/^[a-z][\w+.-]*:/i.test(uri) || /^(?:https?:|mailto:)/i.test(uri)),
};

export const richTextClass =
  "min-h-32 px-3 py-2 text-base font-normal leading-relaxed outline-none [&_p]:my-2 [&_p:first-child]:mt-0 [&_p:last-child]:mb-0 [&_ul]:list-disc [&_ul]:pl-6 [&_ol]:list-decimal [&_ol]:pl-6 [&_li>p]:my-0 [&_a]:text-primary [&_a]:underline [&_h2]:my-3 [&_h2]:text-lg [&_h2]:font-semibold [&_h3]:my-2 [&_h3]:font-semibold [&_blockquote]:border-l-2 [&_blockquote]:pl-3 [&_img]:max-w-full [&_img]:h-auto";

function linkValue(value: string): string | null {
  const trimmed = value.trim();
  if (/^(?:\/(?!\/)|#)/.test(trimmed)) return trimmed;
  const url = /^[a-z][\w+.-]*:/i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    return ["http:", "https:", "mailto:"].includes(new URL(url).protocol)
      ? url
      : null;
  } catch {
    return null;
  }
}

function LinkPanel({
  editor,
  disabled,
  close,
}: {
  editor: Editor;
  disabled: boolean;
  close: () => void;
}) {
  const labels = useLabels();
  const id = useId();
  const [href, setHref] = useState<string>(
    editor.getAttributes("link").href ?? "",
  );
  const [error, setError] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const active = editor.isActive("link");
  useEffect(() => input.current?.focus(), []);
  function apply() {
    const url = linkValue(href);
    if (!url) {
      setError(true);
      return;
    }
    const chain = editor.chain().focus();
    if (editor.state.selection.empty && !active)
      chain.insertContent({
        type: "text",
        text: href.trim(),
        marks: [{ type: "link", attrs: { href: url } }],
      });
    else chain.extendMarkRange("link").setLink({ href: url });
    chain.run();
    close();
  }
  return (
    <div
      className="grid gap-2 border-b p-3"
      onKeyDown={(event) => {
        if (event.key !== "Escape") return;
        event.preventDefault();
        event.stopPropagation();
        close();
        editor.commands.focus();
      }}
    >
      <label htmlFor={`${id}-href`} className="text-sm font-semibold">
        {labels.linkUrl}
      </label>
      <Input
        ref={input}
        id={`${id}-href`}
        value={href}
        disabled={disabled}
        inputMode="url"
        aria-invalid={error}
        aria-describedby={error ? `${id}-link-error` : undefined}
        onChange={(event) => {
          setHref(event.target.value);
          setError(false);
        }}
        onKeyDown={(event) => {
          if (event.key !== "Enter") return;
          event.preventDefault();
          apply();
        }}
      />
      {error && (
        <p id={`${id}-link-error`} className="text-sm text-destructive">
          {labels.invalidLink}
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={disabled}
          onClick={apply}
        >
          {labels.setLink}
        </Button>
        {active && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={disabled}
            onClick={() => {
              editor.chain().focus().extendMarkRange("link").unsetLink().run();
              close();
            }}
          >
            {labels.removeLink}
          </Button>
        )}
        <Button type="button" variant="ghost" size="sm" onClick={close}>
          {labels.cancel}
        </Button>
      </div>
    </div>
  );
}

/** Formatting controls; only marks and nodes of the editor's own schema are offered. */
export function RichTextToolbar({
  editor,
  label,
  disabled,
  linkOpen,
  setLinkOpen,
}: {
  editor: Editor | null;
  label: string;
  disabled: boolean;
  linkOpen: boolean;
  setLinkOpen: (open: boolean) => void;
}) {
  const labels = useLabels();
  const state = useEditorState({
    editor,
    selector: ({ editor: current }) =>
      current
        ? {
            bold: current.isActive("bold"),
            italic: current.isActive("italic"),
            underline: current.isActive("underline"),
            bulletList: current.isActive("bulletList"),
            orderedList: current.isActive("orderedList"),
            blockquote: current.isActive("blockquote"),
            link: current.isActive("link"),
            heading: current.isActive("heading", { level: 2 })
              ? "2"
              : current.isActive("heading", { level: 3 })
                ? "3"
                : "p",
            undo: current.can().undo(),
            redo: current.can().redo(),
          }
        : null,
  });

  const tools = [
    {
      label: labels.bold,
      icon: Bold,
      active: state?.bold,
      run: () => editor?.chain().focus().toggleBold().run(),
    },
    {
      label: labels.italic,
      icon: Italic,
      active: state?.italic,
      run: () => editor?.chain().focus().toggleItalic().run(),
    },
    {
      label: labels.underline,
      icon: Underline,
      active: state?.underline,
      run: () => editor?.chain().focus().toggleUnderline().run(),
    },
    {
      label: labels.bulletList,
      icon: List,
      active: state?.bulletList,
      run: () => editor?.chain().focus().toggleBulletList().run(),
    },
    {
      label: labels.numberList,
      icon: ListOrdered,
      active: state?.orderedList,
      run: () => editor?.chain().focus().toggleOrderedList().run(),
    },
    {
      label: labels.quote,
      icon: Quote,
      active: state?.blockquote,
      run: () => editor?.chain().focus().toggleBlockquote().run(),
    },
  ].filter(
    (tool) => tool.icon !== Underline || editor?.schema.marks.underline,
  );

  return (
    // Sticks below the page's own sticky bars; phones have no room for both.
    <div className="z-[1] rounded-t-sm bg-background md:sticky md:top-[var(--sticky-top,0px)]">
      <div
        role="toolbar"
        aria-label={`${label}: ${labels.formatting}`}
        className="flex flex-wrap items-center gap-1 border-b p-1.5"
      >
        <Select
          aria-label={`${label}: ${labels.paragraphFormat}`}
          disabled={disabled || !editor}
          className="h-9 w-auto max-w-full border-transparent bg-transparent pr-9 pl-2 text-sm hover:bg-muted focus-visible:bg-muted focus-visible:ring-0"
          value={state?.heading ?? "p"}
          onChange={(event) => {
            if (event.target.value === "p")
              editor?.chain().focus().setParagraph().run();
            else
              editor
                ?.chain()
                .focus()
                .setHeading({ level: Number(event.target.value) as 2 | 3 })
                .run();
          }}
        >
          <option value="p">{labels.paragraph}</option>
          <option value="2">{labels.heading}</option>
          <option value="3">{labels.subheading}</option>
        </Select>
        {tools.map((tool) => (
          <Button
            key={tool.label}
            type="button"
            variant="ghost"
            size="icon"
            className="size-9 rounded-sm"
            aria-label={tool.label}
            title={tool.label}
            aria-pressed={Boolean(tool.active)}
            disabled={disabled || !editor}
            onMouseDown={(event) => event.preventDefault()}
            onClick={tool.run}
          >
            <tool.icon aria-hidden className="size-4" />
          </Button>
        ))}
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="size-9 rounded-sm"
          aria-label={labels.link}
          title={labels.link}
          aria-pressed={Boolean(state?.link)}
          disabled={disabled || !editor}
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => setLinkOpen(!linkOpen)}
        >
          <Link aria-hidden className="size-4" />
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="size-9 rounded-sm"
          aria-label={labels.undo}
          title={labels.undo}
          disabled={disabled || !state?.undo}
          onClick={() => editor?.chain().focus().undo().run()}
        >
          <Undo2 aria-hidden className="size-4" />
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="size-9 rounded-sm"
          aria-label={labels.redo}
          title={labels.redo}
          disabled={disabled || !state?.redo}
          onClick={() => editor?.chain().focus().redo().run()}
        >
          <Redo2 aria-hidden className="size-4" />
        </Button>
      </div>
      {linkOpen && editor && (
        <LinkPanel
          editor={editor}
          disabled={disabled}
          close={() => setLinkOpen(false)}
        />
      )}
    </div>
  );
}
