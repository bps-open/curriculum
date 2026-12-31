import { useLabels, AdminPageHeader, Button, StatusBadge } from "../../src";

export default function AdminPageHeaderExample() {
  const en = useLabels().language === "en";
  return (
    <AdminPageHeader
      eyebrow={en ? "Module" : "Modul"}
      title={en ? "Example Emotions" : "Test Érzelmek"}
      status={<StatusBadge tone="success">{en ? "Published" : "Közzétéve"}</StatusBadge>}
      actions={
        <>
          <Button variant="outline" size="xs">{en ? "Preview" : "Előnézet"}</Button>
          <Button size="xs">{en ? "Edit" : "Szerkesztés"}</Button>
        </>
      }
    />
  );
}
