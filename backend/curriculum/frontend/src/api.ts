export class ApiError extends Error {
  constructor(
    public status: number,
    public body: any,
  ) {
    super(
      body?.errors
        ? Object.values(body.errors).flat().join("; ")
        : typeof body?.error === "string"
          ? body.error
          : status === 409
            ? "Közben más is mentett. Frissítsd az alapváltozatot; a saját szöveged megmarad."
            : status === 404
              ? "Nincs ilyen oldal vagy nincs hozzáférésed."
              : status === 403
                ? "A munkamenet vagy a biztonsági ellenőrzés lejárt."
                : "Nem sikerült a kérés.",
    );
  }
}
export function csrf() {
  if (document.getElementById("curriculum-app")?.dataset.csrf)
    return document.getElementById("curriculum-app")!.dataset.csrf!;
  return (
    document.cookie
      .split("; ")
      .find((v) => v.startsWith("csrftoken="))
      ?.split("=")
      .slice(1)
      .join("=") ?? ""
  );
}
export async function request<T>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const staticApi = document.getElementById("curriculum-app")?.dataset.staticApi;
  if (staticApi) return staticRequest<T>(staticApi, path, options);
  return requestAt<T>("/api/v2/curricula/" + path, options);
}

function normalized(value: string) {
  return value.normalize("NFKD").replace(/\p{Mark}/gu, "").toLowerCase();
}

async function staticRequest<T>(
  api: string,
  path: string,
  options: RequestInit,
): Promise<T> {
  if (options.method && options.method !== "GET") throw new ApiError(403, {});
  const url = new URL(path || "./", new URL(api, window.location.origin));
  if (!url.pathname.startsWith(api) || url.origin !== window.location.origin)
    throw new ApiError(404, {});
  if (
    url.searchParams.has("scope") &&
    url.searchParams.get("scope") !== "public"
  )
    throw new ApiError(404, {});
  const search = url.pathname.endsWith("/entities/");
  const response = await fetch(
    url.pathname + (search ? "search.json" : "index.json"),
  );
  if (!response.ok) throw new ApiError(response.status, {});
  if (!search) return response.json();

  const index: {
    revision: number;
    entries: { text: string; result: { name: string; reference: string } }[];
  } = await response.json();
  const query = normalized(url.searchParams.get("q") || "");
  const terms = query.trim().split(/\s+/).filter(Boolean);
  const matches = index.entries
    .filter(({ text }) => terms.every((term) => text.includes(term)))
    .map(({ result }) => result)
    .sort((a, b) => {
      const an = normalized(a.name);
      const bn = normalized(b.name);
      return (
        Number(!an.startsWith(query)) - Number(!bn.startsWith(query)) ||
        Number(terms.some((term) => !an.includes(term))) -
          Number(terms.some((term) => !bn.includes(term))) ||
        an.localeCompare(bn) ||
        a.reference.localeCompare(b.reference)
      );
    });
  const page = Math.max(1, Number(url.searchParams.get("page")) || 1);
  return {
    revision: index.revision,
    count: matches.length,
    page,
    page_size: 30,
    results: matches.slice((page - 1) * 30, page * 30),
  } as T;
}
async function requestAt<T>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const response = await fetch(path, {
    ...options,
    credentials: "same-origin",
    headers: {
      "Content-Type": "application/json",
      "X-CSRFToken": decodeURIComponent(csrf()),
      ...options.headers,
    },
  }).catch((error) => {
    // The browser's own message is English and technical ("Failed to fetch").
    throw error instanceof TypeError
      ? new Error("Nincs kapcsolat a szerverrel.", { cause: error })
      : error;
  });
  const data = response.headers.get("content-type")?.includes("json")
    ? await response.json()
    : { error: "A szerver válasza nem feldolgozható. Próbáld újra." };
  if (!response.ok) throw new ApiError(response.status, data);
  return data as T;
}
export type ReadingScope = "public" | "internal" | "preview";
export function readingScope(search: string): ReadingScope {
  if (document.getElementById("curriculum-app")?.dataset.staticApi) return "public";
  const value = new URLSearchParams(search).get("scope");
  return value === "internal" || value === "preview" ? value : "public";
}
export function scopeSearch(scope: ReadingScope) {
  return scope === "public" ? "" : `?scope=${scope}`;
}
export function read<T>(path: string, mode: boolean | ReadingScope) {
  const scope =
    mode === true
      ? "editing=1"
      : typeof mode === "string" && mode !== "public"
        ? `scope=${mode}`
        : "";
  return request<T>(
    scope ? path + (path.includes("?") ? "&" : "?") + scope : path,
  );
}
export function write(
  path: string,
  method: string,
  revision: number,
  body: object,
) {
  return request<Envelope<{ code: string; reference?: string }>>(path, {
    method,
    body: JSON.stringify({ base_revision: revision, ...body }),
  });
}
export type Presence = {
  revision: number;
  entity_revision: number;
  editors: { name: string; dirty: boolean }[];
};
/** Tells the server this item is open here; the answer names the other editors. */
export function reportPresence(path: string, dirty: boolean) {
  return request<Presence>(path + "presence/", {
    method: "POST",
    body: JSON.stringify({ dirty }),
  });
}
/** Who has the item open, without reporting this page as an editor. */
export function readPresence(code: string, reference: string) {
  return request<Presence>(`${code}/entities/${reference}/presence/`);
}
export type Envelope<T> = { revision: number; data: T; warnings?: string[] };
export type Summary = {
  code: string;
  name: string;
  subtitle: string | null;
  revision: number;
  entity_count: number;
};

export type PublicationJob = {
  id: string;
  revision: number;
  version: number | null;
  state: "queued" | "running" | "succeeded" | "failed" | "cancelled";
  created_at: string;
  started_at: string | null;
  finished_at: string | null;
  requested_by: string | null;
  error: string;
  pdf_url: string | null;
};

export type PublicationSelection = {
  pillars: string[] | null;
  years: number[] | null;
  excluded_modules: string[];
  blocks: string[];
  pillar_sections: Record<string, string[]>;
};
export type PublicationDefinition = {
  title: string;
  automatic: boolean;
  selection: PublicationSelection;
};
export type PublicationOptions = {
  pillars: {
    id: string;
    name: string;
    sections: { key: string; label: string }[];
  }[];
  years: number[];
  modules: { id: string; name: string; years: number[]; pillars: string[] }[];
  blocks: { key: string; label: string }[];
};
export function publicationOptions(code: string) {
  return read<PublicationOptions>(`${code}/publications/options/`, true);
}
export function createPublication(
  code: string,
  definition: PublicationDefinition,
) {
  return request<Publication>(`${code}/publications/`, {
    method: "POST",
    body: JSON.stringify(definition),
  });
}
export type PublicationDelivery = {
  id: number;
  version: number | null;
  recipient: string;
  state: "pending" | "sent" | "failed";
  created_at: string;
  sent_at: string | null;
  requested_by: string | null;
  error: string;
};
export function publicationDeliveries(code: string, publication: string) {
  return read<PublicationDelivery[]>(
    `${code}/publications/${publication}/deliveries/`,
    true,
  );
}
export function sendPublicationLink(
  code: string,
  publication: string,
  job_id: string,
  recipient: string,
) {
  return request<PublicationDelivery>(
    `${code}/publications/${publication}/deliveries/`,
    { method: "POST", body: JSON.stringify({ job_id, recipient }) },
  );
}
export type Publication = PublicationDefinition & {
  key: string;
  latest_job: PublicationJob | null;
  latest_successful_job: PublicationJob | null;
  history: PublicationJob[];
};

export function generatePublication(
  code: string,
  publication: string,
  revision: number,
) {
  return request<PublicationJob>(code + "/publications/" + publication + "/", {
    method: "POST",
    body: JSON.stringify({ base_revision: revision }),
  });
}

export type PublicationTextField = {
  key: string;
  group: string;
  label: string;
  value: string;
  multiline: boolean;
};

export type PublicationTextConfig = PublicationDefinition & {
  revision: number;
  fields: PublicationTextField[];
};

export function publicationTexts(code: string, publication: string) {
  return read<PublicationTextConfig>(
    `${code}/publications/${publication}/texts/`,
    true,
  );
}

export function savePublicationTexts(
  code: string,
  publication: string,
  revision: number,
  texts: Record<string, string>,
  definition: PublicationDefinition,
) {
  return request<PublicationTextConfig>(
    `${code}/publications/${publication}/texts/`,
    {
      method: "PUT",
      body: JSON.stringify({ base_revision: revision, texts, ...definition }),
    },
  );
}

export type PublicationPreview = { revision: number; html: string };

export function previewPublication(
  code: string,
  publication: string,
  texts: Record<string, string>,
  signal?: AbortSignal,
  selection?: PublicationSelection,
) {
  return request<PublicationPreview>(
    `${code}/publications/${publication}/preview/`,
    { method: "POST", body: JSON.stringify({ texts, selection }), signal },
  );
}

export type PublicationTemplateConfig = PublicationDefinition & {
  revision: number;
  template: string;
};
export function publicationTemplate(code: string, publication: string) {
  return read<PublicationTemplateConfig>(
    `${code}/publications/${publication}/template/`,
    true,
  );
}
export function savePublicationTemplate(
  code: string,
  publication: string,
  revision: number,
  template: string,
  definition: PublicationDefinition,
) {
  return request<PublicationTemplateConfig>(
    `${code}/publications/${publication}/template/`,
    {
      method: "PUT",
      body: JSON.stringify({
        base_revision: revision,
        template,
        ...definition,
      }),
    },
  );
}
export function previewPublicationTemplate(
  code: string,
  publication: string,
  template: string,
  selection: PublicationSelection,
  signal?: AbortSignal,
) {
  return request<PublicationPreview>(
    `${code}/publications/${publication}/template/preview/`,
    { method: "POST", body: JSON.stringify({ template, selection }), signal },
  );
}

/**
 * For actions that take whatever was saved last: a newer revision (someone
 * else's automatic save) only means another try.
 */
export async function atLatest<T>(
  revision: number,
  action: (revision: number) => Promise<T>,
): Promise<T> {
  for (let attempt = 1; ; attempt++) {
    try {
      return await action(revision);
    } catch (e) {
      if (
        attempt === 4 ||
        !(e instanceof ApiError && e.status === 409) ||
        typeof e.body?.revision !== "number"
      )
        throw e;
      revision = e.body.revision;
    }
  }
}

export type PublicationAudience = "public" | "internal";
export type RevisionState = {
  live: boolean;
  visibility: PublicationAudience | null;
  latest_revision: number | null;
  live_revision: number | null;
  has_unpublished_changes: boolean;
  /** Who saved the draft since the last publication. */
  changed_by: string[];
  /** The latest saved version, whoever saved it. */
  saved_at: string | null;
};
export type RevisionRecord = {
  id: number;
  action: string;
  author: string;
  created_at: string;
  message: string;
  content: Record<string, unknown> | null;
  live: boolean;
  latest: boolean;
  published_revision: number | null;
  /** The entry stands for this many consecutive saves. */
  saves: number;
};
export type PublishPlan = {
  references: string[];
  dependencies: string[];
  shared_lessons: { reference: string; modules: string[] }[];
  audiences: {
    reference: string;
    visibility: PublicationAudience;
    /** null: never published. */
    previous: PublicationAudience | null;
  }[];
  errors: string[];
};
export function revisionStates(code: string) {
  return read<Envelope<Record<string, RevisionState>>>(
    `${code}/revisions/`,
    true,
  );
}
export function revisionHistory(code: string, reference: string) {
  return read<Envelope<RevisionRecord[]>>(
    `${code}/revisions/?reference=${encodeURIComponent(reference)}`,
    true,
  );
}
export function publishDrafts(
  code: string,
  base_revision: number,
  references: string[],
  /** For items that were never published. */
  visibility: PublicationAudience,
  /** A new audience for published items; the others keep their own. */
  visibilities: Record<string, PublicationAudience>,
  message: string,
  dry_run: boolean,
) {
  return request<Envelope<PublishPlan>>(`${code}/publish/`, {
    method: "POST",
    body: JSON.stringify({
      base_revision,
      references,
      visibility,
      visibilities,
      message,
      dry_run,
    }),
  });
}
export type PdfStatus = {
  state: "ready" | "queued" | "failed" | "empty";
  download_url: string | null;
  revision: number | null;
  can_retry: boolean;
  error?: string;
};
export function eqPdfStatus(retry = false) {
  return requestAt<PdfStatus>(
    "/curriculum/publications/erzelmi-neveles/status/",
    retry ? { method: "POST", body: "{}" } : {},
  );
}
