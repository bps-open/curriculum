import {
  AppFrame,
  Button,
  DataTable,
  Page,
  PrimaryNavigation,
  NavigationItem,
  StatusBadge,
  useLabels,
  useMediaQuery,
} from "../../src";

export default function ResponsiveExample() {
  const en = useLabels().language === "en";
  const desk = useMediaQuery("(min-width: 768px)");
  const wide = useMediaQuery("(min-width: 1024px)");
  const modules = [
    { id: 1, name: en ? "Example Emotions" : "Test Érzelmek", ready: true, sessions: 6 },
    { id: 2, name: en ? "Example Relationships" : "Test Kapcsolatok", ready: false, sessions: 4 },
    { id: 3, name: en ? "Example Decisions" : "Test Döntések", ready: true, sessions: 8 },
  ];
  const status = ({ ready }: (typeof modules)[number]) => (
    <StatusBadge tone={ready ? "success" : "default"}>
      {ready ? (en ? "Ready" : "Kész") : en ? "Draft" : "Tervezet"}
    </StatusBadge>
  );
  const menu = en ? ["Today", "Modules"] : ["Ma", "Modulok"];
  return (
    <AppFrame
      primaryNavigation={
        <PrimaryNavigation as="nav" aria-label={en ? "Main menu" : "Főmenü"}>
          {menu.map((item, index) => (
            <NavigationItem key={item} active={index === 1}>{item}</NavigationItem>
          ))}
        </PrimaryNavigation>
      }
      mobileHeader={
        <header className="flex min-h-14 items-center border-b px-4 font-semibold md:hidden">
          {en ? "Example School" : "Test iskola"}
        </header>
      }
    >
      <Page type="list">
        <Page.Header
          title={en ? "Modules" : "Modulok"}
          primary={<Button>{en ? "New module" : "Új modul"}</Button>}
        />
        <Page.Body className="flex flex-col gap-4">
          <p className="text-sm text-muted-foreground">
            {wide
              ? en ? "From 1024 px: everything side by side." : "1024 px-től: minden egymás mellett."
              : desk
                ? en ? "768–1023 px: a table, smaller menu." : "768–1023 px: táblázat, kisebb menü."
                : en ? "Below 768 px: one column, cards for rows." : "768 px alatt: egy hasáb, a sorokból kártya lesz."}
          </p>
          <DataTable
            label={en ? "Modules" : "Modulok"}
            rows={modules}
            getRowId={(row) => row.id}
            columns={[
              { id: "name", header: en ? "Module" : "Modul", cell: (row) => row.name },
              { id: "status", header: en ? "Status" : "Állapot", cell: status },
              { id: "sessions", header: en ? "Sessions" : "Foglalkozás", align: "end", cell: (row) => row.sessions },
            ]}
            mobile={{
              title: (row) => row.name,
              status,
              meta: (row) => [en ? `${row.sessions} sessions` : `${row.sessions} foglalkozás`],
            }}
          />
        </Page.Body>
      </Page>
    </AppFrame>
  );
}
