import { useLabels } from "./labels";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { AlertTriangle, Check, Info, X } from "lucide-react";
import { cn } from "./utils";

export type ToastKind = "success" | "info" | "error";
type ToastItem = { id: number; kind: ToastKind; message: ReactNode };
type ShowToast = (toast: { kind?: ToastKind; message: ReactNode }) => void;

const ToastContext = createContext<ShowToast | null>(null);

const ICONS = { success: Check, info: Info, error: AlertTriangle };
const ICON_COLORS = {
  success: "text-success",
  info: "text-info",
  error: "text-destructive",
};

function ToastView({
  toast,
  onClose,
}: {
  toast: ToastItem;
  onClose: () => void;
}) {
  const labels = useLabels();
  const [paused, setPaused] = useState(false);
  const Icon = ICONS[toast.kind];
  useEffect(() => {
    // Errors stay until closed; the others go after 6 seconds unless hovered.
    if (toast.kind === "error" || paused) return;
    const timer = window.setTimeout(onClose, 6000);
    return () => window.clearTimeout(timer);
  }, [toast.kind, paused, onClose]);
  return (
    <div
      role={toast.kind === "error" ? "alert" : "status"}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      className="pointer-events-auto flex w-full items-start gap-3 rounded-lg border bg-card p-3 text-sm leading-6 shadow-card sm:w-96"
    >
      <Icon
        aria-hidden
        className={cn("h-[1lh] w-4 shrink-0", ICON_COLORS[toast.kind])}
      />
      <div className="min-w-0 flex-1">{toast.message}</div>
      <button
        type="button"
        aria-label={labels.close}
        onClick={onClose}
        className="inline-flex size-6 shrink-0 items-center justify-center rounded-full hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
      >
        <X aria-hidden className="size-4" />
      </button>
    </div>
  );
}

/** Short, non-modal messages after an action; at most three, newest at the bottom. */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const nextId = useRef(1);
  const show = useCallback<ShowToast>(({ kind = "success", message }) => {
    const id = nextId.current++;
    setToasts((current) => [...current, { id, kind, message }].slice(-3));
  }, []);
  const close = useCallback((id: number) => {
    setToasts((current) => current.filter((toast) => toast.id !== id));
  }, []);
  const closers = useMemo(
    () => new Map(toasts.map((toast) => [toast.id, () => close(toast.id)])),
    [toasts, close],
  );
  return (
    <ToastContext.Provider value={show}>
      {children}
      <div className="pointer-events-none fixed inset-x-4 bottom-4 z-[60] flex flex-col items-end gap-2 sm:inset-x-auto sm:right-4">
        {toasts.map((toast) => (
          <ToastView
            key={toast.id}
            toast={toast}
            onClose={closers.get(toast.id)!}
          />
        ))}
      </div>
    </ToastContext.Provider>
  );
}

/** `toast({ kind, message })` from a mutation's onSuccess / onError. */
export function useToast(): ShowToast {
  const show = useContext(ToastContext);
  if (!show) throw new Error("useToast needs a ToastProvider");
  return show;
}
