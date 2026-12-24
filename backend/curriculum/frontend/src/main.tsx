import { StrictMode, lazy, Suspense } from "react";
import { createRoot } from "react-dom/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ApiError } from "./api";
import { installLinkHandling } from "./router";
const App = lazy(() => import("./App").then((m) => ({ default: m.App })));
const PublicBrowser = lazy(() =>
  import("./PublicBrowser").then((m) => ({ default: m.PublicBrowser })),
);
import "./style.css";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 60000,
      refetchOnWindowFocus: false,
      retry: (count, error) =>
        count < 2 && (!(error instanceof ApiError) || error.status >= 500),
    },
  },
});
const root = document.getElementById("curriculum-app");
// Same-mode links stay client-side in both the editor and the public browser:
// a full load blanks the page and refetches the whole curriculum.
if (root) installLinkHandling();
if (root)
  createRoot(root).render(
    <StrictMode>
      <QueryClientProvider client={queryClient}>
        <Suspense fallback={<p role="status">Betöltés…</p>}>
          {root.dataset.mode === "editor" ? <App /> : <PublicBrowser />}
        </Suspense>
      </QueryClientProvider>
    </StrictMode>,
  );
