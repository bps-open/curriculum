import * as React from "react";
import * as Menu from "@radix-ui/react-dropdown-menu";
import { ExternalLink } from "lucide-react";
import { useDensity } from "./density";
import { cn } from "./utils";

/**
 * Actions behind one button: the row's "…" menu and the header's
 * "További ▾". Most used action on top, the destructive one always last after
 * a separator; it opens an ActionDialog, it never acts without confirmation.
 */
export const DropdownMenu = Menu.Root;
export const DropdownMenuTrigger = Menu.Trigger;

export function DropdownMenuContent({
  className,
  align = "end",
  sideOffset = 4,
  ...props
}: React.ComponentProps<typeof Menu.Content>) {
  const density = useDensity();
  return (
    <Menu.Portal>
      <Menu.Content
        data-density={density}
        align={align}
        sideOffset={sideOffset}
        className={cn(
          "z-50 max-w-[min(280px,calc(100vw-32px))] min-w-[min(200px,calc(100vw-32px))] rounded-lg border bg-card p-1.5 text-sm text-card-foreground shadow-card",
          className,
        )}
        {...props}
      />
    </Menu.Portal>
  );
}

export function DropdownMenuItem({
  className,
  destructive = false,
  external = false,
  disabledReason,
  children,
  ...props
}: React.ComponentProps<typeof Menu.Item> & {
  destructive?: boolean;
  /** Why a disabled item is not available ("Nincs jogod hozzá"), on a second line. */
  disabledReason?: React.ReactNode;
  /** A link opening a new tab: the item ends with an external-link icon. */
  external?: boolean;
}) {
  const icon = <ExternalLink aria-hidden className="ml-auto" />;
  // With asChild the item must stay a single element: the icon goes inside the link.
  const content =
    external && props.asChild && React.isValidElement<{ children?: React.ReactNode }>(children)
      ? React.cloneElement(children, undefined, children.props.children, icon)
      : children;
  return (
    <Menu.Item
      className={cn(
        "flex min-h-11 cursor-pointer items-center gap-2 rounded-sm px-2.5 outline-none select-none data-[disabled]:cursor-not-allowed data-[disabled]:text-bps-gray-400 data-[highlighted]:bg-muted md:min-h-9 [&_svg]:size-4 [&_svg]:shrink-0",
        destructive && "font-semibold text-destructive",
        className,
      )}
      {...props}
    >
      {disabledReason && props.disabled && !props.asChild ? (
        <span className="flex min-w-0 flex-col py-1.5">
          <span>{content}</span>
          <span className="text-xs text-muted-foreground">{disabledReason}</span>
        </span>
      ) : props.asChild || !external ? (
        content
      ) : (
        <>
          {content}
          {icon}
        </>
      )}
    </Menu.Item>
  );
}

export function DropdownMenuSeparator({
  className,
  ...props
}: React.ComponentProps<typeof Menu.Separator>) {
  return (
    <Menu.Separator
      className={cn("my-1.5 h-px bg-border", className)}
      {...props}
    />
  );
}
