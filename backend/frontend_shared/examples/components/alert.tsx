import { CheckCircle2, CircleAlert, Info } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "../../src";

export default function AlertExample() {
  return (
    <div className="flex flex-col gap-3">
      <Alert variant="info">
        <Info aria-hidden />
        <AlertTitle>Csak te látod</AlertTitle>
        <AlertDescription>A piszkozatot közzététel után látják mások.</AlertDescription>
      </Alert>
      <Alert variant="success">
        <CheckCircle2 aria-hidden />
        <AlertTitle>Beadtad a feladatot</AlertTitle>
      </Alert>
      <Alert variant="destructive">
        <CircleAlert aria-hidden />
        <AlertTitle>Nem sikerült menteni</AlertTitle>
        <AlertDescription>Ellenőrizd a kapcsolatot, és próbáld újra.</AlertDescription>
      </Alert>
    </div>
  );
}
