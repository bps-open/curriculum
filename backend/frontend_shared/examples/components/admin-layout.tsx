import {
  AdminPageHeader,
  AdminSection,
  Button,
  DescriptionList,
  EmptyState,
  HistoryList,
  StatusBadge,
} from "../../src";

export default function AdminLayoutExample() {
  return (
    <div className="flex flex-col gap-6">
      <AdminPageHeader
        eyebrow="Modul"
        title="Test Érzelmek"
        status={<StatusBadge tone="success">Közzétéve</StatusBadge>}
        actions={<Button size="xs">Szerkesztés</Button>}
      />
      <AdminSection title="Adatok">
        <DescriptionList
          items={[
            { label: "Évfolyam", value: "9." },
            { label: "Foglalkozás", value: 6 },
            { label: "Megjegyzés", value: "" },
          ]}
        />
      </AdminSection>
      <AdminSection title="Előzmények">
        <HistoryList
          entries={[
            { id: 1, title: "Cím módosítva", meta: "Test Dóra · 2026. december 10., 14:12", reason: "Rövidebb lett." },
          ]}
        />
      </AdminSection>
      <AdminSection title="Csatolmányok">
        <EmptyState message="Még nincs csatolmány." action={<Button variant="secondary" size="xs">Feltöltés</Button>} />
      </AdminSection>
    </div>
  );
}
