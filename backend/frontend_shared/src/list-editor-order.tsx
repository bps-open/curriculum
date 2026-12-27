/** Leaf data may have any other fields. The items array is reserved for groups. */
export type ListEditorItem = { id: string; title: string };
export type ListEditorGroup<T> = ListEditorItem & { items: T[] };
export type ListEditorEntry<T> = T | ListEditorGroup<T>;

export function isGroup<T extends ListEditorItem>(row: ListEditorEntry<T>): row is ListEditorGroup<T> {
  return "items" in row;
}

// DataGrid's target + side, with a destination even when a group has no rows.
export type Place = { targetId: string; side: "before" | "after" | "inside" };

export function findRow<T extends ListEditorItem>(rows: ListEditorEntry<T>[], id: string) {
  for (const row of rows) {
    if (row.id === id) return row;
    if (isGroup(row)) {
      const item = row.items.find((child) => child.id === id);
      if (item) return item;
    }
  }
}

export function withoutRow<T extends ListEditorItem>(rows: ListEditorEntry<T>[], id: string) {
  return rows
    .filter((row) => row.id !== id)
    .map((row) =>
      isGroup(row) && row.items.some((child) => child.id === id)
        ? { ...row, items: row.items.filter((child) => child.id !== id) }
        : row,
    );
}

export function replaceRow<T extends ListEditorItem>(
  rows: ListEditorEntry<T>[],
  saved: ListEditorEntry<T>,
) {
  return rows.map((row) => {
    if (row.id === saved.id) return saved;
    if (!isGroup(row) || isGroup(saved) || !row.items.some((i) => i.id === saved.id)) return row;
    return { ...row, items: row.items.map((i) => (i.id === saved.id ? saved : i)) };
  });
}

function insert<T>(rows: T[], index: number, item: T) {
  return [...rows.slice(0, index), item, ...rows.slice(index)];
}

export function insertRow<T extends ListEditorItem>(
  rows: ListEditorEntry<T>[],
  item: ListEditorEntry<T>,
  place?: Place,
): ListEditorEntry<T>[] {
  if (!place) return [...rows, item];
  const { targetId, side } = place;
  const offset = Number(side === "after");
  const index = rows.findIndex((row) => row.id === targetId);
  if (index >= 0 && side !== "inside") return insert(rows, index + offset, item);
  if (isGroup(item)) return rows;
  for (const group of rows) {
    if (!isGroup(group)) continue;
    const child = group.items.findIndex((row) => row.id === targetId);
    if (side === "inside" ? group.id !== targetId : child < 0) continue;
    const items = insert(group.items, side === "inside" ? 0 : child + offset, item);
    return rows.map((row) => (row === group ? { ...group, items } : row));
  }
  return rows;
}

export function moveRow<T extends ListEditorItem>(rows: ListEditorEntry<T>[], id: string, place: Place) {
  const row = findRow(rows, id);
  if (!row || id === place.targetId) return rows;
  const rest = withoutRow(rows, id);
  const next = insertRow(rest, row, place);
  return next === rest ? rows : next;
}

/** A group boundary takes one step, so a row can also stand between groups. */
export function adjacent<T extends ListEditorItem>(
  rows: ListEditorEntry<T>[],
  id: string,
  step: number,
): Place | undefined {
  const top = rows.findIndex((row) => row.id === id);
  const side = step < 0 ? "before" : "after";
  if (top >= 0) {
    const target = rows[top + step];
    if (!target) return;
    if (isGroup(rows[top]) || !isGroup(target)) return { targetId: target.id, side };
    const last = target.items.at(-1);
    return step < 0 && last
      ? { targetId: last.id, side: "after" }
      : { targetId: target.id, side: "inside" };
  }
  for (const group of rows) {
    if (!isGroup(group)) continue;
    const index = group.items.findIndex((row) => row.id === id);
    if (index >= 0) return { targetId: group.items[index + step]?.id ?? group.id, side };
  }
}

/** Keep reading order. A new group cannot be nested inside the source group. */
export function groupRows<T extends ListEditorItem>(
  rows: ListEditorEntry<T>[],
  id: string,
  title: string,
  selected: Set<string>,
) {
  const items: T[] = [];
  const next: ListEditorEntry<T>[] = [];
  for (const row of rows) {
    const children = isGroup(row) ? row.items : [row];
    const moving = children.filter((child) => selected.has(child.id));
    if (!moving.length) {
      next.push(row);
      continue;
    }
    if (isGroup(row)) next.push({ ...row, items: row.items.filter((child) => !selected.has(child.id)) });
    if (!items.length) next.push({ id, title, items });
    items.push(...moving);
  }
  return next;
}
