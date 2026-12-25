import { BookOpen, House } from "lucide-react";
import { useLabels, NavigationItem } from "../../src";

export default function NavigationItemExample() {
  const en = useLabels().language === "en";
  return (
    <nav aria-label={en ? "Example menu" : "Példa menü"} className="flex max-w-60 flex-col gap-1">
      <NavigationItem asChild active>
        <a href="#/navigation">
          <House aria-hidden className="size-4" /> {en ? "Home" : "Kezdőlap"}
        </a>
      </NavigationItem>
      <NavigationItem asChild>
        <a href="#/navigation">
          <BookOpen aria-hidden className="size-4" /> {en ? "Modules" : "Modulok"}
        </a>
      </NavigationItem>
    </nav>
  );
}
