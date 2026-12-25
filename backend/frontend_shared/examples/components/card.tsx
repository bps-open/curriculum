import {
  useLabels,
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
  const en = useLabels().language === "en";
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <Card>
        <CardHeader>
          <CardTitle>{en ? "Example Emotions module" : "Test Érzelmek modul"}</CardTitle>
          <CardDescription>{en ? "Six sessions" : "Hat foglalkozás"}</CardDescription>
        </CardHeader>
        <CardContent>
          {en ? "We learn to name our feelings." : "Megtanuljuk megnevezni az érzéseinket."}
        </CardContent>
        <CardFooter>
          <Button variant="outline">{en ? "Open" : "Megnyitás"}</Button>
        </CardFooter>
      </Card>
      <Card tone="todo">
        <CardLabel>{en ? "To do" : "Teendő"}</CardLabel>
        <CardContent>
          {en ? "Write your weekly reflection." : "Írd meg a hét végi összegzést."}
        </CardContent>
      </Card>
      <Card tone="success">{en ? "You reached your goal." : "Elérted a célodat."}</Card>
      <Card tone="info">{en ? "You have new feedback." : "Új visszajelzést kaptál."}</Card>
    </div>
  );
}
