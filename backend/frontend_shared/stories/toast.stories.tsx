import { useEffect } from "react";
import preview, { describe } from "../.storybook/preview";
import ToastExample from "../examples/components/toast";
import { ToastProvider, useToast } from "../src";

function ShowAll() {
  const toast = useToast();
  useEffect(() => {
    toast({ kind: "error", message: "Nem sikerült menteni. Próbáld újra." });
    toast({ kind: "info", message: "Új változat érhető el." });
    toast({ message: "Elmentettük a változásokat." });
  }, [toast]);
  return <div className="min-h-64" />;
}

const meta = preview.meta({
  title: "02 Komponensek/Visszajelzés/Toast",
  id: "visszajelzés-toast",
  component: ToastProvider,
  parameters: describe("toast"),
});

export const Example = meta.story({ name: "Visszajelzés egy művelet után", render: () => <ToastExample /> });
/** Mindhárom fajta egyszerre. Legfeljebb három üzenet látszik, a hiba bezárásig marad. */
export const Shown = meta.story({
  name: "Látható üzenetek",
  tags: ["!autodocs"],
  render: () => (
    <ToastProvider>
      <ShowAll />
    </ToastProvider>
  ),
});
