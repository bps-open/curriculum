import { useLabels, AdminSection, Button, DescriptionList, EmptyState } from "../../src";

export default function AdminSectionExample() {
  const en = useLabels().language === "en";
  return (
    <div className="flex flex-col gap-6">
      <AdminSection
        title={en ? "Details" : "Adatok"}
        actions={
          <Button variant="outline" size="xs">{en ? "Edit" : "Szerkesztés"}</Button>
        }
      >
        <DescriptionList
          items={[
            { label: en ? "Grade" : "Évfolyam", value: en ? "9" : "9." },
            { label: en ? "Sessions" : "Foglalkozás", value: 6 },
          ]}
        />
      </AdminSection>
      <AdminSection title={en ? "Attachments" : "Csatolmányok"}>
        <EmptyState message={en ? "No attachments yet." : "Még nincs csatolmány."} />
      </AdminSection>
    </div>
  );
}
