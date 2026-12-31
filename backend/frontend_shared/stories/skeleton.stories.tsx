import preview, { describe } from "../.storybook/preview";
import SkeletonExample from "../examples/components/skeleton";
import { Skeleton } from "../src";

const meta = preview.meta({
  title: "Visszajelzés/Skeleton",
  component: Skeleton,
  parameters: describe("skeleton"),
});

// The gallery's own example: the state and the handlers live there.
export const Example = meta.story({ name: "Példa", render: () => <SkeletonExample /> });
