import { Button, Field, Select, Textarea } from "@bps/ui/react";
import { useLayoutEffect, useRef, useState } from "react";

const variables = [
  "curriculum_code",
  "edition_date",
  "source_label",
  "reader_url",
  "grade_range",
  "grades",
  "module_count",
  "lesson_count",
  "blocks",
  "pillars",
  "years",
  "pillar.id",
  "pillar.name",
  "pillar.summary",
  "pillar.description",
  "pillar.goals",
  "owner.name",
  "owner.groups",
  "group.kind",
  "group.label",
  "group.outcomes",
  "group.summary",
  "group.body",
  "year.id",
  "year.year",
  "year.label",
  "year.title",
  "year.summary_html",
  "year.body_html",
  "year.outcomes",
  "year.modules",
  "module.id",
  "module.name",
  "module.period",
  "module.term",
  "module.semester",
  "module.summary_html",
  "module.body_html",
  "module.outcomes",
  "module.lesson_rows",
  "module.lesson_count",
  "module.assessments",
  "module.criteria",
  "row.name",
  "row.description_html",
  "lesson.id",
  "lesson.name",
  "lesson.status",
  "lesson.optional",
  "lesson.sessionLabel",
  "lesson.brief_html",
  "lesson.focus_html",
  "lesson.situation_html",
  "lesson.body_html",
  "loop.index",
];
const snippets = [
  {
    name: "Borító",
    code: `{% if "cover" in blocks %}\n<section style="break-after: page">\n  <h1>Kiadvány címe</h1>\n  <p>{{ grade_range }}</p>\n</section>\n{% endif %}`,
  },
  {
    name: "Pillér céljai",
    code: `{% for pillar in pillars %}\n  <h2>{{ pillar.name }}</h2>\n  {{ pillar.summary }}\n  {% for part in pillar.description %}{{ part }}{% endfor %}\n{% endfor %}`,
  },
  {
    name: "Modullista",
    code: `{% for year in years %}\n  <h2>{{ year.label }} – {{ year.title }}</h2>\n  {% for module in year.modules %}\n    <h3>{{ module.name }}</h3>\n    {{ module.summary_html }}\n  {% endfor %}\n{% endfor %}`,
  },
  {
    name: "Foglalkozások (modulon belül)",
    code: `{% for lesson in module.lesson_rows %}\n  <h4>{{ loop.index }}. {{ lesson.name }}</h4>\n  {{ lesson.brief_html }}\n  {{ lesson.body_html }}\n{% endfor %}`,
  },
  {
    name: "Értékelési táblázat (modulon belül)",
    code: `<table>\n  {% for row in module.criteria %}\n  <tr><th>{{ row.name }}</th><td>{{ row.description_html }}</td></tr>\n  {% endfor %}\n</table>`,
  },
  { name: "Oldaltörés", code: `<div style="break-before: page"></div>` },
];

export function PublicationTemplateCode({
  value,
  onChange,
  disabled,
}: {
  value: string;
  onChange: (value: string) => void;
  disabled: boolean;
}) {
  const editor = useRef<HTMLTextAreaElement>(null);
  const insertionCaret = useRef<number | null>(null);
  const [snippet, setSnippet] = useState("0");
  const [cursor, setCursor] = useState(0);
  const [focused, setFocused] = useState(false);
  const match = focused
    ? value.slice(0, cursor).match(/\{\{\s*([\w.]*)$/)
    : null;
  const suggestions = match
    ? variables.filter((variable) => variable.startsWith(match[1])).slice(0, 8)
    : [];
  // Restore the caret after React updates the controlled value, before the next
  // keystroke can change the selection (e.g. Select All followed by Paste).
  useLayoutEffect(() => {
    const position = insertionCaret.current;
    if (position === null) return;
    insertionCaret.current = null;
    editor.current?.setSelectionRange(position, position);
    editor.current?.focus();
  });

  function insert(
    text: string,
    start = editor.current?.selectionStart ?? value.length,
    end = editor.current?.selectionEnd ?? start,
  ) {
    insertionCaret.current = start + text.length;
    setCursor(insertionCaret.current);
    onChange(value.slice(0, start) + text + value.slice(end));
  }
  function complete(variable: string) {
    if (!match) return;
    const closing = value.slice(cursor).match(/^\s*\}\}/)?.[0].length ?? 0;
    insert(`{{ ${variable} }}`, cursor - match[0].length, cursor + closing);
  }
  return (
    <div className="flex min-w-0 flex-col gap-2">
      <div className="flex flex-wrap items-end gap-2">
        <Field label="Beszúrható minták">
          <Select
            value={snippet}
            onChange={(event) => setSnippet(event.target.value)}
          >
            {snippets.map((item, index) => (
              <option key={item.name} value={index}>
                {item.name}
              </option>
            ))}
          </Select>
        </Field>
        <Button
          type="button"
          variant="outline"
          disabled={disabled}
          onClick={() => insert(snippets[Number(snippet)].code)}
        >
          Beszúrás
        </Button>
      </div>
      <Field label="Jinja-sablon (HTML)">
        <Textarea
          ref={editor}
          value={value}
          rows={24}
          spellCheck={false}
          maxLength={100000}
          disabled={disabled}
          className="font-mono text-xs leading-relaxed"
          onFocus={(event) => {
            setFocused(true);
            setCursor(event.currentTarget.selectionStart);
          }}
          onSelect={(event) => setCursor(event.currentTarget.selectionStart)}
          onBlur={() => setFocused(false)}
          onChange={(event) => {
            setCursor(event.target.selectionStart);
            onChange(event.target.value);
          }}
          onKeyDown={(event) => {
            if (event.key === "Tab" && suggestions.length && !event.shiftKey) {
              event.preventDefault();
              complete(suggestions[0]);
            }
          }}
        />
      </Field>
      {suggestions.length > 0 && (
        <div
          className="flex flex-wrap gap-1 rounded-control border p-2"
          aria-label="Változójavaslatok"
        >
          {suggestions.map((variable) => (
            <Button
              key={variable}
              type="button"
              size="xs"
              variant="outline"
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => complete(variable)}
            >
              {variable}
            </Button>
          ))}
        </div>
      )}
      <details className="rounded-control border p-3">
        <summary className="cursor-pointer text-sm font-medium">
          Elérhető változók és szűrők
        </summary>
        <p className="mt-2 text-sm text-muted-foreground">
          Írj két nyitó kapcsos zárójelet a változójavaslatokhoz. Tab beszúrja
          az elsőt.
        </p>
        <div className="mt-2 flex flex-wrap gap-1">
          {variables.map((variable) => (
            <Button
              key={variable}
              type="button"
              size="xs"
              variant="outline"
              onClick={() => insert(`{{ ${variable} }}`)}
            >
              {variable}
            </Button>
          ))}
        </div>
        <p className="mt-2 text-sm text-muted-foreground">
          Szűrők: markdown, linebreaksbr, css_string, default, length, join,
          lower, upper, trim, replace, sort.
        </p>
      </details>
    </div>
  );
}
