import { useLabels, Button, EmptyState } from "../../src";

export default function EmptyStateExample() {
  const en = useLabels().language === "en";
  return (
    <EmptyState
      message={
        en
          ? "No modules yet. Create the first one or copy an existing one."
          : "Még nincs modul. Hozd létre az elsőt, vagy másolj egy meglévőt."
      }
      action={<Button size="sm">{en ? "New module" : "Új modul"}</Button>}
    />
  );
}
