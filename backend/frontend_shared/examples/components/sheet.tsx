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
} from "../../src";

export default function SheetExample() {
  return (
    <Sheet>
      <SheetTrigger asChild>
        <Button variant="outline">Megjegyzés írása</Button>
      </SheetTrigger>
      <SheetContent>
        <SheetHeader>
          <SheetTitle>Új megjegyzés</SheetTitle>
          <SheetDescription>A csapatod látja majd.</SheetDescription>
        </SheetHeader>
        <SheetBody>
          <Field label="Megjegyzés">
            <Textarea autoFocus />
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
  );
}
