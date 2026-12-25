import { type ReactNode } from "react";
import { Paperclip, X } from "lucide-react";
import { Button } from "./button";
import { Field } from "./field";
import { Input } from "./input";
import { useLabels, type UILanguage } from "./labels";
import { cn } from "./utils";

/** "1,2 MB", "340 kB": the size of a chosen file. */
export function formatFileSize(bytes: number, language: UILanguage = "hu"): string {
  if (bytes >= 1024 * 1024) {
    return `${(bytes / (1024 * 1024)).toLocaleString(language, { maximumFractionDigits: 1 })} MB`;
  }
  return `${Math.max(1, Math.round(bytes / 1024))} kB`;
}

/**
 * Files to send with a form (documents of a change). Each pick adds to the list,
 * each listed file can be taken out until the form is sent; the caller keeps the
 * list and checks count, type and size. The backend has the last word.
 */
export function FileListField({
  label,
  files,
  onChange,
  accept,
  help,
  error,
  optional = false,
  disabled = false,
  className,
}: {
  label: ReactNode;
  files: File[];
  onChange: (files: File[]) => void;
  /** The input's accept list: ".pdf,.jpg,image/png". */
  accept?: string;
  /** The limits: "Legfeljebb 5 fájl, egyenként 10 MB." */
  help?: ReactNode;
  error?: ReactNode;
  optional?: boolean;
  disabled?: boolean;
  className?: string;
}) {
  const labels = useLabels();
  return (
    <div className={cn("flex min-w-0 flex-col gap-2", className)}>
      <Field label={label} optional={optional} help={help} error={error}>
        <Input
          type="file"
          multiple
          accept={accept}
          disabled={disabled}
          onChange={(event) => {
            const picked = Array.from(event.target.files ?? []);
            // Clear the input, so the same file can be picked again after removal.
            event.target.value = "";
            if (picked.length > 0) onChange([...files, ...picked]);
          }}
        />
      </Field>
      {files.length > 0 && (
        <ul className="flex flex-col gap-1" aria-label={labels.selectedFiles}>
          {files.map((file, index) => (
            <li
              key={`${file.name}-${index}`}
              className="flex items-center gap-2 rounded-md border px-2 py-1 text-sm"
            >
              <Paperclip
                aria-hidden
                className="size-3.5 shrink-0 text-muted-foreground"
              />
              <span className="min-w-0 flex-1 truncate">{file.name}</span>
              <span className="shrink-0 text-xs text-muted-foreground">
                {formatFileSize(file.size, labels.language)}
              </span>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                disabled={disabled}
                aria-label={labels.removeFile(file.name)}
                onClick={() =>
                  onChange(files.filter((_, other) => other !== index))
                }
              >
                <X aria-hidden className="size-4" />
              </Button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
