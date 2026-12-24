import { Progress } from "../../src";

export default function ProgressExample() {
  return (
    <div className="flex flex-col gap-2">
      <Progress value={3} max={5} aria-label="Elért célok" />
      <p className="text-sm text-muted-foreground">Öt célból hármat elértél.</p>
    </div>
  );
}
