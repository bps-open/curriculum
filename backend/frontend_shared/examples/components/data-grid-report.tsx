import { useMemo, useState } from "react";
import {
  DataGrid,
  formatGridNumber,
  sortDataGridRows,
  useLabels,
  type DataGridColumn,
  type DataGridSort,
} from "../../src";

type Line = {
  id: string;
  area: string;
  name: string;
  wages: number;
  services: number;
  tools: number;
  other: number;
};

const kinds = ["wages", "services", "tools", "other"] as const;
const getRowId = (line: Line) => line.id;
const groupBy = (line: Line) => line.area;
const sumOf = (line: Line) => kinds.reduce((sum, kind) => sum + line[kind], 0);
const addUp = (lines: Line[], value: (line: Line) => number) =>
  lines.reduce((sum, line) => sum + value(line), 0);

function sample(en: boolean): Line[] {
  const t = (hu: string, english: string) => (en ? english : hu);
  const line = (id: string, area: string, name: string, ...amounts: number[]) => {
    const [wages, services, tools, other] = amounts;
    return { id, area, name, wages, services, tools, other };
  };
  const building = t("Épület", "Building");
  const learning = t("Tanulás", "Learning");
  const community = t("Közösség", "Community");
  return [
    line("1", building, t("Karbantartás", "Maintenance"), 4200000, 1350000, 480000, 0),
    line("2", building, t("Kert", "Garden"), 0, 600000, 220000, 0),
    line("3", learning, t("Kutatónapok", "Research days"), 1800000, 0, 640000, 150000),
    line("4", learning, t("Könyvtár", "Library"), 2400000, 0, 900000, 0),
    line("5", learning, t("Könyvtári visszatérítés", "Library refund"), 0, 0, -120000, 0),
    line("6", community, t("Családi napok", "Family days"), 0, 450000, 0, 380000),
    line("7", community, t("Hírlevél", "Newsletter"), 960000, 0, 0, 0),
  ];
}

/** Every area with thirty more invented items, the same ones each time. */
function manyLines(en: boolean): Line[] {
  const areas = en
    ? ["Building", "Learning", "Community", "Catering", "Office", "IT", "Library", "Garden", "Travel", "Sport", "Art", "Training"]
    : ["Épület", "Tanulás", "Közösség", "Étkezés", "Iroda", "Informatika", "Könyvtár", "Kert", "Utazás", "Sport", "Művészet", "Képzés"];
  return areas.flatMap((area, a) =>
    Array.from({ length: 30 }, (_, i): Line => {
      const amount = (kind: number) => (((a * 7 + i * 13 + kind * 5) % 11) * 45_000) * (kind + 1);
      const name = `${en ? "Example item" : "Test tétel"} ${a + 1}.${String(i + 1).padStart(2, "0")}`;
      return {
        id: `${a}-${i}`,
        area,
        name,
        wages: amount(3),
        services: amount(1),
        tools: i % 9 === 4 ? -amount(0) : amount(0),
        other: i % 3 ? 0 : amount(0),
      };
    }),
  );
}

export default function DataGridReportExample({ many = false }: { many?: boolean }) {
  const language = useLabels().language;
  const en = language === "en";
  const [sort, setSort] = useState<DataGridSort>();
  const lines = useMemo(() => (many ? manyLines(en) : sample(en)), [many, en]);

  const columns = useMemo(() => {
    const amount = new Intl.NumberFormat(language);
    const share = new Intl.NumberFormat(language, { style: "percent", maximumFractionDigits: 1 });
    // The minus sign says it is negative; the colour only helps to find it.
    const money = (value: number) =>
      value === 0 ? (
        <span className="text-muted-foreground">–</span>
      ) : (
        <span className={value < 0 ? "text-destructive" : "text-foreground"}>
          {amount.format(value)}
        </span>
      );
    const names = en
      ? ["Wages", "Services", "Equipment", "Other"]
      : ["Bérek", "Szolgáltatás", "Eszköz", "Egyéb"];
    const all = addUp(lines, sumOf);
    const list: DataGridColumn<Line>[] = [
      { id: "name", header: en ? "Area" : "Terület", width: 220, pinned: true, sortable: true, value: (line) => line.name },
      ...kinds.map(
        (kind, index): DataGridColumn<Line> => ({
          id: kind,
          header: names[index],
          headerGroup: en ? "Type of cost" : "Költség típusa",
          width: 130,
          align: "end",
          sortable: true,
          value: (line) => formatGridNumber(line[kind], language),
          cell: (line) => money(line[kind]),
          number: (line) => line[kind],
          total: (rows) => money(addUp(rows, (line) => line[kind])),
        }),
      ),
      { id: "sum", header: "Ft", headerGroup: en ? "Total" : "Összesen", width: 130, align: "end", sortable: true, value: (line) => formatGridNumber(sumOf(line), language), cell: (line) => money(sumOf(line)), number: sumOf, total: (rows) => money(addUp(rows, sumOf)) },
      { id: "share", header: "%", headerGroup: en ? "Total" : "Összesen", width: 90, align: "end", value: (line) => share.format(sumOf(line) / all), total: (rows) => share.format(addUp(rows, sumOf) / all) },
    ];
    return list;
  }, [lines, language, en]);
  const rows = useMemo(
    () => sortDataGridRows(lines, columns, sort, language),
    [lines, columns, sort, language],
  );

  return (
    <DataGrid
      label={en ? "Costs by area" : "Költségek területenként"}
      className="max-h-[70vh]"
      columns={columns}
      rows={rows}
      getRowId={getRowId}
      groupBy={groupBy}
      startFolded
      totalLabel={en ? "All areas" : "Minden terület"}
      sort={sort}
      onSortChange={setSort}
    />
  );
}
