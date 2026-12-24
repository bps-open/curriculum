import { Badge } from "../../src";

export default function BadgeExample() {
  return (
    <div className="flex flex-wrap gap-3">
      <Badge>Tervezet</Badge>
      <Badge variant="outline">Archív</Badge>
      <Badge variant="success">Ellenőrzött</Badge>
      <Badge variant="info">Új</Badge>
      <Badge variant="warning">Nyitott</Badge>
      <Badge variant="destructive">Hibás</Badge>
    </div>
  );
}
