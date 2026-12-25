import { useState } from "react";
import { useLabels, FileListField } from "../../src";

export default function FileListFieldExample() {
  const en = useLabels().language === "en";
  const [files, setFiles] = useState<File[]>([new File(["Example"], "demo.pdf")]);
  return (
    <FileListField
      label={en ? "Attachments" : "Csatolmányok"}
      optional
      accept=".pdf,.jpg,.png"
      help={en ? "Up to 5 files, 10 MB each." : "Legfeljebb 5 fájl, egyenként 10 MB."}
      error={
        files.length > 5
          ? en
            ? "Attach at most 5 files."
            : "Legfeljebb 5 fájlt csatolj."
          : undefined
      }
      files={files}
      onChange={setFiles}
    />
  );
}
