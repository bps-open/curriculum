import { useEffect, useRef, useState } from "react";
import { RotateCw, X } from "lucide-react";
import {
  useLabels,
  Button,
  Field,
  Input,
  List,
  Progress,
  StatusBadge,
  formatFileSize,
} from "../../src";

type Upload = {
  id: number;
  name: string;
  size: number;
  progress: number;
  status: "uploading" | "done" | "failed" | "refused";
  /** Only for the demo: this one breaks off the first time. */
  breaks?: boolean;
};
const maxSize = 10 * 1024 * 1024;

export default function FileUploadExample() {
  const { language } = useLabels();
  const en = language === "en";
  const [uploads, setUploads] = useState<Upload[]>([]);
  const nextId = useRef(1);
  const input = useRef<HTMLInputElement>(null);
  const busy = uploads.some(({ status }) => status === "uploading");

  // A real application sends each file and gets its progress from the request.
  useEffect(() => {
    if (!busy) return;
    const timer = setInterval(
      () =>
        setUploads((all) =>
          all.map((item) => {
            if (item.status !== "uploading") return item;
            if (item.breaks && item.progress >= 60) return { ...item, status: "failed", breaks: false };
            const progress = Math.min(100, item.progress + 20);
            return { ...item, progress, status: progress === 100 ? "done" : "uploading" };
          }),
        ),
      400,
    );
    return () => clearInterval(timer);
  }, [busy]);

  const add = (files: { name: string; size: number; breaks?: boolean }[]) =>
    setUploads((all) => [
      ...all,
      ...files.map(({ name, size, breaks }) => ({
        id: nextId.current++,
        name,
        size,
        breaks,
        progress: 0,
        status: size > maxSize ? ("refused" as const) : ("uploading" as const),
      })),
    ]);
  const retry = (id: number) =>
    setUploads((all) => all.map((item) => (item.id === id ? { ...item, progress: 0, status: "uploading" } : item)));
  const remove = (id: number) => {
    setUploads((all) => all.filter((item) => item.id !== id));
    input.current?.focus();
  };

  const badge = {
    done: <StatusBadge tone="success">{en ? "Uploaded" : "Feltöltve"}</StatusBadge>,
    failed: <StatusBadge tone="destructive">{en ? "Interrupted" : "Megszakadt"}</StatusBadge>,
    refused: <StatusBadge tone="destructive">{en ? "Too large" : "Túl nagy"}</StatusBadge>,
  };
  const done = uploads.filter(({ status }) => status === "done").length;
  return (
    <div className="flex max-w-xl flex-col gap-4">
      <Field
        label={en ? "Attachments" : "Csatolmányok"}
        help={en ? "PDF, JPG or PNG, up to 10 MB each." : "PDF, JPG vagy PNG, egyenként legfeljebb 10 MB."}
      >
        <Input
          ref={input}
          type="file"
          multiple
          accept=".pdf,.jpg,.png"
          onChange={(event) => {
            add(Array.from(event.target.files ?? []));
            event.target.value = "";
          }}
        />
      </Field>
      <Button
        type="button"
        variant="outline"
        className="self-start"
        onClick={() =>
          add([
            { name: en ? "report.pdf" : "beszamolo.pdf", size: 1_400_000 },
            { name: en ? "schedule.pdf" : "program.pdf", size: 3_100_000, breaks: true },
            { name: en ? "photos.pdf" : "fenykepek.pdf", size: 24_000_000 },
          ])
        }
      >
        {en ? "Add three sample files" : "Három próbafájl hozzáadása"}
      </Button>
      {uploads.length > 0 && (
        <List aria-label={en ? "Files" : "Fájlok"}>
          {uploads.map((item) => (
            <li key={item.id} className="flex items-center gap-2 py-2">
              <div className="flex min-w-0 flex-1 flex-col gap-1">
                <span className="font-semibold break-words">{item.name}</span>
                <span className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
                  {formatFileSize(item.size, language)}
                  {item.status === "uploading" ? `${item.progress}%` : badge[item.status]}
                </span>
                {item.status === "uploading" && (
                  <Progress value={item.progress} aria-label={en ? `Uploading ${item.name}` : `Feltöltés: ${item.name}`} />
                )}
                {item.status === "failed" && (
                  <span className="text-sm text-destructive">
                    {en ? "The connection was lost. The file is still here." : "Megszakadt a kapcsolat. A fájl megvan, újrapróbálhatod."}
                  </span>
                )}
                {item.status === "refused" && (
                  <span className="text-sm text-destructive">
                    {en ? "Choose a file under 10 MB." : "Válassz 10 MB-nál kisebb fájlt."}
                  </span>
                )}
              </div>
              {item.status === "failed" && (
                <Button type="button" size="xs" variant="outline" onClick={() => retry(item.id)}>
                  <RotateCw aria-hidden /> {en ? "Try again" : "Újra"}
                </Button>
              )}
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label={en ? `Remove ${item.name}` : `Eltávolítás: ${item.name}`}
                onClick={() => remove(item.id)}
              >
                <X aria-hidden />
              </Button>
            </li>
          ))}
        </List>
      )}
      <p role="status" className="text-sm text-muted-foreground">
        {uploads.length > 0 && (en ? `${done} of ${uploads.length} files uploaded` : `${uploads.length} fájlból ${done} feltöltve`)}
      </p>
    </div>
  );
}
