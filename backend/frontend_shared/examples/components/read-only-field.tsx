import { ReadOnlyField } from "../../src";

export default function ReadOnlyFieldExample() {
  return (
    <ReadOnlyField
      label="Azonosító"
      value="test-modul-1"
      help="A rendszer adja, nem módosítható."
      onCopy={() => void navigator.clipboard.writeText("test-modul-1")}
    />
  );
}
