/// <reference types="vite/client" />
import { useEffect, useState, type ComponentType } from "react";
import { createRoot } from "react-dom/client";
import { DensityContext, LabelsProvider, ToastProvider, type UILanguage } from "../src";
import { entries } from "./catalog";
import { FormGallery } from "./form-gallery";
import { AdminGallery, Gallery, LanguageForm, WorkspaceGallery } from "./gallery";
import "./gallery.css";

// The browser test's page: ?example=<id> or ?layout=<name>, with lang and density.
const examples = import.meta.glob<ComponentType>("./components/*.tsx", {
  eager: true,
  import: "default",
});
const params = new URLSearchParams(location.search);
const layout = params.get("layout");
const entry = entries.find(({ id }) => id === params.get("example"));
const density = params.get("density") === "admin" ? "admin" : undefined;

function Example({ id, framed }: { id: string; framed?: boolean }) {
  const Component = examples[`./components/${id}.tsx`];
  const Frame = framed ? "div" : "main";
  return (
    <DensityContext.Provider value={density}>
      <Frame data-density={density} className={framed ? undefined : "p-5 sm:p-8"}>
        <Component />
      </Frame>
    </DensityContext.Provider>
  );
}

function Harness() {
  const [language, setLanguage] = useState<UILanguage>(params.get("lang") === "en" ? "en" : "hu");
  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);
  return (
    <LabelsProvider language={language}>
      {entry ? (
        <Example id={entry.id} framed={entry.framed} />
      ) : layout === "labels" ? (
        <LanguageForm toggle={() => setLanguage(language === "en" ? "hu" : "en")} />
      ) : layout === "workspace" ? (
        <WorkspaceGallery />
      ) : layout === "form" ? (
        <FormGallery />
      ) : layout === "admin" ? (
        <ToastProvider>
          <AdminGallery />
        </ToastProvider>
      ) : (
        <Gallery />
      )}
    </LabelsProvider>
  );
}

createRoot(document.getElementById("root")!).render(<Harness />);
