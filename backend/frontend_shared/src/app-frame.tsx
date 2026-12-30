import { InsideMain, TabTitleSuffix } from "./main-landmark";
import { useLabels } from "./labels";
import type { ComponentProps, ReactNode } from "react";
import { DensityContext, useScreenDensity } from "./density";
import { X } from "lucide-react";
import { SaveStatusProvider } from "./save-status";
import { Button } from "./button";
import { cn } from "./utils";

type Layout = "app" | "workspace";
type RegionProps = ComponentProps<"aside"> & {
  layout?: Layout;
  collapsed?: boolean;
  as?: "aside" | "nav";
};

export function PrimaryNavigation({
  layout = "app",
  collapsed = false,
  className,
  as: Comp = "aside",
  ...props
}: RegionProps) {
  return (
    <Comp
      className={cn(
        layout === "workspace"
          ? "bps-primary-rail"
          : "fixed inset-y-0 left-0 z-10 hidden w-60 flex-col gap-6 border-r bg-background px-4 py-6 md:flex",
        layout === "app" &&
          collapsed &&
          "lg:w-18 lg:items-center lg:gap-6 lg:px-3 lg:py-5",
        className,
      )}
      {...props}
    />
  );
}
export function ContextSidebar({
  layout = "app",
  className,
  ...props
}: RegionProps) {
  return (
    <aside
      className={cn(
        layout === "workspace"
          ? "bps-context-sidebar"
          : "fixed inset-y-0 left-18 z-10 hidden w-[248px] flex-col gap-5 overflow-y-auto border-r bg-background px-4 py-6 lg:flex",
        className,
      )}
      {...props}
    />
  );
}

type AppFrameProps = {
  layout?: Layout;
  primaryNavigation: ReactNode;
  context?: ReactNode;
  /** The breadcrumb bar; put a SaveStatusSlot in it where drafts save themselves. */
  header?: ReactNode;
  mobileHeader?: ReactNode;
  bottomNavigation?: ReactNode;
  inspector?: ReactNode;
  mainId?: string;
  /** App name appended to the browser title of nested Page headers. */
  tabTitleSuffix?: string;
  contentClassName?: string;
  /**
   * `full`: staff (admin) pages use the whole width beside the navigation,
   * left-aligned with 16px padding, instead of the centred reading column.
   */
  width?: "default" | "full";
  /**
   * The density mode of the route (design system v24): sizes come from the
   * CSS variables in tailwind.css. Omitted: comfortable. `admin` applies
   * from 768px; on a phone the content is comfortable (useScreenDensity).
   */
  density?: "comfortable" | "compact" | "admin";
  className?: string;
  children: ReactNode;
};

/** Slots are rendered UI, never routes, viewers or feature state. */
export function AppFrame(props: AppFrameProps) {
  return (
    <SaveStatusProvider>
      <Frame {...props} />
    </SaveStatusProvider>
  );
}

function Frame({
  layout = "app",
  primaryNavigation,
  context,
  header,
  mobileHeader,
  bottomNavigation,
  inspector,
  mainId,
  tabTitleSuffix = "",
  contentClassName,
  width = "default",
  density: requestedDensity,
  className,
  children,
}: AppFrameProps) {
  const density = useScreenDensity(requestedDensity);
  // Only the content takes the route's density (and the portals opened from
  // it, through DensityContext). The navigation and the breadcrumb bar stay
  // the same on every page.
  const content = (
    <DensityContext.Provider value={density}>
      <TabTitleSuffix.Provider value={tabTitleSuffix}>{children}</TabTitleSuffix.Provider>
    </DensityContext.Provider>
  );
  if (layout === "workspace")
    return (
      <div className={cn("bps-workspace-frame", className)}>
        {primaryNavigation}
        {context}
        <div className="bps-main-column">
          {header && <header className="bps-workspace-bar">{header}</header>}
          <div
            className={cn(
              "bps-workspace-columns",
              !inspector && "panel-closed",
            )}
          >
            <main
              data-density={density}
              id={mainId}
              tabIndex={0}
              className={cn("bps-workspace-content", contentClassName)}
            >
              <InsideMain.Provider value={true}>{content}</InsideMain.Provider>
            </main>
            {inspector}
          </div>
        </div>
      </div>
    );
  return (
    <div
      className={cn(
        "flex min-h-dvh flex-col md:pl-60",
        context && "lg:pl-[320px]",
        // The height of the header bar, for sticky elements inside the page.
        header && "lg:[--sticky-top:4rem]",
        // Work mode: the grey canvas fills the page; the frame's own bars stay white.
        density === "admin" && "bg-bps-gray-0",
        className,
      )}
    >
      {mobileHeader}
      {primaryNavigation}
      {context}
      {header && (
        <div className="sticky top-0 z-10 hidden h-16 min-w-0 items-center gap-3 border-b bg-background/95 px-6 backdrop-blur lg:flex">
          {header}
        </div>
      )}
      <div
        data-density={density}
        className={cn(
          "bps-app-content mx-auto flex w-full max-w-screen-sm flex-1 flex-col px-4 pt-5 pb-28 md:max-w-5xl md:px-10 md:pt-12 md:pb-16",
          header && "lg:pt-8",
          width === "full" && "md:mx-0 md:max-w-none md:px-4 md:pt-4 lg:pt-4",
          contentClassName,
        )}
      >
        {content}
      </div>
      {bottomNavigation}
    </div>
  );
}

export function InspectorPanel({
  title,
  onClose,
  closeLabel,
  className,
  children,
  ...props
}: Omit<ComponentProps<"aside">, "title"> & {
  title: ReactNode;
  onClose: () => void;
  closeLabel?: string;
}) {
  const labels = useLabels();
  return (
    <aside className={cn("bps-inspector", className)} {...props}>
      <div className="bps-inspector-title">
        <strong>{title}</strong>
        <Button
          variant="ghost"
          size="icon"
          aria-label={closeLabel ?? labels.collapsePanel}
          onClick={onClose}
        >
          <X aria-hidden size={18} />
        </Button>
      </div>
      {children}
    </aside>
  );
}
