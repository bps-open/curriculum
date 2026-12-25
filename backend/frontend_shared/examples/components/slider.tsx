import { useState } from "react";
import { useLabels, Slider } from "../../src";

export default function SliderExample() {
  const en = useLabels().language === "en";
  const [value, setValue] = useState([50]);
  return (
    <div className="flex flex-col gap-2">
      <p className="text-sm font-semibold">
        {en ? "Focus" : "Fókusz"}{" "}
        <span className="font-normal text-muted-foreground">{value[0]}%</span>
      </p>
      <Slider aria-label={en ? "Focus" : "Fókusz"} value={value} onValueChange={setValue} />
    </div>
  );
}
