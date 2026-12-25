import { useLabels, ReadOnlyField } from "../../src";

export default function ReadOnlyFieldExample() {
  const en = useLabels().language === "en";
  return (
    <ReadOnlyField
      label={en ? "Identifier" : "Azonosító"}
      value="test-modul-1"
      help={en ? "Assigned by the system and read-only." : "A rendszer adja, nem módosítható."}
      onCopy={() => void navigator.clipboard.writeText("test-modul-1")}
    />
  );
}
