import {
  Badge,
  Button,
  NavigationItem,
  PageHeader,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  TableScrollArea,
} from "@bps/ui/react";
import { contentHref } from "./model";
import { base } from "./router";
import type { Document, Entity } from "./workflow-model";

const suffix = "-kezikonyv";

/** A tool's internal handbook is the separate internal record `<id>-kezikonyv`. */
function toolPairs(doc: Document) {
  const tools = new Map(
    doc.entities.filter((e) => e.type === "tool").map((e) => [e.id, e]),
  );
  return [...tools.values()]
    .filter(
      (tool) =>
        !tool.id.endsWith(suffix) ||
        !tools.has(tool.id.slice(0, -suffix.length)),
    )
    .map((tool) => ({ tool, handbook: tools.get(tool.id + suffix) }))
    .sort((a, b) => a.tool.name.localeCompare(b.tool.name, "hu"));
}

const href = (code: string, tool: Entity) =>
  contentHref(base(code, true), "tool/" + tool.id, "?view=tools");

export function Tools({
  code,
  doc,
  create,
}: {
  code: string;
  doc: Document;
  create: () => void;
}) {
  const rows = toolPairs(doc);
  const strandName = (id: string) =>
    doc.entities.find((e) => e.type === "strand" && e.id === id)?.name ?? id;
  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        title="Eszközök"
        count={rows.length}
        subtitle="Rutinok és módszerek, amelyeket a modulok használnak. Egy eszközhöz belső kézikönyv is tartozhat a tanároknak."
        actions={
          <Button type="button" onClick={create}>
            Új eszköz
          </Button>
        }
      />
      {rows.length === 0 ? (
        <p>Ebben a kurikulumban még nincs eszköz.</p>
      ) : (
        <TableScrollArea label="Eszközök" className="relative">
          <Table aria-label="Eszközök">
            <TableHeader>
              <TableRow>
                <TableHead>Név</TableHead>
                <TableHead>Pillér</TableHead>
                <TableHead>Bevezetés</TableHead>
                <TableHead>Belső kézikönyv</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map(({ tool, handbook }) => (
                <TableRow key={tool.id}>
                  <TableCell>
                    <span className="flex flex-wrap items-center gap-2">
                      <a
                        className="font-semibold hover:underline"
                        href={href(code, tool)}
                      >
                        {tool.name}
                      </a>
                      {tool.visibility === "internal" && <Badge>Belső</Badge>}
                      {tool.status === "archived" && <Badge>Archív</Badge>}
                    </span>
                  </TableCell>
                  <TableCell>
                    {(tool.strands ?? []).map(strandName).join(", ") || "–"}
                  </TableCell>
                  <TableCell>
                    {tool.introducedInYear === undefined
                      ? "–"
                      : tool.introducedInYear + ". évfolyam"}
                  </TableCell>
                  <TableCell>
                    {handbook ? (
                      <a className="text-link" href={href(code, handbook)}>
                        Megnyitás
                        <span className="sr-only">: {handbook.name}</span>
                      </a>
                    ) : (
                      "–"
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableScrollArea>
      )}
    </div>
  );
}

/** Switches between a tool's public description and its internal handbook. */
export function ToolPages({
  code,
  doc,
  slug,
}: {
  code: string;
  doc: Document;
  slug: string;
}) {
  const pair = toolPairs(doc).find(
    ({ tool, handbook }) => tool.id === slug || handbook?.id === slug,
  );
  if (!pair?.handbook) return null;
  return (
    <nav aria-label="Az eszköz szövegei" className="mb-4 flex flex-wrap gap-1">
      {[
        { label: "Leírás", entity: pair.tool },
        { label: "Belső kézikönyv", entity: pair.handbook },
      ].map(({ label, entity }) => (
        <NavigationItem key={label} asChild active={entity.id === slug}>
          <a href={href(code, entity)}>{label}</a>
        </NavigationItem>
      ))}
    </nav>
  );
}
