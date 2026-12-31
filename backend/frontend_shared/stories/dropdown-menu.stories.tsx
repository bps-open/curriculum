import { ChevronDown, Ellipsis } from "lucide-react";
import preview, { describe } from "../.storybook/preview";
import DropdownMenuExample from "../examples/components/dropdown-menu";
import {
  Button,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "../src";

const meta = preview.meta({
  title: "02 Komponensek/Műveletek/DropdownMenu",
  id: "műveletek-dropdownmenu",
  component: DropdownMenu,
  subcomponents: { DropdownMenuContent, DropdownMenuItem },
  parameters: describe("dropdown-menu"),
});

export const Example = meta.story({ name: "Modul műveletei", render: () => <DropdownMenuExample /> });
/** Nyitott menü tiltott menüponttal: az ok a felirat mellett áll. */
export const Open = meta.story({
  name: "Nyitva",
  tags: ["!autodocs"],
  render: () => (
    <div className="min-h-64">
      <DropdownMenu defaultOpen modal={false}>
        <DropdownMenuTrigger asChild>
          <Button variant="secondary">
            További <ChevronDown aria-hidden />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start">
          <DropdownMenuItem>Másolat készítése</DropdownMenuItem>
          <DropdownMenuItem disabled disabledReason="Nincs jogod hozzá">
            Közzététel
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem destructive>Törlés…</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  ),
});
/** Csak ikon: a gombnak `aria-label` kell. Egy táblázat soraiban ez a szokásos. */
export const IconTrigger = meta.story({
  name: "Ikongombból",
  render: () => (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" aria-label="Műveletek: Test Érzelmek">
          <Ellipsis aria-hidden />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start">
        <DropdownMenuItem>Átnevezés…</DropdownMenuItem>
        <DropdownMenuItem>Áthelyezés…</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  ),
});
