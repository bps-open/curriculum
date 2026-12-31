import { BookOpen, House } from "lucide-react";
import preview, { describe } from "../.storybook/preview";
import AppFrameExample from "../examples/components/app-frame";
import {
  AppFrame,
  ContextSidebar,
  InspectorPanel,
  NavigationItem,
  Page,
  PrimaryNavigation,
} from "../src";

const meta = preview.meta({
  title: "02 Komponensek/Elrendezés/AppFrame",
  id: "navigáció-és-oldal-appframe",
  component: AppFrame,
  subcomponents: { PrimaryNavigation, ContextSidebar, InspectorPanel },
  parameters: { ...describe("app-frame"), layout: "fullscreen" },
});

export const Example = meta.story({ name: "Szerkesztői munkaterület", render: () => <AppFrameExample /> });
/** Az alsó menüs, egyhasábos keret: tanulói és általános oldalakhoz. */
export const App = meta.story({
  name: "Tanulói keret",
  parameters: { screen: "phone" },
  render: () => (
    <AppFrame
      primaryNavigation={
        <PrimaryNavigation as="nav" aria-label="Főmenü">
          <NavigationItem active>Ma</NavigationItem>
          <NavigationItem>Modulok</NavigationItem>
        </PrimaryNavigation>
      }
      mobileHeader={
        <header className="flex min-h-14 items-center border-b px-4 font-semibold md:hidden">Test iskola</header>
      }
      bottomNavigation={
        <nav aria-label="Alsó menü" className="fixed inset-x-0 bottom-0 flex justify-around border-t bg-background md:hidden">
          <NavigationItem mobile active>
            <House aria-hidden className="size-5" /> Ma
          </NavigationItem>
          <NavigationItem mobile>
            <BookOpen aria-hidden className="size-5" /> Modulok
          </NavigationItem>
        </nav>
      }
    >
      <Page type="overview">
        <Page.Header title="Ma" />
        <Page.Body>
          <p>Ma két feladatod van.</p>
        </Page.Body>
      </Page>
    </AppFrame>
  ),
});
