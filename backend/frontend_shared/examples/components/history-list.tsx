import { useLabels, HistoryList } from "../../src";

export default function HistoryListExample() {
  const en = useLabels().language === "en";
  return (
    <HistoryList
      entries={[
        {
          id: 2,
          title: en ? "Deadline: 31 October → 30 November" : "Határidő: október 31. → november 30.",
          meta: en ? "Demo Dora · 10 December 2026, 14:12" : "Test Dóra · 2026. december 10., 14:12",
          reason: en ? "The team asked for more time." : "A csapat több időt kért.",
          attachments: [{ id: 1, name: "demo.pdf", href: "#/history-list" }],
        },
        {
          id: 1,
          title: en ? "Module created" : "Modul létrehozva",
          meta: en ? "Demo Anna · 2 October 2026, 9:05" : "Test Anna · 2026. október 2., 9:05",
        },
      ]}
    />
  );
}
