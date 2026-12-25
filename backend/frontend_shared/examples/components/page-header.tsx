import { useLabels, Button, PageHeader } from "../../src";

export default function PageHeaderExample() {
  const en = useLabels().language === "en";
  return (
    <PageHeader
      overline={en ? "Example Blue team" : "Test Kék csapat"}
      title={en ? "Hello, Lilla" : "Szia, Lilla"}
      statement
      subtitle={en ? "You have two assignments today." : "Ma két feladatod van."}
      actions={<Button>{en ? "New post" : "Új bejegyzés"}</Button>}
    />
  );
}
