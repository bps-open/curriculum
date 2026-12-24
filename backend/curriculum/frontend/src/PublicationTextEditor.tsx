import { Button, Field, Input } from "@bps/ui/react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { useDirty } from "./Content";
import { PublicationHtmlPreview } from "./PublicationHtmlPreview";
import { PublicationTemplateCode } from "./PublicationTemplateCode";
import {
  ContentSelection,
  SourceSelection,
  Toggle,
} from "./PublicationSelection";
import {
  publicationTemplate,
  savePublicationTemplate,
  type Publication,
  type PublicationTemplateConfig,
  type PublicationDefinition,
  type PublicationOptions,
} from "./api";

function TemplateForm({
  code,
  publication,
  config,
  options,
  saved,
  onDirtyChange,
}: {
  code: string;
  publication: Publication;
  config: PublicationTemplateConfig;
  options: PublicationOptions;
  saved: () => void;
  onDirtyChange: (dirty: boolean) => void;
}) {
  const client = useQueryClient();
  const [base] = useState(config);
  const [template, setTemplate] = useState(base.template);
  const [definition, setDefinition] = useState<PublicationDefinition>({
    title: base.title,
    automatic: base.automatic,
    selection: base.selection,
  });
  const dirty =
    template !== base.template ||
    definition.title !== base.title ||
    definition.automatic !== base.automatic ||
    JSON.stringify(definition.selection) !== JSON.stringify(base.selection);
  const markClean = useDirty(dirty);
  useEffect(() => {
    onDirtyChange(dirty);
    return () => onDirtyChange(false);
  }, [dirty, onDirtyChange]);
  const save = useMutation({
    mutationFn: () =>
      savePublicationTemplate(
        code,
        publication.key,
        base.revision,
        template,
        definition,
      ),
    onSuccess: (result) => {
      markClean();
      client.setQueryData(
        ["curriculum", code, "publication-template", publication.key, true],
        result,
      );
      void client.invalidateQueries({
        queryKey: ["curriculum", code, "publications", true],
      });
      saved();
    },
  });
  const changeSelection = (selection: PublicationDefinition["selection"]) =>
    setDefinition((previous) => ({ ...previous, selection }));
  return (
    <form
      className="flex min-w-0 flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        if (dirty && !save.isPending) save.mutate();
      }}
    >
      <div className="grid min-w-0 items-start gap-5 lg:grid-cols-[minmax(300px,0.95fr)_minmax(0,1.25fr)]">
        <fieldset
          disabled={save.isPending}
          className="flex min-w-0 flex-col gap-4"
        >
          <Field label="Kiadvány neve">
            <Input
              required
              maxLength={160}
              value={definition.title}
              onChange={(event) =>
                setDefinition((previous) => ({
                  ...previous,
                  title: event.target.value,
                }))
              }
            />
          </Field>
          <details className="rounded-control border p-3">
            <summary className="cursor-pointer font-semibold">
              Forrás és évfolyamok
            </summary>
            <div className="mt-3">
              <SourceSelection
                options={options}
                selection={definition.selection}
                change={changeSelection}
              />
            </div>
          </details>
          <details className="rounded-control border p-3">
            <summary className="cursor-pointer font-semibold">
              Mi kerüljön a kiadványba?
            </summary>
            <div className="mt-3">
              <ContentSelection
                options={options}
                selection={definition.selection}
                change={changeSelection}
              />
            </div>
          </details>
          <PublicationTemplateCode
            value={template}
            onChange={setTemplate}
            disabled={save.isPending}
          />
          <Toggle
            label="Automatikus PDF-frissítés közzétételkor"
            checked={definition.automatic}
            onChange={(automatic) =>
              setDefinition((previous) => ({ ...previous, automatic }))
            }
          />
          {save.error && (
            <p role="alert" className="text-sm text-destructive">
              {save.error.message}
            </p>
          )}
        </fieldset>
        <div className="min-w-0 lg:sticky lg:top-2">
          <PublicationHtmlPreview
            code={code}
            publication={publication.key}
            template={template}
            selection={definition.selection}
          />
        </div>
      </div>
      <div className="sticky bottom-0 z-10 flex flex-wrap items-center justify-between gap-2 border-t bg-background py-3">
        <span role="status" className="text-sm text-muted-foreground">
          {dirty ? "Mentetlen módosítások" : "Minden módosítás mentve"}
        </span>
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant="outline"
            disabled={!dirty || save.isPending}
            onClick={() => {
              setTemplate(base.template);
              setDefinition({
                title: base.title,
                automatic: base.automatic,
                selection: base.selection,
              });
            }}
          >
            Visszaállítás
          </Button>
          <Button
            type="submit"
            disabled={
              !dirty ||
              save.isPending ||
              !definition.title.trim() ||
              !definition.selection.blocks.length ||
              !template.trim()
            }
          >
            {save.isPending ? "Mentés…" : "Mentés és PDF frissítése"}
          </Button>
        </div>
      </div>
    </form>
  );
}

export function PublicationTextEditor({
  code,
  publication,
  options,
  saved,
  onDirtyChange,
}: {
  code: string;
  publication: Publication;
  options: PublicationOptions;
  saved: () => void;
  onDirtyChange: (dirty: boolean) => void;
}) {
  const query = useQuery({
    queryKey: [
      "curriculum",
      code,
      "publication-template",
      publication.key,
      true,
    ],
    queryFn: () => publicationTemplate(code, publication.key),
    staleTime: 0,
    refetchOnMount: "always",
    refetchOnWindowFocus: false,
  });
  if (query.isSuccess && query.isFetchedAfterMount)
    return (
      <TemplateForm
        key={query.data.revision}
        code={code}
        publication={publication}
        config={query.data}
        options={options}
        saved={saved}
        onDirtyChange={onDirtyChange}
      />
    );
  if (query.isError)
    return (
      <p role="alert">
        {query.error.message}{" "}
        <Button variant="outline" onClick={() => void query.refetch()}>
          Újrapróbálás
        </Button>
      </p>
    );
  return <p role="status">Sablon betöltése…</p>;
}
