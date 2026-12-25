import { useLabels, Skeleton } from "../../src";

export default function SkeletonExample() {
  const en = useLabels().language === "en";
  return (
    <div role="status" aria-label={en ? "Loading" : "Betöltés"} className="flex flex-col gap-3">
      <Skeleton className="h-6 w-1/3" />
      <Skeleton className="h-4 w-full" />
      <Skeleton className="h-4 w-2/3" />
    </div>
  );
}
