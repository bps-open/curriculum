import {
  useLabels,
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
  const en = useLabels().language === "en";
  return (
    <Sheet>
      <SheetTrigger asChild>
        <Button variant="outline">{en ? "Write a note" : "Megjegyzés írása"}</Button>
      </SheetTrigger>
      <SheetContent>
        <SheetHeader>
          <SheetTitle>{en ? "New note" : "Új megjegyzés"}</SheetTitle>
          <SheetDescription>
            {en ? "Your team will see this." : "A csapatod látja majd."}
          </SheetDescription>
        </SheetHeader>
        <SheetBody>
          <Field label={en ? "Note" : "Megjegyzés"}>
            <Textarea autoFocus />
          </Field>
        </SheetBody>
        <SheetFooter>
          <SheetClose asChild>
            <Button variant="outline">{en ? "Cancel" : "Mégse"}</Button>
          </SheetClose>
          <SheetClose asChild>
            <Button>{en ? "Send" : "Küldés"}</Button>
          </SheetClose>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}
