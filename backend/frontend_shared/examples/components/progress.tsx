import { useLabels, Progress } from "../../src";

export default function ProgressExample() {
  const en = useLabels().language === "en";
  return (
    <div className="flex flex-col gap-2">
      <Progress value={3} max={5} aria-label={en ? "Goals reached" : "Elért célok"} />
      <p className="text-sm text-muted-foreground">
        {en ? "You have reached three of your five goals." : "Öt célból hármat elértél."}
      </p>
    </div>
  );
}
