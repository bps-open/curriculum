import {
  useLabels,
  AdminPageHeader,
  AdminSection,
  Button,
  DescriptionList,
  EmptyState,
  HistoryList,
  StatusBadge,
} from "../../src";

export default function AdminLayoutExample() {
  const en = useLabels().language === "en";
  return (
    <div className="flex flex-col gap-6">
      <AdminPageHeader
        eyebrow={en ? "Module" : "Modul"}
        title={en ? "Example Emotions" : "Test Érzelmek"}
        status={<StatusBadge tone="success">{en ? "Published" : "Közzétéve"}</StatusBadge>}
        actions={<Button size="xs">{en ? "Edit" : "Szerkesztés"}</Button>}
      />
      <AdminSection title={en ? "Details" : "Adatok"}>
        <DescriptionList
          items={[
            { label: en ? "Grade" : "Évfolyam", value: en ? "9" : "9." },
            { label: en ? "Sessions" : "Foglalkozás", value: 6 },
            { label: en ? "Note" : "Megjegyzés", value: "" },
          ]}
        />
      </AdminSection>
      <AdminSection title={en ? "History" : "Előzmények"}>
        <HistoryList
          entries={[
            {
              id: 1,
              title: en ? "Title changed" : "Cím módosítva",
              meta: en
                ? "Demo Dora · 10 December 2026, 14:12"
                : "Test Dóra · 2026. december 10., 14:12",
              reason: en ? "Shortened the title." : "Rövidebb lett.",
              attachments: [{ id: 1, name: "demo.pdf", href: "#/admin-layout" }],
            },
          ]}
        />
      </AdminSection>
      <AdminSection title={en ? "Attachments" : "Csatolmányok"}>
        <EmptyState
          message={en ? "No attachments yet." : "Még nincs csatolmány."}
          action={
            <Button variant="secondary" size="xs">
              {en ? "Upload" : "Feltöltés"}
            </Button>
          }
        />
      </AdminSection>
    </div>
  );
}
