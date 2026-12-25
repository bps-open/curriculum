import { useLabels, Badge } from "../../src";

export default function BadgeExample() {
  const en = useLabels().language === "en";
  return (
    <div className="flex flex-wrap gap-3">
      <Badge>{en ? "Draft" : "Tervezet"}</Badge>
      <Badge variant="outline">{en ? "Archived" : "Archív"}</Badge>
      <Badge variant="success">{en ? "Verified" : "Ellenőrzött"}</Badge>
      <Badge variant="info">{en ? "New" : "Új"}</Badge>
      <Badge variant="warning">{en ? "Open" : "Nyitott"}</Badge>
      <Badge variant="destructive">{en ? "Invalid" : "Hibás"}</Badge>
    </div>
  );
}
