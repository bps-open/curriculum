import preview, { describe } from "../.storybook/preview";
import SheetExample from "../examples/components/sheet";
import {
  Button,
  Field,
  Sheet,
  SheetBody,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
  Textarea,
} from "../src";

const meta = preview.meta({
  title: "02 Komponensek/Felugró felületek/Sheet",
  id: "visszajelzés-sheet",
  component: Sheet,
  parameters: describe("sheet"),
});

export const Example = meta.story({ name: "Megjegyzés írása", render: () => <SheetExample /> });
/** Megnyitva: telefonon alulról nyíló lap, nagyobb képernyőn középen álló ablak. */
export const Open = meta.story({
  name: "Nyitva",
  tags: ["!autodocs"],
  render: () => (
    <Sheet defaultOpen>
      <SheetContent>
        <SheetHeader>
          <SheetTitle>Új megjegyzés</SheetTitle>
          <SheetDescription>A csapatod látja majd.</SheetDescription>
        </SheetHeader>
        <SheetBody>
          <Field label="Megjegyzés">
            <Textarea />
          </Field>
        </SheetBody>
        <SheetFooter>
          <SheetClose asChild>
            <Button variant="outline">Mégse</Button>
          </SheetClose>
          <SheetClose asChild>
            <Button>Küldés</Button>
          </SheetClose>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  ),
});
/** Csak a tartalom görgethető, a cím és a gombok a helyükön maradnak. */
export const LongContent = meta.story({
  name: "Hosszú tartalom",
  render: () => (
    <Sheet>
      <SheetTrigger asChild>
        <Button variant="outline">Házirend elolvasása</Button>
      </SheetTrigger>
      <SheetContent>
        <SheetHeader>
          <SheetTitle>Házirend</SheetTitle>
          <SheetDescription>A csapat közös megállapodásai.</SheetDescription>
        </SheetHeader>
        <SheetBody>
          <ol className="flex list-decimal flex-col gap-4 pl-5">
            {Array.from({ length: 24 }, (_, index) => (
              <li key={index}>Meghallgatjuk egymást, és csak utána válaszolunk.</li>
            ))}
          </ol>
        </SheetBody>
        <SheetFooter>
          <SheetClose asChild>
            <Button>Elolvastam</Button>
          </SheetClose>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  ),
});
