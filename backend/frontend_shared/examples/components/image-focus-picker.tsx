import { useState } from "react";
import { ImageFocusPicker } from "../../src";

const image = `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="800"><rect width="1200" height="800" fill="#dbeafe"/><path d="M0 620L340 210L640 620L920 300L1200 620V800H0" fill="#365e47"/><circle cx="930" cy="150" r="80" fill="#f2bf56"/></svg>')}`;

export default function ImageFocusPickerExample() {
  const [focus, setFocus] = useState({ x: 50, y: 50 });
  return (
    <ImageFocusPicker
      label="Borítókép"
      src={image}
      alt="Hegyek napsütésben"
      value={focus}
      onChange={setFocus}
      previews={[
        { label: "Asztali előnézet (16:9)", aspectRatio: 16 / 9 },
        { label: "Mobil előnézet (4:3)", aspectRatio: 4 / 3 },
      ]}
    />
  );
}
