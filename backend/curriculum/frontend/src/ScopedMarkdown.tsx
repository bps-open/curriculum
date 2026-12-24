import Markdown, { defaultUrlTransform } from "react-markdown";
import type { ComponentProps } from "react";
import { readingScope } from "./api";
import { curriculumImagePath } from "./CurriculumImages";

export default function ScopedMarkdown(props: ComponentProps<typeof Markdown>) {
  return (
    <Markdown
      {...props}
      urlTransform={(url) => {
        const image = curriculumImagePath(url);
        const editor =
          document.getElementById("curriculum-app")?.dataset.mode === "editor";
        const scope = editor ? "preview" : readingScope(window.location.search);
        if (scope !== "public" && image) return `${image}?scope=${scope}`;
        if (scope !== "public" && url.startsWith("/curriculum/browse/")) {
          const link = new URL(url, window.location.origin);
          if (!link.searchParams.has("scope"))
            link.searchParams.set("scope", scope);
          return link.pathname + link.search + link.hash;
        }
        return defaultUrlTransform(url);
      }}
    />
  );
}
