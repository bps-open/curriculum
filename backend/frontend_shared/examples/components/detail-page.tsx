import { useState } from "react";
import { ArrowLeft, Ellipsis } from "lucide-react";
import {
  useLabels,
  ActionDialog,
  AdminPageHeader,
  AdminSection,
  AppFrame,
  Button,
  DescriptionList,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  EmptyState,
  HistoryList,
  ReasonField,
  StatusBadge,
  type HistoryEntry,
} from "../../src";

export default function DetailPageExample() {
  const en = useLabels().language === "en";
  const [archived, setArchived] = useState(false);
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [history, setHistory] = useState<HistoryEntry[]>([
    {
      id: 1,
      title: en ? "Title changed" : "Cím módosítva",
      meta: en ? "Demo Dora · 10 December 2026, 14:12" : "Test Dóra · 2026. december 10., 14:12",
      reason: en ? "Shortened the title." : "Rövidebb lett.",
      attachments: [{ id: 1, name: "demo.pdf", href: "#/detail-page" }],
    },
  ]);
  const close = () => {
    setOpen(false);
    setReason("");
  };
  return (
    // A real application has its navigation around the page.
    <AppFrame primaryNavigation={null} className="md:pl-0" density="admin" width="full">
      <main className="flex flex-col gap-6">
        <a
          href="#/admin-list"
          className="inline-flex items-center gap-1 self-start text-sm font-medium text-link hover:underline"
        >
          <ArrowLeft aria-hidden className="size-4" /> {en ? "Modules" : "Modulok"}
        </a>
        <AdminPageHeader
          eyebrow={en ? "Module" : "Modul"}
          title={en ? "Example Emotions" : "Test Érzelmek"}
          status={
            archived ? (
              <StatusBadge tone="default">{en ? "Archived" : "Archivált"}</StatusBadge>
            ) : (
              <StatusBadge tone="success">{en ? "Published" : "Közzétéve"}</StatusBadge>
            )
          }
          actions={
            <>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="outline" size="icon-xs" aria-label={en ? "More actions" : "További műveletek"}>
                    <Ellipsis aria-hidden />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem
                    destructive
                    disabled={archived}
                    disabledReason={en ? "Already archived" : "Már archiválva van"}
                    onSelect={() => setOpen(true)}
                  >
                    {en ? "Archive…" : "Archiválás…"}
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
              <Button size="xs">{en ? "Edit" : "Szerkesztés"}</Button>
            </>
          }
        />
        <AdminSection title={en ? "Details" : "Adatok"}>
          <DescriptionList
            items={[
              { label: en ? "Grade" : "Évfolyam", value: en ? "9" : "9." },
              { label: en ? "Sessions" : "Foglalkozás", value: 6 },
              { label: en ? "Owner" : "Felelős", value: en ? "Demo Dora" : "Test Dóra" },
              { label: en ? "Note" : "Megjegyzés", value: "" },
            ]}
          />
        </AdminSection>
        <AdminSection
          title={en ? "Attachments" : "Csatolmányok"}
          actions={
            <Button variant="outline" size="xs">{en ? "Upload" : "Feltöltés"}</Button>
          }
        >
          <EmptyState message={en ? "No attachments yet." : "Még nincs csatolmány."} />
        </AdminSection>
        <AdminSection title={en ? "History" : "Előzmények"}>
          <HistoryList entries={history} />
        </AdminSection>
        <ActionDialog
          open={open}
          onOpenChange={close}
          title={en ? "Archive this module?" : "Archiválod a modult?"}
          description={
            en ? "Teams can no longer choose it." : "A csapatok többé nem választhatják."
          }
          confirmLabel={en ? "Archive" : "Archiválás"}
          variant="destructive"
          confirmDisabled={!reason.trim()}
          dirty={reason !== ""}
          onConfirm={() => {
            setArchived(true);
            setHistory([
              { id: 2, title: en ? "Archived" : "Archiválva", meta: en ? "Demo Dora · just now" : "Test Dóra · most", reason },
              ...history,
            ]);
            close();
          }}
        >
          <ReasonField value={reason} onChange={setReason} />
        </ActionDialog>
      </main>
    </AppFrame>
  );
}
