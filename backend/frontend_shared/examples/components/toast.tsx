import { Button, ToastProvider, useToast } from "../../src";

function Actions() {
  const toast = useToast();
  return (
    <div className="flex flex-wrap gap-3">
      <Button onClick={() => toast({ message: "Elmentettük a változásokat." })}>Siker</Button>
      <Button variant="outline" onClick={() => toast({ kind: "info", message: "Új változat érhető el." })}>
        Tájékoztatás
      </Button>
      <Button variant="outline" onClick={() => toast({ kind: "error", message: "Nem sikerült menteni." })}>
        Hiba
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
