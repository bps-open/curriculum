import { Check, Clock, X } from "lucide-react";
import type { ReactNode } from "react";
import { Badge } from "./badge";

export type StatusTone = "success" | "warning" | "destructive" | "default" | "info";

const icons = {
  success: <Check aria-hidden />,
  warning: <Clock aria-hidden />,
  destructive: <X aria-hidden />,
} as const;

/**
 * The one status column of an admin table and the status next to a detail
 * title. The word carries the meaning, the tint and the icon only support it.
 * `warning` is open, overdue, partly done or full; `destructive` only an
 * error, a rejection or a deletion. The application maps its own states.
 */
export function StatusBadge({
  tone,
  children,
  className,
}: {
  tone: StatusTone;
  children: ReactNode;
  className?: string;
}) {
  return (
    <Badge variant={tone} className={className}>
      {tone in icons && icons[tone as keyof typeof icons]}
      {children}
    </Badge>
  );
}
