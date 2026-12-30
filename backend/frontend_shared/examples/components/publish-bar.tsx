import { useState, type ComponentProps } from "react";
import { PublishBar, useLabels } from "../../src";

export default function PublishBarExample() {
  const en = useLabels().language === "en";
  const [message, setMessage] = useState("");
  const [justNow] = useState(() => new Date());
  const [longAgo] = useState(() => new Date(2026, 11, 28, 14, 2));
  const say = (hu: string, english: string) => () => setMessage(en ? english : hu);
  const states: [string, Partial<ComponentProps<typeof PublishBar>> & Pick<ComponentProps<typeof PublishBar>, "state" | "hasPublished">][] = [
    [en ? "Everything published" : "Minden közzétéve", { state: "published", hasPublished: true }],
    [en ? "Typing or saving" : "Szerkesztés, mentés", {
      state: "saving",
      hasPublished: true,
      onUndo: say("Visszavonás", "Undo"),
      onRedo: say("Újra", "Redo"),
      canRedo: false,
    }],
    [en ? "Draft of a published page" : "Piszkozat, van közzétett változat", {
      state: "draft",
      hasPublished: true,
      item: en ? "Example module" : "Test modul",
    }],
    [en ? "Never published" : "Piszkozat, még sosem volt közzétéve", { state: "draft", hasPublished: false }],
    [en ? "Conflict" : "Ütközés", { state: "paused", hasPublished: true }],
    [en ? "Save failed" : "Sikertelen mentés", { state: "failed", hasPublished: true }],
  ];
  return (
    <div className="flex flex-col gap-6">
      {states.map(([title, props]) => (
        <div key={title} className="flex min-w-0 flex-col gap-2">
          <h3 className="text-sm font-semibold">{title}</h3>
          {/* On a page it stands in the header, see "Piszkozat és közzététel". */}
          <PublishBar
            className="static border"
            label={title}
            savedAt={props.state === "published" ? longAgo : justNow}
            onPublish={say("Közzététel…", "Publish…")}
            onPreview={say("Előnézet", "Preview")}
            onDiscard={say("Piszkozat elvetése…", "Discard draft…")}
            onChangeAudience={say("Közönség módosítása…", "Change audience…")}
            onUnpublish={say("Közzététel visszavonása…", "Unpublish…")}
            {...props}
          />
        </div>
      ))}
      <p className="text-sm text-muted-foreground">
        {en ? "Last action: " : "Utolsó művelet: "}{message || "–"}
      </p>
    </div>
  );
}
