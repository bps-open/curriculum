import { useState } from "react";
import { FileListField } from "../../src";

export default function FileListFieldExample() {
  const [files, setFiles] = useState<File[]>([]);
  return (
    <FileListField
      label="Csatolmányok"
      optional
      accept=".pdf,.jpg,.png"
      help="Legfeljebb 5 fájl, egyenként 10 MB."
      error={files.length > 5 ? "Legfeljebb 5 fájlt csatolj." : undefined}
      files={files}
      onChange={setFiles}
    />
  );
}
