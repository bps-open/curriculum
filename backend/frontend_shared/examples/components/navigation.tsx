import { BookOpen, House } from "lucide-react";
import { NavigationItem } from "../../src";

export default function NavigationItemExample() {
  return (
    <nav aria-label="Példa menü" className="flex max-w-60 flex-col gap-1">
      <NavigationItem asChild active>
        <a href="#/navigation">
          <House aria-hidden className="size-4" /> Kezdőlap
        </a>
      </NavigationItem>
      <NavigationItem asChild>
        <a href="#/navigation">
          <BookOpen aria-hidden className="size-4" /> Modulok
        </a>
      </NavigationItem>
    </nav>
  );
}
