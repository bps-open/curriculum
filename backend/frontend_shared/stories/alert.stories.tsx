import { CircleAlert, Info, TriangleAlert } from "lucide-react";
import preview, { describe } from "../.storybook/preview";
import AlertExample from "../examples/components/alert";
import { Alert, AlertDescription, AlertTitle } from "../src";

const meta = preview.meta({
  title: "Visszajelzés/Alert",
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

export const Information = meta.story({ name: "Tájékoztatás", args: { variant: "info" } });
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
export const Failure = meta.story({
  name: "Hiba",
  args: {
    variant: "destructive",
    children: (
      <>
        <CircleAlert aria-hidden />
        <AlertTitle>Nem sikerült menteni</AlertTitle>
      </>
    ),
  },
});

// The gallery's own example: the state and the handlers live there.
export const Example = meta.story({ name: "Példa", render: () => <AlertExample /> });
