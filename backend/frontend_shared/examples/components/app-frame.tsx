import { useState } from "react";
import { House } from "lucide-react";
import {
  AppFrame,
  Button,
  ContextSidebar,
  InspectorPanel,
  NavigationItem,
  PrimaryNavigation,
} from "../../src";

export default function AppFrameExample() {
  const [panel, setPanel] = useState(true);
  return (
    <AppFrame
      layout="workspace"
      mainId="tartalom"
      primaryNavigation={
        <PrimaryNavigation layout="workspace" aria-label="Alkalmazások">
          <Button variant="ghost" size="icon" aria-label="Kezdőlap">
            <House aria-hidden />
          </Button>
        </PrimaryNavigation>
      }
      context={
        <ContextSidebar layout="workspace" aria-label="Modulok">
          <NavigationItem active>Test Érzelmek</NavigationItem>
          <NavigationItem>Test Kapcsolatok</NavigationItem>
        </ContextSidebar>
      }
      header={<strong>Test Érzelmek</strong>}
      inspector={
        panel && (
          <InspectorPanel title="Kapcsolatok" onClose={() => setPanel(false)}>
            <p>Két cél kapcsolódik ehhez a modulhoz.</p>
          </InspectorPanel>
        )
      }
    >
      <p>Itt van az oldal tartalma.</p>
      {!panel && (
        <Button variant="outline" onClick={() => setPanel(true)}>
          Kapcsolatok megnyitása
        </Button>
      )}
    </AppFrame>
  );
}
