import { useLabels } from "./labels";
import { createContext, useContext, useEffect, useRef, useState } from "react";
import {
  NodeViewWrapper,
  ReactNodeViewRenderer,
  type NodeViewProps,
} from "@tiptap/react";
import { ExternalLink, Link2, Link2Off } from "lucide-react";
import { Button } from "./button";
import { Popover, PopoverAnchor, PopoverContent } from "./popover";
import { EntityLink } from "./markdown-extensions";
import type { MarkdownEditorProps } from "./markdown-editor";
import { cn } from "./utils";

export const EntityContext = createContext<
  Pick<MarkdownEditorProps, "resolveEntity" | "onOpen" | "entityTypes">
>({});

function EntityChip({ node, selected }: NodeViewProps) {
  const labels = useLabels();
  const { resolveEntity, onOpen, entityTypes } = useContext(EntityContext);
  const { ref, label } = node.attrs as { ref: string; label: string | null };
  const entity = resolveEntity?.(ref);
  const broken = entity === null;
  const type = entity ? entityTypes?.[entity.type] : undefined;
  const Icon = broken ? Link2Off : (type?.icon ?? Link2);
  const [hovered, setHovered] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  if (dismissed && !selected && !hovered) setDismissed(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  // The delay lets the pointer travel from the chip to its card.
  const hover = (value: boolean) => {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setHovered(value), 200);
  };
  return (
    <NodeViewWrapper as="span" className="inline">
      <Popover
        open={(hovered || selected) && !dismissed}
        onOpenChange={(open) => !open && setDismissed(true)}
      >
        <PopoverAnchor asChild>
          <span
            data-entity={ref}
            data-broken={broken || undefined}
            onMouseEnter={() => hover(true)}
            onMouseLeave={() => hover(false)}
            className={cn(
              "cursor-pointer rounded-xs bg-muted px-1 py-0.5 font-medium",
              broken && "bg-destructive-muted text-destructive",
              selected && "ring-2 ring-ring",
            )}
          >
            <Icon
              aria-hidden
              className="mr-1 inline size-[1em] align-[-0.125em]"
            />
            {label ?? entity?.title ?? ref}
          </span>
        </PopoverAnchor>
        <PopoverContent
          aria-label={entity?.title ?? ref}
          className="grid gap-2 text-sm"
          onOpenAutoFocus={(event) => event.preventDefault()}
          onCloseAutoFocus={(event) => event.preventDefault()}
          onFocusOutside={(event) => event.preventDefault()}
          onMouseEnter={() => hover(true)}
          onMouseLeave={() => hover(false)}
        >
          {broken ? (
            <p className="text-destructive">
              {labels.missingEntity}: <code>{ref}</code>
            </p>
          ) : (
            <>
              <p className="text-xs text-muted-foreground">
                {[type?.label ?? entity?.type, entity?.subtitle]
                  .filter(Boolean)
                  .join(" · ")}
              </p>
              <p className="font-semibold">{entity?.title ?? ref}</p>
              {entity?.summary && (
                <p className="line-clamp-5">{entity.summary}</p>
              )}
              {entity && onOpen && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="justify-self-start"
                  onClick={() => onOpen(ref)}
                >
                  <ExternalLink aria-hidden />
                  {labels.open}
                </Button>
              )}
            </>
          )}
        </PopoverContent>
      </Popover>
    </NodeViewWrapper>
  );
}

export const EntityLinkWithChip = EntityLink.extend({
  addNodeView: () => ReactNodeViewRenderer(EntityChip, { as: "span" }),
});
