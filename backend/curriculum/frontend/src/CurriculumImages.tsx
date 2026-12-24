import { readingScope } from "./api";
const localImage =
  /^(?:https:\/\/admin\.budapestschool\.org)?(\/curriculum\/images\/[^/<>\s?#]+\/[a-f0-9]{64}\/(?:image\.(?:png|jpg))?)$/;
const markdownImage = /!\[([^\]\n]*)\]\(<?([^<>\s)]+)(?=[>\s)])/g;

export function curriculumImagePath(value: string) {
  const origin = window.location.origin;
  return localImage.exec(value.startsWith(origin + "/") ? value.slice(origin.length) : value)?.[1];
}

export function CurriculumImagePreviews({ value }: { value: unknown }) {
  if (typeof value !== "string") return null;
  const direct = curriculumImagePath(value);
  const images = direct
    ? [{ alt: "Csatolt kép", src: direct }]
    : [...value.matchAll(markdownImage)].flatMap(([, alt, url]) => {
        const src = curriculumImagePath(url);
        return src ? [{ alt, src }] : [];
      });
  if (!images.length) return null;
  const scope =
    document.getElementById("curriculum-app")?.dataset.mode === "editor"
      ? "preview"
      : readingScope(window.location.search);
  return (
    <div className="my-2 flex flex-wrap gap-3">
      {images.map(({ alt, src }, index) => (
        <img
          key={`${src}-${index}`}
          src={scope === "public" ? src : `${src}?scope=${scope}`}
          alt={alt}
          loading="lazy"
          className="max-h-80 max-w-full object-contain"
        />
      ))}
    </div>
  );
}
