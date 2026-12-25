import { useState } from "react";
import { House } from "lucide-react";
import {
  useLabels,
  AppFrame,
  Button,
  ContextSidebar,
  InspectorPanel,
  NavigationItem,
  PrimaryNavigation,
  Page,
} from "../../src";

export default function AppFrameExample() {
  const en = useLabels().language === "en";
  const [panel, setPanel] = useState(true);
  return (
    <AppFrame
      layout="workspace"
      tabTitleSuffix="Campus"
      mainId="tartalom"
      primaryNavigation={
        <PrimaryNavigation layout="workspace" aria-label={en ? "Applications" : "Alkalmazások"}>
          <Button variant="ghost" size="icon" aria-label={en ? "Home" : "Kezdőlap"}>
            <House aria-hidden />
          </Button>
        </PrimaryNavigation>
      }
      context={
        <ContextSidebar layout="workspace" aria-label={en ? "Modules" : "Modulok"}>
          <NavigationItem active>{en ? "Example Emotions" : "Test Érzelmek"}</NavigationItem>
          <NavigationItem>{en ? "Example Relationships" : "Test Kapcsolatok"}</NavigationItem>
        </ContextSidebar>
      }
      header={<strong>{en ? "Example Emotions" : "Test Érzelmek"}</strong>}
      inspector={
        panel && (
          <InspectorPanel
            title={en ? "Relationships" : "Kapcsolatok"}
            onClose={() => setPanel(false)}
          >
            <p>
              {en
                ? "Two goals are linked to this module."
                : "Két cél kapcsolódik ehhez a modulhoz."}
            </p>
          </InspectorPanel>
        )
      }
    >
      <Page type="detail">
        <Page.Header title={en ? "Example Emotions" : "Test Érzelmek"} />
        <Page.Body>
          <p>{en ? "Page content goes here." : "Itt van az oldal tartalma."}</p>
          {!panel && (
            <Button variant="outline" onClick={() => setPanel(true)}>
              {en ? "Open relationships" : "Kapcsolatok megnyitása"}
            </Button>
          )}
        </Page.Body>
      </Page>
    </AppFrame>
  );
}
