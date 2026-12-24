import { useState } from "react";
import { ImageUpload } from "../../src";

export default function ImageUploadExample() {
  const [src, setSrc] = useState<string | null>(null);
  const [focus, setFocus] = useState({ x: 50, y: 50 });
  const [alt, setAlt] = useState("");
  return (
    <ImageUpload
      src={src}
      focus={focus}
      onFocusChange={setFocus}
      alt={alt}
      onAltChange={setAlt}
      onSelectFile={(file) => setSrc(URL.createObjectURL(file))}
      onRemove={() => setSrc(null)}
    />
  );
}
