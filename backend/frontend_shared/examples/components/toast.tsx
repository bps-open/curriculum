import { useLabels, Button, ToastProvider, useToast } from "../../src";

function Actions() {
  const en = useLabels().language === "en";
  const toast = useToast();
  return (
    <div className="flex flex-wrap gap-3">
      <Button
        onClick={() => toast({ message: en ? "Changes saved." : "Elmentettük a változásokat." })}
      >
        {en ? "Success" : "Siker"}
      </Button>
      <Button
        variant="outline"
        onClick={() =>
          toast({
            kind: "info",
            message: en ? "A new version is available." : "Új változat érhető el.",
          })
        }
      >
        {en ? "Information" : "Tájékoztatás"}
      </Button>
      <Button
        variant="outline"
        onClick={() =>
          toast({ kind: "error", message: en ? "Save failed." : "Nem sikerült menteni." })
        }
      >
        {en ? "Error" : "Hiba"}
      </Button>
    </div>
  );
}

// A ToastProvider egyszer kell, az alkalmazás gyökerében.
export default function ToastExample() {
  return (
    <ToastProvider>
      <Actions />
    </ToastProvider>
  );
}
