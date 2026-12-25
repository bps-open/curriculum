import { useState } from "react";
import { useLabels, ImageFocusPicker } from "../../src";

export default function ImageFocusPickerExample() {
  const en = useLabels().language === "en";
  const image = `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="800"><rect width="1200" height="800" fill="#dbeafe"/><path d="M0 620L340 210L640 620L920 300L1200 620V800H0" fill="#365e47"/><circle cx="930" cy="150" r="80" fill="#f2bf56"/></svg>')}`;

  const [focus, setFocus] = useState({ x: 50, y: 50 });
  return (
    <ImageFocusPicker
      label={en ? "Cover image" : "Borítókép"}
      src={image}
      alt={en ? "Sunlit mountains" : "Hegyek napsütésben"}
      value={focus}
      onChange={setFocus}
      previews={[
        { label: en ? "Desktop preview (16:9)" : "Asztali előnézet (16:9)", aspectRatio: 16 / 9 },
        { label: en ? "Mobile preview (4:3)" : "Mobil előnézet (4:3)", aspectRatio: 4 / 3 },
      ]}
    />
  );
}
