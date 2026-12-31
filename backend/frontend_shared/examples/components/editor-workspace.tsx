import { useEffect, useRef, useState, type RefObject } from "react";
import { BookOpen, PanelRight } from "lucide-react";
import {
  useLabels,
  ActionDialog,
  AdminPageHeader,
  AppFrame,
  Button,
  ContextSidebar,
  Field,
  Input,
  InspectorPanel,
  NavigationTree,
  PrimaryNavigation,
  PublishBar,
  PublishBarSlot,
  Select,
  StatusBadge,
  Textarea,
  useAutosave,
  useMediaQuery,
} from "../../src";

type Module = { id: string; name: string; description: string; grade: string };

type Leave = () => Promise<boolean>;

function Editor({
  module,
  onSaved,
  leave,
}: {
  module: Module;
  onSaved: (module: Module) => void;
  leave: RefObject<Leave | null>;
}) {
  const en = useLabels().language === "en";
  const wide = useMediaQuery("(min-width: 1281px)");
  const [draft, setDraft] = useState(module);
  const [published, setPublished] = useState(module);
  const [confirming, setConfirming] = useState(false);
  const { status, savedAt, flush } = useAutosave({
    value: draft,
    // A real application sends the draft to its server here.
    save: async (value) => {
      await new Promise((resolve) => setTimeout(resolve, 600));
      onSaved(value);
    },
  });
  // Choosing another module first saves this one.
  useEffect(() => {
    leave.current = flush;
  }, [leave, flush]);
  const changed = JSON.stringify(draft) !== JSON.stringify(published);
  const grades = ["9", "10"];
  return (
    <>
      <PublishBar
        state={status === "saved" ? (changed ? "draft" : "published") : status}
        savedAt={savedAt}
        hasPublished
        // Preview, conflicts and unpublishing: see the pattern "draft-and-publish".
        onPublish={async () => {
          if (await flush()) setConfirming(true);
        }}
      />
      <ActionDialog
        open={confirming}
        onOpenChange={setConfirming}
        title={en ? "Publish the module?" : "Közzéteszed a modult?"}
        description={
          en ? "Readers will see the current draft." : "Az olvasók a mostani piszkozatot fogják látni."
        }
        confirmLabel={en ? "Publish" : "Közzététel"}
        onConfirm={() => {
          setPublished(draft);
          setConfirming(false);
        }}
      >
        {null}
      </ActionDialog>
      <form className="flex max-w-3xl flex-col gap-6" onSubmit={(event) => event.preventDefault()}>
        <AdminPageHeader
          eyebrow={en ? "Module" : "Modul"}
          title={draft.name}
          status={
            changed && !wide ? (
              <StatusBadge tone="warning">{en ? "Unpublished changes" : "Közzé nem tett módosítások"}</StatusBadge>
            ) : (
              <StatusBadge tone="success">{en ? "Published" : "Közzétéve"}</StatusBadge>
            )
          }
        />
        <Field label={en ? "Name" : "Név"}>
          <Input value={draft.name} onChange={(event) => setDraft({ ...draft, name: event.target.value })} />
        </Field>
        <Field label={en ? "Grade" : "Évfolyam"}>
          <Select value={draft.grade} onChange={(event) => setDraft({ ...draft, grade: event.target.value })}>
            {grades.map((grade) => (
              <option key={grade} value={grade}>{en ? `Grade ${grade}` : `${grade}. évfolyam`}</option>
            ))}
          </Select>
        </Field>
        <Field label={en ? "Description" : "Leírás"}>
          <Textarea
            rows={6}
            value={draft.description}
            onChange={(event) => setDraft({ ...draft, description: event.target.value })}
          />
        </Field>
      </form>
    </>
  );
}

export default function EditorWorkspaceExample() {
  const en = useLabels().language === "en";
  const wide = useMediaQuery("(min-width: 1281px)");
  const leave = useRef<Leave>(null);
  const [modules, setModules] = useState<Module[]>(
    en
      ? [
          { id: "erzelmek", name: "Example Emotions", description: "We name what we feel.", grade: "9" },
          { id: "kapcsolatok", name: "Example Relationships", description: "We listen to each other.", grade: "9" },
          { id: "dontesek", name: "Example Decisions", description: "We weigh what matters to us.", grade: "10" },
        ]
      : [
          { id: "erzelmek", name: "Test Érzelmek", description: "Megnevezzük, amit érzünk.", grade: "9" },
          { id: "kapcsolatok", name: "Test Kapcsolatok", description: "Figyelünk egymásra.", grade: "9" },
          { id: "dontesek", name: "Test Döntések", description: "Mérlegeljük, mi fontos nekünk.", grade: "10" },
        ],
  );
  const [currentId, setCurrentId] = useState("erzelmek");
  // On a narrower screen the panel would cover the content, so it starts closed.
  const [panel, setPanel] = useState<boolean>();
  const panelOpen = panel ?? wide;
  const current = modules.find(({ id }) => id === currentId)!;
  return (
    <AppFrame
      layout="workspace"
      density="admin"
      mainId="tartalom"
      primaryNavigation={
        <PrimaryNavigation layout="workspace" aria-label={en ? "Applications" : "Alkalmazások"}>
          <Button variant="secondary" size="icon" aria-label={en ? "Curriculum" : "Tanterv"}>
            <BookOpen aria-hidden />
          </Button>
        </PrimaryNavigation>
      }
      context={
        <ContextSidebar layout="workspace" aria-label={en ? "Modules" : "Modulok"}>
          <NavigationTree
            current={currentId}
            scrollToCurrent={false}
            onSelect={async (node, event) => {
              event.preventDefault();
              if (modules.some(({ id }) => id === node.id) && (await leave.current?.())) setCurrentId(node.id);
            }}
            nodes={[
              {
                id: "area",
                label: en ? "Example Emotional literacy" : "Test Érzelmi intelligencia",
                href: "#/editor-workspace",
                count: modules.length,
                children: modules.map(({ id, name }) => ({ id, label: name, href: "#/editor-workspace" })),
              },
            ]}
          />
        </ContextSidebar>
      }
      header={
        <>
          <span>{en ? "Example programme" : "Test tanterv"} / {current.name}</span>
          <PublishBarSlot />
          {!panelOpen && (
            <Button
              variant="ghost"
              size="icon-xs"
              aria-label={en ? "Open properties" : "Tulajdonságok megnyitása"}
              onClick={() => setPanel(true)}
            >
              <PanelRight aria-hidden />
            </Button>
          )}
        </>
      }
      inspector={
        panelOpen && (
          <InspectorPanel title={en ? "Properties" : "Tulajdonságok"} onClose={() => setPanel(false)}>
            <dl className="mt-4 flex flex-col gap-4 text-sm">
              <div>
                <dt className="text-muted-foreground">{en ? "Owner" : "Felelős"}</dt>
                <dd>{en ? "Demo Dora" : "Test Dóra"}</dd>
              </div>
              <div>
                <dt className="text-muted-foreground">{en ? "Used by" : "Használja"}</dt>
                <dd>{en ? "3 teams" : "3 csapat"}</dd>
              </div>
            </dl>
          </InspectorPanel>
        )
      }
    >
      <Editor
        key={currentId}
        leave={leave}
        module={current}
        onSaved={(saved) =>
          setModules((all) => all.map((module) => (module.id === saved.id ? saved : module)))
        }
      />
    </AppFrame>
  );
}
