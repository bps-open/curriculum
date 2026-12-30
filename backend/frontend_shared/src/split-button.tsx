import type { ReactNode } from "react";
import { ChevronDown } from "lucide-react";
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
  variant = "default",
  disabled,
  className,
  ...props
}: Omit<ButtonProps, "asChild" | "size"> & {
  /** DropdownMenuItem elements. */
  menu?: ReactNode;
  /** The arrow's accessible name. */
  menuLabel?: string;
}) {
  const labels = useLabels();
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
              <ChevronDown aria-hidden />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent>{menu}</DropdownMenuContent>
        </DropdownMenu>
      )}
    </div>
  );
}
