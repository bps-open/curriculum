import { Separator } from "../../src";

export default function SeparatorExample() {
  return (
    <div className="flex flex-col gap-4">
      <p>Első rész</p>
      <Separator />
      <p>Második rész</p>
    </div>
  );
}
