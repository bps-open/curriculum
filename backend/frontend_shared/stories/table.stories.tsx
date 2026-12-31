import preview, { describe } from "../.storybook/preview";
import TableExample from "../examples/components/table";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  TableScrollArea,
} from "../src";

const meta = preview.meta({
  title: "02 Komponensek/Adatmegjelenítés/Table",
  id: "tartalom-table",
  component: Table,
  parameters: describe("table"),
});

export const Example = meta.story({ name: "Tervezett alkalmak területenként", render: () => <TableExample /> });
/** A táblázat a saját keretén belül görgethető, az oldal nem. */
export const Narrow = meta.story({
  name: "Sok oszlop keskeny helyen",
  render: () => (
    <div className="max-w-80">
      <TableScrollArea label="Alkalmak hetente">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Csapat</TableHead>
              {[1, 2, 3, 4, 5].map((week) => (
                <TableHead key={week} className="text-right whitespace-nowrap">
                  {week}. hét
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {["Test Kék", "Test Zöld"].map((team, row) => (
              <TableRow key={team}>
                <TableCell className="whitespace-nowrap">{team}</TableCell>
                {[4, 5, 3, 4, 2].map((count, week) => (
                  <TableCell key={week} className="text-right tabular-nums">
                    {count + row}
                  </TableCell>
                ))}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableScrollArea>
    </div>
  ),
});
