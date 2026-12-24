import { StatusBadge } from "../../src";

export default function StatusBadgeExample() {
  return (
    <div className="flex flex-wrap gap-3">
      <StatusBadge tone="success">Elfogadva</StatusBadge>
      <StatusBadge tone="warning">Lejárt</StatusBadge>
      <StatusBadge tone="destructive">Elutasítva</StatusBadge>
      <StatusBadge tone="info">Folyamatban</StatusBadge>
      <StatusBadge tone="default">Tervezet</StatusBadge>
    </div>
  );
}
