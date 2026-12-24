import { Button } from "@bps/ui/react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { eqPdfStatus } from "./api";

export function EqPdfLink() {
  const client = useQueryClient();
  const status = useQuery({
    queryKey: ["eq-pdf-status"],
    queryFn: () => eqPdfStatus(),
    refetchInterval: 10000,
    retry: false,
  });
  const retry = useMutation({
    mutationFn: () => eqPdfStatus(true),
    onSuccess: (data) => client.setQueryData(["eq-pdf-status"], data),
  });
  const data = status.data;
  return (
    <section id="pdf">
      <h2>Teljes modulgyűjtemény PDF-ben</h2>
      {data?.state === "ready" && data.download_url ? (
        <Button asChild variant="outline">
          <a download href={data.download_url}>
            PDF letöltése
          </a>
        </Button>
      ) : (
        <p role="status">
          {data?.state === "empty"
            ? "Jelenleg nincs nyilvánosan elérhető kiadvány."
            : data?.state === "failed" || status.error
              ? "A PDF jelenleg nem elérhető."
              : "PDF frissítése folyamatban…"}
        </p>
      )}
      {data?.can_retry && (
        <Button
          variant="outline"
          disabled={retry.isPending}
          onClick={() => retry.mutate()}
        >
          PDF újrapróbálása
        </Button>
      )}
      {(data?.error || retry.error) && (
        <p role="alert">{data?.error ?? retry.error?.message}</p>
      )}
    </section>
  );
}
