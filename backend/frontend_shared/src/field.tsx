import {
  cloneElement,
  createContext,
  isValidElement,
  useId,
  type ComponentProps,
  type ReactElement,
  type ReactNode,
} from "react";
import { useLabels } from "./labels";
import { cn } from "./utils";

export const FieldLabelContext = createContext<string | undefined>(undefined);

type ControlProps = {
  id?: string;
  "aria-describedby"?: string;
  "aria-invalid"?: boolean | "true" | "false";
};

type StructuredFieldProps = {
  /** The visible label, 14px semibold above the control. */
  label: ReactNode;
  /** Adds "(nem kötelező)": fields are required unless the backend says so. */
  optional?: boolean;
  /** One sentence under the control; the error takes its place. */
  help?: ReactNode;
  /** What to write: "Adj meg érvényes e-mail címet." */
  error?: ReactNode;
  /** Shown after the label in muted text, e.g. a slider's "50%". */
  labelSuffix?: ReactNode;
  /** One control; it receives the id, aria-describedby and aria-invalid. */
  children: ReactElement<ControlProps>;
  id?: string;
  className?: string;
};

type ImplicitFieldProps = ComponentProps<"label"> & { label?: undefined };

/**
 * A form field. With `label`, the label, the control, the help text and the
 * error are wired together (id, htmlFor, aria-describedby, aria-invalid):
 * label on top with 8px, help or error 4px under the control.
 *
 * Without `label` it is the older implicit label: put one input inside it.
 */
export function Field(props: StructuredFieldProps | ImplicitFieldProps) {
  if (props.label === undefined) {
    const { className, ...rest } = props as ImplicitFieldProps;
    return (
      <label
        className={cn("grid min-w-0 gap-2 text-sm font-semibold", className)}
        {...rest}
      />
    );
  }
  return <StructuredField {...(props as StructuredFieldProps)} />;
}

function StructuredField({
  label,
  optional = false,
  help,
  error,
  labelSuffix,
  children,
  id,
  className,
}: StructuredFieldProps) {
  const labels = useLabels();
  const generated = useId();
  const controlId = id ?? children.props.id ?? generated;
  const labelId = `${controlId}-label`;
  const messageId = `${controlId}-message`;
  const message = error || help;
  const describedBy = [children.props["aria-describedby"], message && messageId]
    .filter(Boolean)
    .join(" ");
  const control = isValidElement(children)
    ? cloneElement(children, {
        id: controlId,
        "aria-describedby": describedBy || undefined,
        "aria-invalid": error ? true : children.props["aria-invalid"],
      })
    : children;
  return (
    <div className={cn("flex min-w-0 flex-col gap-2", className)}>
      <label
        id={labelId}
        htmlFor={controlId}
        className="text-sm font-semibold"
      >
        {label}
        {optional && (
          <>
            {" "}
            <span className="font-normal text-muted-foreground">
              {labels.optional}
            </span>
          </>
        )}
        {labelSuffix !== undefined && (
          <>
            {" "}
            <span className="font-normal text-muted-foreground">
              {labelSuffix}
            </span>
          </>
        )}
      </label>
      <FieldLabelContext.Provider value={labelId}>
        {control}
      </FieldLabelContext.Provider>
      {message && (
        <FieldMessage id={messageId} error={Boolean(error)} className="-mt-1">
          {message}
        </FieldMessage>
      )}
    </div>
  );
}

/** Pass the id to the control's aria-describedby; errors use aria-invalid too. */
export function FieldMessage({
  error = false,
  children,
  className,
  ...props
}: ComponentProps<"p"> & { error?: boolean; children: ReactNode }) {
  return (
    <p
      className={cn(
        "text-sm font-normal",
        error ? "text-destructive" : "text-muted-foreground",
        className,
      )}
      {...props}
    >
      {children}
    </p>
  );
}

/**
 * A group of checkboxes or radios with a visible group label (fieldset +
 * legend in the Label style). One checkbox alone needs only its own label.
 */
export function FieldGroup({
  legend,
  help,
  className,
  children,
  ...props
}: Omit<ComponentProps<"fieldset">, "children"> & {
  legend?: ReactNode;
  help?: ReactNode;
  children: ReactNode;
}) {
  return (
    <fieldset
      className={cn("flex min-w-0 flex-col border-0 p-0", className)}
      {...props}
    >
      {legend && (
        <legend className="mb-2 text-sm font-semibold">{legend}</legend>
      )}
      {children}
      {help && <FieldMessage className="mt-1">{help}</FieldMessage>}
    </fieldset>
  );
}

/** A checkbox (or radio) row: the whole row is the label, at least --field-h tall. */
export function CheckboxField({
  label,
  help,
  className,
  children,
}: {
  label: ReactNode;
  help?: ReactNode;
  className?: string;
  /** The Checkbox (Radix) or a native checkbox input. */
  children: ReactNode;
}) {
  return (
    <div className={cn("flex flex-col", className)}>
      <label className="flex min-h-[var(--field-h,48px)] cursor-pointer items-center gap-2.5 text-[length:var(--field-font,16px)]">
        {children}
        <span>{label}</span>
      </label>
      {help && <FieldMessage className="-mt-1 pl-[calc(var(--control-size,24px)+10px)]">{help}</FieldMessage>}
    </div>
  );
}
