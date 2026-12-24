import {
  Badge,
  Button,
  Card,
  Field,
  Input,
  Select,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  TableScrollArea,
  Tabs,
  TabsList,
  TabsTrigger,
} from "@bps/ui/react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Download, FileText, Pencil, Plus } from "lucide-react";
import { useState } from "react";
import {
  createPublication,
  generatePublication,
  publicationOptions,
  publicationDeliveries,
  sendPublicationLink,
  read,
  type Envelope,
  type Publication,
  type PublicationJob,
  type PublicationOptions,
  type PublicationDefinition,
} from "./api";
import { ErrorPanel, useDirty } from "./Content";
import { ViewHeader } from "./ViewHeader";
import { PublicationTextEditor } from "./PublicationTextEditor";
import {
  initialSelection,
  SourceSelection,
  Toggle,
} from "./PublicationSelection";
import { base, navigate, useLocation } from "./router";

const variants = {
  queued: "outline",
  running: "info",
  succeeded: "success",
  failed: "destructive",
  cancelled: "outline",
} as const;
const labels: Record<PublicationJob["state"], string> = {
  queued: "Várakozik",
  running: "Fut",
  succeeded: "Elkészült",
  failed: "Sikertelen",
  cancelled: "Megszakítva",
};
const timestamp = (value: string | null) =>
  value ? new Date(value).toLocaleString("hu-HU") : "—";
const version = (job: PublicationJob) =>
  job.version ? `v${job.version}` : `rev. ${job.revision}`;
const listing = (code: string) => base(code, true) + "?view=publications";
const href = (code: string, key: string, tab = "edit") =>
  listing(code) + `&publication=${encodeURIComponent(key)}&tab=${tab}`;

function PdfActions({
  url,
  label = "Megnyitás",
}: {
  url: string;
  label?: string;
}) {
  const [copyState, setCopyState] = useState<"copied" | "manual">();
  const absoluteUrl = new URL(url, window.location.origin).href;
  async function copyLink() {
    try {
      await navigator.clipboard.writeText(absoluteUrl);
      setCopyState("copied");
    } catch {
      setCopyState("manual");
    }
  }
  return (
    <div className="flex flex-wrap items-center gap-2">
      <a
        className="text-link"
        href={url}
        target="_blank"
        rel="noopener noreferrer"
      >
        {label}
      </a>
      <a
        className="text-link inline-flex items-center gap-1"
        href={`${url}?download=1`}
        download
      >
        <Download size={14} /> Letöltés
      </a>
      <Button variant="outline" size="sm" onClick={copyLink}>
        PDF-link másolása
      </Button>
      {copyState === "copied" && <span role="status">Másolva.</span>}
      {copyState === "manual" && (
        <Field label="Másold ki a PDF-linket">
          <Input
            readOnly
            value={absoluteUrl}
            onFocus={(e) => e.target.select()}
          />
        </Field>
      )}
    </div>
  );
}

function PublicationHistory({ jobs }: { jobs: PublicationJob[] }) {
  if (!jobs.length) return <p>Még nincs generálási kísérlet.</p>;
  return (
    <TableScrollArea label="Generálási történet">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Verzió</TableHead>
            <TableHead>Állapot</TableHead>
            <TableHead>Közzétett revízió</TableHead>
            <TableHead>Indítás</TableHead>
            <TableHead>Kezdés</TableHead>
            <TableHead>Befejezés</TableHead>
            <TableHead>Kezdeményező</TableHead>
            <TableHead>PDF</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {jobs.map((job) => (
            <TableRow key={job.id}>
              <TableCell>{job.version ? version(job) : "—"}</TableCell>
              <TableCell>
                <Badge variant={variants[job.state]} role="status">
                  {labels[job.state]}
                </Badge>
                {job.error && <p className="mt-1">{job.error}</p>}
              </TableCell>
              <TableCell>{job.revision}</TableCell>
              <TableCell>{timestamp(job.created_at)}</TableCell>
              <TableCell>{timestamp(job.started_at)}</TableCell>
              <TableCell>{timestamp(job.finished_at)}</TableCell>
              <TableCell>{job.requested_by ?? "Automatikus"}</TableCell>
              <TableCell>
                {job.pdf_url ? <PdfActions url={job.pdf_url} /> : "—"}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </TableScrollArea>
  );
}

function DeliveryHistory({
  code,
  publication,
}: {
  code: string;
  publication: Publication;
}) {
  const client = useQueryClient();
  const queryKey = [
    "curriculum",
    code,
    "publication-deliveries",
    publication.key,
    true,
  ];
  const query = useQuery({
    queryKey,
    queryFn: () => publicationDeliveries(code, publication.key),
  });
  const [recipient, setRecipient] = useState("");
  const [chosenJob, setJob] = useState("");
  const job = chosenJob || publication.latest_successful_job?.id || "";
  const send = useMutation({
    mutationFn: () =>
      sendPublicationLink(code, publication.key, job, recipient.trim()),
    onSuccess: (result) => {
      void client.invalidateQueries({ queryKey });
      if (result.state === "sent") setRecipient("");
    },
  });
  return (
    <div className="flex flex-col gap-4">
      <h3 className="font-semibold">PDF-link küldése</h3>
      {publication.latest_successful_job ? (
        <form
          className="flex flex-wrap items-end gap-3"
          onSubmit={(event) => {
            event.preventDefault();
            if (job && recipient.trim()) send.mutate();
          }}
        >
          <Field label="PDF-verzió">
            <Select
              value={job}
              onChange={(event) => setJob(event.target.value)}
            >
              {publication.history
                .filter((item) => !!item.pdf_url)
                .map((item) => (
                  <option key={item.id} value={item.id}>
                    {version(item)} · {timestamp(item.finished_at)}
                  </option>
                ))}
            </Select>
          </Field>
          <Field label="Címzett e-mail">
            <Input
              type="email"
              required
              value={recipient}
              onChange={(event) => setRecipient(event.target.value)}
            />
          </Field>
          <Button
            type="submit"
            disabled={send.isPending || !job || !recipient.trim()}
          >
            {send.isPending ? "Küldés…" : "PDF-link küldése"}
          </Button>
        </form>
      ) : (
        <p className="text-sm text-muted-foreground">
          Előbb készüljön el egy PDF-verzió.
        </p>
      )}
      <ErrorPanel error={query.error ?? send.error ?? undefined} />
      {send.data && (
        <p
          role="status"
          className={
            send.data.state === "failed" ? "text-destructive" : "text-sm"
          }
        >
          {send.data.state === "sent" ? "A linket elküldtük." : send.data.error}
        </p>
      )}
      <TableScrollArea label="Küldési napló">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Verzió</TableHead>
              <TableHead>Címzett</TableHead>
              <TableHead>Időpont</TableHead>
              <TableHead>Küldte</TableHead>
              <TableHead>Állapot</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {query.data?.map((delivery) => (
              <TableRow key={delivery.id}>
                <TableCell>
                  {delivery.version ? `v${delivery.version}` : "—"}
                </TableCell>
                <TableCell>{delivery.recipient}</TableCell>
                <TableCell>
                  {timestamp(delivery.sent_at ?? delivery.created_at)}
                </TableCell>
                <TableCell>{delivery.requested_by ?? "—"}</TableCell>
                <TableCell>
                  <Badge
                    variant={
                      delivery.state === "sent"
                        ? "success"
                        : delivery.state === "failed"
                          ? "destructive"
                          : "outline"
                    }
                  >
                    {delivery.state === "sent"
                      ? "Elküldve"
                      : delivery.state === "failed"
                        ? "Sikertelen"
                        : "Folyamatban"}
                  </Badge>
                  {delivery.error && <p>{delivery.error}</p>}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableScrollArea>
      {query.isPending && <p role="status">Küldési napló betöltése…</p>}
      {query.data?.length === 0 && (
        <p className="text-sm text-muted-foreground">
          Még nincs küldési előzmény.
        </p>
      )}
      <p className="text-sm text-muted-foreground">
        A szerkesztőből indított linkküldések kerülnek a naplóba.
      </p>
    </div>
  );
}

function CreatePublication({
  code,
  options,
}: {
  code: string;
  options: PublicationOptions;
}) {
  const client = useQueryClient();
  const [definition, setDefinition] = useState<PublicationDefinition>(() => ({
    title: "",
    automatic: true,
    selection: initialSelection(options),
  }));
  const markClean = useDirty(!!definition.title);
  const create = useMutation({
    mutationFn: () => createPublication(code, definition),
    onSuccess: (result) => {
      markClean();
      client.setQueryData<Envelope<Publication[]>>(
        ["curriculum", code, "publications", true],
        (previous) =>
          previous
            ? {
                ...previous,
                data: [
                  ...previous.data.filter((item) => item.key !== result.key),
                  result,
                ],
              }
            : undefined,
      );
      void client.invalidateQueries({
        queryKey: ["curriculum", code, "publications", true],
      });
      navigate(href(code, result.key));
    },
  });
  return (
    <>
      <ViewHeader title="Új kiadvány" />
      <a className="text-link" href={listing(code)}>
        ← Kiadványok
      </a>
      <form
        className="mt-4 max-w-xl rounded-control border p-5 flex flex-col gap-4"
        onSubmit={(event) => {
          event.preventDefault();
          create.mutate();
        }}
      >
        <Field label="Kiadvány neve">
          <Input
            required
            maxLength={160}
            placeholder="Pl. EQ-modulvázak, 1–4. évfolyam"
            value={definition.title}
            onChange={(event) =>
              setDefinition((previous) => ({
                ...previous,
                title: event.target.value,
              }))
            }
          />
        </Field>
        <div className="rounded-control border bg-muted p-3">
          <div className="flex items-center gap-2 font-semibold">
            <FileText size={18} /> Modulvázak · PDF
          </div>
          <p className="text-sm text-muted-foreground">
            A közzétett nyilvános kurikulumból
          </p>
        </div>
        <SourceSelection
          options={options}
          selection={definition.selection}
          change={(selection) =>
            setDefinition((previous) => ({ ...previous, selection }))
          }
        />
        <Toggle
          label="Automatikus PDF-frissítés közzétételkor"
          checked={definition.automatic}
          onChange={(automatic) =>
            setDefinition((previous) => ({ ...previous, automatic }))
          }
        />
        <ErrorPanel error={create.error ?? undefined} />
        <div className="flex flex-wrap gap-2">
          <Button
            disabled={!definition.title.trim() || create.isPending}
            type="submit"
          >
            Létrehozás és szerkesztés
          </Button>
          <Button
            type="button"
            variant="outline"
            onClick={() => navigate(listing(code))}
          >
            Mégse
          </Button>
        </div>
      </form>
    </>
  );
}

export function Publications({ code }: { code: string }) {
  const { search } = useLocation();
  const [dirty, setDirty] = useState(false);
  const params = new URLSearchParams(search);
  const key = params.get("publication");
  const tab = params.get("tab") || "edit";
  const client = useQueryClient();
  const queryKey = ["curriculum", code, "publications", true];
  const query = useQuery({
    queryKey,
    queryFn: () => read<Envelope<Publication[]>>(code + "/publications/", true),
    staleTime: 0,
    refetchInterval: (q) =>
      q.state.data?.data.some((p) =>
        p.history.some((j) => j.state === "queued" || j.state === "running"),
      )
        ? 1000
        : 5000,
  });
  const options = useQuery({
    queryKey: ["curriculum", code, "publication-options", true],
    queryFn: () => publicationOptions(code),
    enabled: !!key,
    staleTime: 30000,
  });
  const generate = useMutation({
    mutationFn: (publication: string) =>
      generatePublication(code, publication, query.data?.revision ?? 0),
    onSuccess: (_, publication) => {
      navigate(href(code, publication, "jobs"));
    },
    onSettled: () => client.invalidateQueries({ queryKey }),
  });
  if (key === "new")
    return options.data ? (
      <CreatePublication code={code} options={options.data} />
    ) : (
      <>
        <ErrorPanel error={options.error ?? undefined} />
        <p role="status">Források betöltése…</p>
      </>
    );
  const publication = query.data?.data.find((item) => item.key === key);
  if (key && publication) {
    const successful = publication.latest_successful_job;
    return (
      <div className="flex min-w-0 flex-col gap-4">
        <a href={listing(code)} className="text-link self-start">
          ← Kiadványok
        </a>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <ViewHeader title={publication.title} />
          <Button
            disabled={generate.isPending || dirty}
            onClick={() => generate.mutate(publication.key)}
          >
            PDF generálása
          </Button>
        </div>
        <ErrorPanel error={query.error ?? generate.error ?? undefined} />
        <Card className="flex-row flex-wrap items-center justify-between gap-3 p-3 sm:p-4">
          <div className="flex min-w-0 items-center gap-3">
            <FileText className="shrink-0 text-muted-foreground" size={24} />
            <div>
              <h3 className="font-semibold">
                {successful
                  ? `Utolsó sikeres PDF · ${version(successful)}`
                  : "Még nincs elkészült PDF"}
              </h3>
              <p className="text-sm text-muted-foreground">
                {successful
                  ? `${timestamp(successful.finished_at)} · ${successful.revision}. közzétett revízió`
                  : "A PDF a közzétett nyilvános tartalomból készül."}
              </p>
            </div>
          </div>
          {successful?.pdf_url && (
            <PdfActions
              key={successful.pdf_url}
              url={successful.pdf_url}
              label="Utolsó sikeres PDF megnyitása"
            />
          )}
        </Card>
        <Tabs
          value={tab}
          onValueChange={(value) => navigate(href(code, key, value))}
        >
          <TabsList className="flex h-auto flex-wrap">
            <TabsTrigger value="edit">Szerkesztés</TabsTrigger>
            <TabsTrigger value="jobs">Elkészítési napló</TabsTrigger>
            <TabsTrigger value="sends">Küldési napló</TabsTrigger>
          </TabsList>
        </Tabs>
        {tab === "jobs" ? (
          <PublicationHistory jobs={publication.history} />
        ) : tab === "sends" ? (
          <DeliveryHistory code={code} publication={publication} />
        ) : options.data ? (
          <PublicationTextEditor
            key={publication.key}
            code={code}
            publication={publication}
            options={options.data}
            saved={() => navigate(href(code, key, "jobs"))}
            onDirtyChange={setDirty}
          />
        ) : (
          <>
            <ErrorPanel error={options.error ?? undefined} />
            <p role="status">Források betöltése…</p>
          </>
        )}
      </div>
    );
  }
  if (key && query.isSuccess)
    return (
      <>
        <ViewHeader title="Kiadvány nem található" />
        <a className="text-link" href={listing(code)}>
          Vissza a kiadványokhoz
        </a>
      </>
    );
  return (
    <div className="flex min-w-0 flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <ViewHeader title="Kiadványok" />
        <Button onClick={() => navigate(listing(code) + "&publication=new")}>
          <Plus size={16} /> Új kiadvány
        </Button>
      </div>
      <ErrorPanel error={query.error ?? undefined} />
      {query.isPending && <p role="status">Kiadványok betöltése…</p>}
      {query.data?.data.length === 0 ? (
        <p>Még nincs kiadvány. Hozz létre egyet az Új kiadvány gombbal.</p>
      ) : (
        <TableScrollArea label="Kiadványlista">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Kiadvány</TableHead>
                <TableHead>Utolsó kész PDF</TableHead>
                <TableHead>Állapot</TableHead>
                <TableHead>Műveletek</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {query.data?.data.map((item) => (
                <TableRow key={item.key}>
                  <TableCell>
                    <div className="flex items-center gap-2">
                      <FileText
                        size={22}
                        className="shrink-0 text-muted-foreground"
                      />
                      <div>
                        <a
                          className="text-link font-semibold"
                          href={href(code, item.key)}
                        >
                          {item.title}
                        </a>
                        <p className="text-sm text-muted-foreground">
                          PDF · Modulvázak
                        </p>
                      </div>
                    </div>
                  </TableCell>
                  <TableCell>
                    {item.latest_successful_job ? (
                      <>
                        <strong>{version(item.latest_successful_job)}</strong>
                        <br />
                        <span className="text-sm">
                          {timestamp(item.latest_successful_job.finished_at)}
                        </span>
                      </>
                    ) : (
                      "—"
                    )}
                  </TableCell>
                  <TableCell>
                    {item.latest_job ? (
                      <Badge variant={variants[item.latest_job.state]}>
                        {labels[item.latest_job.state]}
                      </Badge>
                    ) : (
                      "Még nincs PDF"
                    )}
                  </TableCell>
                  <TableCell>
                    <div className="flex flex-wrap items-center gap-3">
                      <a
                        className="text-link inline-flex items-center gap-1"
                        href={href(code, item.key)}
                      >
                        <Pencil size={14} /> Szerkesztés
                      </a>
                      <a
                        className="text-link"
                        href={href(code, item.key, "jobs")}
                      >
                        Napló
                      </a>
                      {item.latest_successful_job?.pdf_url && (
                        <a
                          className="text-link inline-flex items-center gap-1"
                          href={`${item.latest_successful_job.pdf_url}?download=1`}
                          download
                        >
                          <Download size={14} /> PDF
                        </a>
                      )}
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableScrollArea>
      )}
      <p className="text-sm text-muted-foreground">
        A kész PDF-ek verziózott linkje bárkivel megosztható.
      </p>
    </div>
  );
}
