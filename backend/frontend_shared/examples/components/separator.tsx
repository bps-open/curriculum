import { useLabels, Separator } from "../../src";

export default function SeparatorExample() {
  const en = useLabels().language === "en";
  return (
    <div className="flex flex-col gap-4">
      <p>{en ? "Part one" : "Első rész"}</p>
      <Separator />
      <p>{en ? "Part two" : "Második rész"}</p>
    </div>
  );
}
