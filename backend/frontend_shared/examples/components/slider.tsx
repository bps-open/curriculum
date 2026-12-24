import { useState } from "react";
import { Slider } from "../../src";

export default function SliderExample() {
  const [value, setValue] = useState([50]);
  return (
    <div className="flex flex-col gap-2">
      <p className="text-sm font-semibold">
        Fókusz <span className="font-normal text-muted-foreground">{value[0]}%</span>
      </p>
      <Slider aria-label="Fókusz" value={value} onValueChange={setValue} />
    </div>
  );
}
