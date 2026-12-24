import {
  Button,
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardLabel,
  CardTitle,
} from "../../src";

export default function CardExample() {
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <Card>
        <CardHeader>
          <CardTitle>Test Érzelmek modul</CardTitle>
          <CardDescription>Hat foglalkozás</CardDescription>
        </CardHeader>
        <CardContent>Megtanuljuk megnevezni az érzéseinket.</CardContent>
        <CardFooter>
          <Button variant="outline">Megnyitás</Button>
        </CardFooter>
      </Card>
      <Card tone="todo">
        <CardLabel>Teendő</CardLabel>
        <CardContent>Írd meg a hét végi összegzést.</CardContent>
      </Card>
      <Card tone="success">Elérted a célodat.</Card>
      <Card tone="info">Új visszajelzést kaptál.</Card>
    </div>
  );
}
