import preview, { describe } from "../.storybook/preview";
import SkeletonExample from "../examples/components/skeleton";
import { Skeleton } from "../src";

const meta = preview.meta({
  title: "02 Komponensek/Visszajelzés/Skeleton",
  id: "visszajelzés-skeleton",
  component: Skeleton,
  parameters: describe("skeleton"),
});

export const Example = meta.story({ name: "Szöveg betöltése", render: () => <SkeletonExample /> });
/** A váz a leendő sorok magasságát követi, így az oldal nem ugrál. */
export const Rows = meta.story({
  name: "Lista betöltése",
  render: () => (
    <div role="status" aria-label="Betöltés" className="flex flex-col divide-y">
      {[0, 1, 2].map((row) => (
        <div key={row} className="flex min-h-14 items-center justify-between gap-6">
          <Skeleton className="h-4 w-1/2" />
          <Skeleton className="h-4 w-16" />
        </div>
      ))}
    </div>
  ),
});
