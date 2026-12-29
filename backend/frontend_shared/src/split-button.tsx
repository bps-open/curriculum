import type { ReactNode } from "react";
import { ChevronDown, ChevronUp } from "lucide-react";
import { Button, type ButtonProps } from "./button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuTrigger } from "./dropdown-menu";
import { useLabels } from "./labels";
import { cn } from "./utils";

/**
 * One main action with its rarer relatives behind an arrow. The arrow keeps
 * working while the main action is disabled; without a menu it is not shown.
 */
export function SplitButton({
  menu,
  menuLabel,
  menuSide = "bottom",
  variant = "default",
  disabled,
  className,
  ...props
}: Omit<ButtonProps, "asChild" | "size"> & {
  /** DropdownMenuItem elements. */
  menu?: ReactNode;
  /** The arrow's accessible name. */
  menuLabel?: string;
  /** "top" in a bar at the bottom of the page. */
  menuSide?: "top" | "bottom";
}) {
  const labels = useLabels();
  const Arrow = menuSide === "top" ? ChevronUp : ChevronDown;
  return (
    <div className={cn("inline-flex", className)}>
      <Button
        type="button"
        variant={variant}
        disabled={disabled}
        className={cn("flex-1 focus-visible:z-10", menu && "rounded-r-none")}
        {...props}
      />
      {menu && (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              type="button"
              size="icon"
              variant={disabled ? "secondary" : variant}
              aria-label={menuLabel ?? labels.moreActions}
              className="ml-px rounded-l-none focus-visible:z-10"
            >
              <Arrow aria-hidden />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent side={menuSide}>{menu}</DropdownMenuContent>
        </DropdownMenu>
      )}
    </div>
  );
}
