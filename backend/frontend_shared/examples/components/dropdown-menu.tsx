import { ChevronDown, Copy, Trash2 } from "lucide-react";
import {
  useLabels,
  Button,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "../../src";

export default function DropdownMenuExample() {
  const en = useLabels().language === "en";
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="secondary">
          {en ? "More" : "További"} <ChevronDown aria-hidden />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start">
        <DropdownMenuItem>
          <Copy aria-hidden /> {en ? "Make a copy" : "Másolat készítése"}
        </DropdownMenuItem>
        <DropdownMenuItem
          disabled
          disabledReason={en ? "Permission required" : "Nincs jogod hozzá"}
        >
          {en ? "Publish" : "Közzététel"}
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem destructive>
          <Trash2 aria-hidden /> {en ? "Delete…" : "Törlés…"}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
