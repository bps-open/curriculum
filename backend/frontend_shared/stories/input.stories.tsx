import preview, { describe } from "../.storybook/preview";
import InputExample from "../examples/components/input";
import { Input } from "../src";

const meta = preview.meta({
  title: "02 Komponensek/Adatbevitel/Input",
  id: "űrlap-input-és-textarea",
  component: Input,
  parameters: describe("input"),
  args: { "aria-label": "Cím", placeholder: "Adj címet a feladatnak" },
});

export const Example = meta.story({ name: "Szöveg, e-mail-cím és szám", render: () => <InputExample /> });
export const Empty = meta.story({ name: "Üres" });
/** A keret és a szöveg is jelzi: a hibaüzenetet a Field írja ki. */
export const Invalid = meta.story({
  name: "Hibás",
  args: { "aria-invalid": true, defaultValue: "?" },
});
/** Átmenetileg nem szerkeszthető, például mentés közben. */
export const Disabled = meta.story({
  name: "Tiltott",
  args: { disabled: true, defaultValue: "Mentés közben nem szerkeszthető" },
});
/** Egy sorban marad, a végét a mezőn belül görgetve lehet elolvasni. */
export const LongValue = meta.story({
  name: "Hosszú érték",
  args: { defaultValue: "Test Tavaszi projekthét a mikroiskolák közös kertjében és a Duna-parton" },
  decorators: [(Story) => <div className="max-w-64"><Story /></div>],
});
