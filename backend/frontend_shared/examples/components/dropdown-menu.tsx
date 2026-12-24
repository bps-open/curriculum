import { ChevronDown, Copy, Trash2 } from "lucide-react";
import {
  Button,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "../../src";

export default function DropdownMenuExample() {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="secondary">
          További <ChevronDown aria-hidden />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start">
        <DropdownMenuItem>
          <Copy aria-hidden /> Másolat készítése
        </DropdownMenuItem>
        <DropdownMenuItem disabled disabledReason="Nincs jogod hozzá">
          Közzététel
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem destructive>
          <Trash2 aria-hidden /> Törlés…
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
