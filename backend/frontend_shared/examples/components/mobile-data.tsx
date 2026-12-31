import {
  useLabels,
  DataTable,
  List,
  ListRow,
  StatusBadge,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  TableScrollArea,
} from "../../src";

export default function MobileDataExample() {
  const en = useLabels().language === "en";
  const teams = [
    { id: 1, name: en ? "Example Blue team" : "Test Kék csapat", mentor: en ? "Demo Anna" : "Test Anna", ready: true, weeks: [4, 5, 3, 4] },
    { id: 2, name: en ? "Example Green team" : "Test Zöld csapat", mentor: en ? "Demo Aron" : "Test Áron", ready: false, weeks: [2, 3, 3, 1] },
    { id: 3, name: en ? "Example Autumn team" : "Test Őszi csapat", mentor: en ? "Demo Dora" : "Test Dóra", ready: true, weeks: [5, 4, 5, 5] },
  ];
  type Team = (typeof teams)[number];
  const sum = (team: Team) => team.weeks.reduce((total, count) => total + count, 0);
  const status = (team: Team) => (
    <StatusBadge tone={team.ready ? "success" : "warning"}>
      {team.ready ? (en ? "Plan ready" : "Kész terv") : en ? "Plan missing" : "Hiányzó terv"}
    </StatusBadge>
  );
  const sessions = (count: number) => (en ? `${count} sessions` : `${count} alkalom`);
  const heading = "text-lg font-semibold";
  return (
    <main className="flex flex-col gap-8 p-[var(--screen-padding)]">
      <section className="flex flex-col gap-3">
        <h1 className={heading}>{en ? "One by one: table, then cards" : "Egyesével: táblázat, majd kártyák"}</h1>
        <DataTable
          label={en ? "Teams" : "Csapatok"}
          rows={teams}
          getRowId={(team) => team.id}
          columns={[
            { id: "name", header: en ? "Team" : "Csapat", cell: (team) => team.name },
            { id: "status", header: en ? "Status" : "Állapot", cell: status },
            { id: "mentor", header: "Mentor", cell: (team) => team.mentor },
            { id: "sum", header: en ? "Sessions" : "Alkalom", align: "end", cell: sum },
          ]}
          mobile={{
            title: (team) => team.name,
            status,
            meta: (team) => [team.mentor],
            aside: (team) => sessions(sum(team)),
          }}
        />
      </section>
      <section className="flex flex-col gap-3">
        <h2 className={heading}>{en ? "Comparing numbers: scrolls sideways" : "Számok összevetése: oldalra görgethető"}</h2>
        <TableScrollArea label={en ? "Sessions per week" : "Alkalmak hetente"}>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{en ? "Team" : "Csapat"}</TableHead>
                {teams[0].weeks.map((_, week) => (
                  <TableHead key={week} className="text-right whitespace-nowrap">
                    {en ? `Week ${week + 1}` : `${week + 1}. hét`}
                  </TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {teams.map((team) => (
                <TableRow key={team.id}>
                  <TableCell className="whitespace-nowrap">{team.name}</TableCell>
                  {team.weeks.map((count, week) => (
                    <TableCell key={week} className="text-right tabular-nums">{count}</TableCell>
                  ))}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableScrollArea>
      </section>
      <section className="flex flex-col gap-3">
        <h2 className={heading}>{en ? "Little data: the same list everywhere" : "Kevés adat: mindenhol ugyanaz a lista"}</h2>
        <List>
          {teams.map((team) => (
            <ListRow key={team.id} title={team.name} meta={team.mentor} aside={sessions(sum(team))} />
          ))}
        </List>
      </section>
    </main>
  );
}
