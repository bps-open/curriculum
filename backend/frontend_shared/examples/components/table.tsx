import {
  useLabels,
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
  const en = useLabels().language === "en";
  return (
    <TableScrollArea label={en ? "Planned sessions" : "Tervezett alkalmak"}>
      <Table>
        <TableCaption>
          {en ? "Planned sessions by area" : "Tervezett alkalmak területenként"}
        </TableCaption>
        <TableHeader>
          <TableRow>
            <TableHead>{en ? "Area" : "Terület"}</TableHead>
            <TableHead className="text-right">{en ? "Sessions" : "Alkalom"}</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          <TableRow>
            <TableCell>{en ? "Example Emotions" : "Test Érzelmek"}</TableCell>
            <TableCell className="text-right tabular-nums">12</TableCell>
          </TableRow>
          <TableRow>
            <TableCell>{en ? "Example Relationships" : "Test Kapcsolatok"}</TableCell>
            <TableCell className="text-right tabular-nums">6</TableCell>
          </TableRow>
        </TableBody>
      </Table>
    </TableScrollArea>
  );
}
