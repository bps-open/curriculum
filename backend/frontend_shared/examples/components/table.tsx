import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  TableScrollArea,
} from "../../src";

export default function TableExample() {
  return (
    <TableScrollArea label="Tervezett alkalmak">
      <Table>
        <TableCaption>Tervezett alkalmak területenként</TableCaption>
        <TableHeader>
          <TableRow>
            <TableHead>Terület</TableHead>
            <TableHead className="text-right">Alkalom</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          <TableRow>
            <TableCell>Test Érzelmek</TableCell>
            <TableCell className="text-right tabular-nums">12</TableCell>
          </TableRow>
          <TableRow>
            <TableCell>Test Kapcsolatok</TableCell>
            <TableCell className="text-right tabular-nums">6</TableCell>
          </TableRow>
        </TableBody>
      </Table>
    </TableScrollArea>
  );
}
