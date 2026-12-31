import { useState } from "react";
import { CalendarDays, FileText, Send, Users } from "lucide-react";
import {
  useLabels,
  useToast,
  ActionDialog,
  AdminPageHeader,
  AppFrame,
  Button,
  DataTable,
  EmptyState,
  NavigationItem,
  PrimaryNavigation,
  Select,
  StatusBadge,
  Switch,
  ToastProvider,
} from "../../src";

type Family = { id: number; name: string; grade: number; slot: string; invited: boolean };

function OpenDay() {
  const en = useLabels().language === "en";
  const toast = useToast();
  const names = en
    ? ["Demo Anna", "Demo Aron", "Demo Bence", "Demo Dora", "Demo Eszter", "Demo Gergo"]
    : ["Test Anna", "Test Áron", "Test Bence", "Test Dóra", "Test Eszter", "Test Gergő"];
  const slots = ["9:00", "10:00", "11:00"];
  const places = 3;
  const [families, setFamilies] = useState<Family[]>(
    names.map((name, index) => ({
      id: index + 1,
      name,
      grade: 1 + (index % 4),
      slot: ["9:00", "", "9:00", "10:00", "", ""][index],
      invited: index === 0,
    })),
  );
  const [onlyOpen, setOnlyOpen] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const missing = families.filter(({ slot }) => !slot).length;
  const ready = families.filter(({ slot, invited }) => slot && !invited);
  const rows = onlyOpen ? families.filter(({ slot }) => !slot) : families;

  const slot = (row: Family) => (
    <Select
      aria-label={en ? `Time for ${row.name}` : `${row.name} időpontja`}
      className="my-1 min-w-32"
      value={row.slot}
      disabled={row.invited}
      onChange={(event) =>
        setFamilies(families.map((item) => (item.id === row.id ? { ...item, slot: event.target.value } : item)))
      }
    >
      <option value="">{en ? "Choose" : "Válassz"}</option>
      {slots.map((time) => {
        const free = places - families.filter((item) => item.slot === time && item.id !== row.id).length;
        return (
          <option key={time} value={time} disabled={free === 0}>
            {free ? (en ? `${time} · ${free} free` : `${time} · ${free} hely`) : `${time} · ${en ? "full" : "betelt"}`}
          </option>
        );
      })}
    </Select>
  );
  const status = (row: Family) =>
    row.invited ? (
      <StatusBadge tone="success">{en ? "Invited" : "Meghívva"}</StatusBadge>
    ) : row.slot ? (
      <StatusBadge tone="info">{en ? "Can be invited" : "Meghívható"}</StatusBadge>
    ) : (
      <StatusBadge tone="warning">{en ? "No time yet" : "Nincs időpont"}</StatusBadge>
    );
  const grade = (row: Family) => (en ? `Grade ${row.grade}` : `${row.grade}. évfolyam`);
  const menu = [
    { label: en ? "Open days" : "Nyílt napok", icon: CalendarDays, active: true },
    { label: en ? "Families" : "Családok", icon: Users },
    { label: en ? "Documents" : "Dokumentumok", icon: FileText },
  ];
  return (
    <AppFrame
      density="admin"
      width="full"
      primaryNavigation={
        <PrimaryNavigation as="nav" aria-label={en ? "Main menu" : "Főmenü"} className="gap-1">
          {menu.map(({ label, icon: Icon, active }) => (
            <NavigationItem key={label} asChild active={active}>
              <a href="#/organiser">
                <Icon aria-hidden className="size-4" /> {label}
              </a>
            </NavigationItem>
          ))}
        </PrimaryNavigation>
      }
      mobileHeader={
        <header className="flex min-h-14 items-center border-b bg-background px-4 font-semibold md:hidden">
          {en ? "Example School" : "Test iskola"}
        </header>
      }
    >
      <main className="flex flex-col gap-4">
        <AdminPageHeader
          eyebrow={en ? "Open day · 14 January 2027" : "Nyílt nap · 2027. január 14."}
          title={en ? "Families" : "Családok"}
          count={families.length}
          actions={
            <Button size="xs" disabled={!ready.length} onClick={() => setConfirming(true)}>
              <Send aria-hidden /> {en ? `Send invitations (${ready.length})…` : `Meghívók küldése (${ready.length})…`}
            </Button>
          }
        />
        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
          <p role="status">
            {missing
              ? en ? `${missing} families have no time yet.` : `${missing} családnak még nincs időpontja.`
              : ready.length
                ? en ? "Everyone has a time. You can send the invitations." : "Mindenkinek van időpontja. Mehetnek a meghívók."
                : en ? "Every family has been invited." : "Minden családot meghívtál."}
          </p>
          <Switch label={en ? "Only without a time" : "Csak időpont nélkül"} checked={onlyOpen} onCheckedChange={setOnlyOpen} />
        </div>
        <DataTable
          label={en ? "Families" : "Családok"}
          rows={rows}
          getRowId={(row) => row.id}
          columns={[
            { id: "name", header: en ? "Child" : "Gyermek", cell: (row) => row.name },
            { id: "grade", header: en ? "Grade" : "Évfolyam", cell: grade },
            { id: "status", header: en ? "Status" : "Állapot", cell: status },
            { id: "slot", header: en ? "Time" : "Időpont", cell: slot },
          ]}
          mobile={{ title: (row) => row.name, status, meta: (row) => [grade(row)], aside: slot }}
          empty={
            <EmptyState
              message={en ? "Everyone has a time." : "Mindenkinek van időpontja."}
              action={
                <Button size="xs" variant="secondary" onClick={() => setOnlyOpen(false)}>
                  {en ? "Show all" : "Mindenki mutatása"}
                </Button>
              }
            />
          }
        />
        <ActionDialog
          open={confirming}
          onOpenChange={setConfirming}
          title={en ? `Invite ${ready.length} families?` : `Meghívsz ${ready.length} családot?`}
          description={
            en
              ? "They will get an e-mail with their time. The time cannot be changed here afterwards."
              : "E-mailben kapják meg az időpontjukat. Utána itt már nem módosítható."
          }
          confirmLabel={en ? "Send invitations" : "Meghívók küldése"}
          onConfirm={() => {
            setFamilies(families.map((item) => (item.slot ? { ...item, invited: true } : item)));
            setConfirming(false);
            toast({ message: en ? `${ready.length} invitations sent` : `${ready.length} meghívó elment` });
          }}
        >
          <ul className="flex flex-col gap-1">
            {ready.map(({ id, name, slot: time }) => (
              <li key={id}>
                {name} · {time}
              </li>
            ))}
          </ul>
        </ActionDialog>
      </main>
    </AppFrame>
  );
}

export default function OrganiserExample() {
  return (
    <ToastProvider>
      <OpenDay />
    </ToastProvider>
  );
}
