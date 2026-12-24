import { Checkbox, SearchSelect } from "@bps/ui/react";
import type { PublicationOptions, PublicationSelection } from "./api";

const goalBlocks = [
  "pillar_summary",
  "pillar_description",
  "general_goals",
  "stage_goals",
  "year_goals",
];
const groups = [
  { title: "Kiadvány", keys: ["cover", "intro", "contents"] },
  { title: "Pillér és célok", keys: goalBlocks },
  {
    title: "Tanulási ívek és modulok",
    keys: [
      "programme",
      "module",
      "module_goals",
      "lessons",
      "assessment",
      "rubric",
      "sources",
    ],
  },
];

function initialSections(options: PublicationOptions) {
  return Object.fromEntries(
    options.pillars.map((pillar) => [
      pillar.id,
      pillar.sections
        .filter((part) => ["preamble", "Vízió", "Összegzés"].includes(part.key))
        .map((part) => part.key),
    ]),
  );
}

export function initialSelection(
  options: PublicationOptions,
): PublicationSelection {
  return {
    pillars: null,
    years: null,
    excluded_modules: [],
    blocks: options.blocks
      .filter(
        (block) =>
          !["general_goals", "stage_goals", "year_goals"].includes(block.key),
      )
      .map((block) => block.key),
    pillar_sections: initialSections(options),
  };
}

export function Toggle({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (value: boolean) => void;
}) {
  return (
    <label className="flex min-w-0 cursor-pointer items-start gap-2 text-sm">
      <Checkbox
        checked={checked}
        onCheckedChange={(value) => onChange(value === true)}
      />
      <span>{label}</span>
    </label>
  );
}

function toggle<T>(items: T[], value: T, checked: boolean) {
  return checked
    ? [...new Set([...items, value])]
    : items.filter((item) => item !== value);
}

export function SourceSelection({
  options,
  selection,
  change,
}: {
  options: PublicationOptions;
  selection: PublicationSelection;
  change: (selection: PublicationSelection) => void;
}) {
  const pillars = options.pillars.map((pillar) => pillar.id);
  const years = options.years;
  return (
    <div className="flex flex-col gap-3">
      <div>
        <h3 className="mb-2 text-sm font-medium">Pillérek</h3>
        <div className="flex flex-col gap-2">
          <Toggle
            label="Összes pillér"
            checked={selection.pillars === null}
            onChange={(checked) =>
              change({ ...selection, pillars: checked ? null : [] })
            }
          />
          {options.pillars.map((pillar) => (
            <Toggle
              key={pillar.id}
              label={pillar.name}
              checked={
                selection.pillars === null ||
                selection.pillars.includes(pillar.id)
              }
              onChange={(checked) =>
                change({
                  ...selection,
                  pillars: toggle(
                    selection.pillars ?? pillars,
                    pillar.id,
                    checked,
                  ),
                  pillar_sections: {
                    ...initialSections(options),
                    ...selection.pillar_sections,
                  },
                })
              }
            />
          ))}
        </div>
      </div>
      <div>
        <h3 className="mb-2 text-sm font-medium">Évfolyamok</h3>
        <div className="flex flex-wrap gap-3">
          <Toggle
            label="Összes évfolyam"
            checked={selection.years === null}
            onChange={(checked) =>
              change({ ...selection, years: checked ? null : [] })
            }
          />
          {years.map((year) => (
            <Toggle
              key={year}
              label={`${year}.`}
              checked={
                selection.years === null || selection.years.includes(year)
              }
              onChange={(checked) =>
                change({
                  ...selection,
                  years: toggle(selection.years ?? years, year, checked),
                })
              }
            />
          ))}
        </div>
      </div>
    </div>
  );
}

export function ContentSelection({
  options,
  selection,
  change,
}: {
  options: PublicationOptions;
  selection: PublicationSelection;
  change: (selection: PublicationSelection) => void;
}) {
  const selected = options.pillars.filter(
    (p) => selection.pillars === null || selection.pillars.includes(p.id),
  );
  const modules = options.modules.filter(
    (module) =>
      selection.excluded_modules.includes(module.id) ||
      ((selection.pillars === null ||
        module.pillars.some((p) => selection.pillars!.includes(p))) &&
        (selection.years === null ||
          module.years.some((year) => selection.years!.includes(year)))),
  );
  const labels = new Map(
    options.blocks.map((block) => [block.key, block.label]),
  );
  return (
    <div className="flex flex-col gap-4">
      {groups.map((group) => (
        <section key={group.title} className="flex flex-col gap-2">
          <h3 className="text-sm font-semibold">{group.title}</h3>
          {group.keys
            .filter((key) => labels.has(key))
            .map((key) => (
              <Toggle
                key={key}
                label={labels.get(key)!}
                checked={selection.blocks.includes(key)}
                onChange={(checked) =>
                  change({
                    ...selection,
                    blocks: toggle(selection.blocks, key, checked),
                  })
                }
              />
            ))}
          {group.title === "Pillér és célok" &&
            selection.blocks.includes("pillar_description") &&
            selected.map((pillar) => (
              <details key={pillar.id} className="rounded-control border p-2">
                <summary className="cursor-pointer text-sm font-medium">
                  {pillar.name} · leírás szakaszai
                </summary>
                <div className="mt-2 flex flex-col gap-2">
                  {pillar.sections.map((part) => (
                    <Toggle
                      key={part.key}
                      label={part.label}
                      checked={(
                        selection.pillar_sections[pillar.id] ?? []
                      ).includes(part.key)}
                      onChange={(checked) =>
                        change({
                          ...selection,
                          pillar_sections: {
                            ...selection.pillar_sections,
                            [pillar.id]: toggle(
                              selection.pillar_sections[pillar.id] ?? [],
                              part.key,
                              checked,
                            ),
                          },
                        })
                      }
                    />
                  ))}
                  {!pillar.sections.length && (
                    <p className="text-sm text-muted-foreground">
                      Nincs közzétett leírás.
                    </p>
                  )}
                </div>
              </details>
            ))}
        </section>
      ))}
      <SearchSelect
        label="Kihagyott modulok"
        multiple
        options={modules
          .map((m) => ({
            value: m.id,
            label: `${m.name}${m.years.length ? ` · ${m.years.join(", ")}. évf.` : ""}`,
          }))
          .concat(
            selection.excluded_modules
              .filter((id) => !modules.some((m) => m.id === id))
              .map((id) => ({ value: id, label: id })),
          )}
        value={selection.excluded_modules}
        onValueChange={(excluded_modules) =>
          change({ ...selection, excluded_modules })
        }
      />
      <p className="text-sm text-muted-foreground">
        A forráshoz illeszkedő új modulok automatikusan bekerülnek, a
        kihagyottak nélkül.
      </p>
    </div>
  );
}
