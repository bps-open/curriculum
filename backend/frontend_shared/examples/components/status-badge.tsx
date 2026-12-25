import { useLabels, StatusBadge } from "../../src";

export default function StatusBadgeExample() {
  const en = useLabels().language === "en";
  return (
    <div className="flex flex-wrap gap-3">
      <StatusBadge tone="success">{en ? "Accepted" : "Elfogadva"}</StatusBadge>
      <StatusBadge tone="warning">{en ? "Expired" : "Lejárt"}</StatusBadge>
      <StatusBadge tone="destructive">{en ? "Rejected" : "Elutasítva"}</StatusBadge>
      <StatusBadge tone="info">{en ? "In progress" : "Folyamatban"}</StatusBadge>
      <StatusBadge tone="default">{en ? "Draft" : "Tervezet"}</StatusBadge>
    </div>
  );
}
