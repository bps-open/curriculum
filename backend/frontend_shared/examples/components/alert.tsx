import { CheckCircle2, CircleAlert, Info, TriangleAlert } from "lucide-react";
import { useLabels, Alert, AlertDescription, AlertTitle } from "../../src";

export default function AlertExample() {
  const en = useLabels().language === "en";
  return (
    <div className="flex flex-col gap-3">
      <Alert variant="info">
        <Info aria-hidden />
        <AlertTitle>{en ? "Only you can see this" : "Csak te látod"}</AlertTitle>
        <AlertDescription>
          {en
            ? "Others can see your draft once you publish it."
            : "A piszkozatot közzététel után látják mások."}
        </AlertDescription>
      </Alert>
      <Alert variant="success">
        <CheckCircle2 aria-hidden />
        <AlertTitle>{en ? "Assignment submitted" : "Beadtad a feladatot"}</AlertTitle>
      </Alert>
      <Alert variant="warning">
        <TriangleAlert aria-hidden />
        <AlertTitle>{en ? "Deadline approaching" : "Hamarosan lejár a határidő"}</AlertTitle>
        <AlertDescription>
          {en ? "Submit your assignment by 16:00 today." : "Ma 16:00-ig adhatod be a feladatot."}
        </AlertDescription>
      </Alert>
      <Alert variant="destructive">
        <CircleAlert aria-hidden />
        <AlertTitle>{en ? "Save failed" : "Nem sikerült menteni"}</AlertTitle>
        <AlertDescription>
          {en
            ? "Check your connection and try again."
            : "Ellenőrizd a kapcsolatot, és próbáld újra."}
        </AlertDescription>
      </Alert>
    </div>
  );
}
