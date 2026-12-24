import { PageHeader } from "@bps/ui/react";
import {
  createContext,
  useContext,
  type ComponentProps,
  type ReactNode,
} from "react";

/** The pillar/stage/year filters, placed under the page title instead of above it. */
export const ScopeFilters = createContext<ReactNode>(null);

export function ViewHeader(props: ComponentProps<typeof PageHeader>) {
  const filters = useContext(ScopeFilters);
  return (
    <>
      <PageHeader {...props} />
      {filters}
    </>
  );
}
