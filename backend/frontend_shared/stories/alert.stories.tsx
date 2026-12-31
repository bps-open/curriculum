import { CheckCircle2, CircleAlert, Info, TriangleAlert } from "lucide-react";
import preview, { describe } from "../.storybook/preview";
import AlertExample from "../examples/components/alert";
import { Alert, AlertDescription, AlertTitle, Button } from "../src";

const meta = preview.meta({
  title: "02 Komponensek/Visszajelzés/Alert",
  id: "visszajelzés-alert",
  component: Alert,
  parameters: describe("alert"),
  args: {
    children: (
      <>
        <Info aria-hidden />
        <AlertTitle>Csak te látod</AlertTitle>
        <AlertDescription>A piszkozatot közzététel után látják mások.</AlertDescription>
      </>
    ),
  },
  argTypes: {
    variant: {
      control: "select",
      options: ["default", "info", "success", "warning", "destructive"],
    },
    children: { control: false },
  },
});

export const Example = meta.story({ name: "Tájékoztatás, siker, figyelmeztetés, hiba", render: () => <AlertExample /> });
export const Information = meta.story({ name: "Tájékoztatás", args: { variant: "info" } });
export const Success = meta.story({
  name: "Siker",
  args: {
    variant: "success",
    children: (
      <>
        <CheckCircle2 aria-hidden />
        <AlertTitle>Beadtad a feladatot</AlertTitle>
      </>
    ),
  },
});
export const Warning = meta.story({
  name: "Figyelmeztetés",
  args: {
    variant: "warning",
    children: (
      <>
        <TriangleAlert aria-hidden />
        <AlertTitle>Hamarosan lejár a határidő</AlertTitle>
      </>
    ),
  },
});
/** A képernyőolvasó azonnal felolvassa. A leírás a teendőt mondja meg. */
export const Failure = meta.story({
  name: "Hiba",
  args: {
    variant: "destructive",
    children: (
      <>
        <CircleAlert aria-hidden />
        <AlertTitle>Nem sikerült menteni</AlertTitle>
        <AlertDescription>Ellenőrizd a kapcsolatot, és próbáld újra.</AlertDescription>
      </>
    ),
  },
});
/** A gomb a szöveg alatt áll, a teendő így egy helyen van. */
export const WithAction = meta.story({
  name: "Művelettel, keskeny helyen",
  render: () => (
    <div className="max-w-72">
      <Alert variant="warning">
        <TriangleAlert aria-hidden />
        <AlertTitle>Két diáknak nincs mentora</AlertTitle>
        <AlertDescription>
          Az első találkozó hétfőn lesz.
          <Button size="xs" variant="outline" className="mt-3">
            Mentor választása
          </Button>
        </AlertDescription>
      </Alert>
    </div>
  ),
});
