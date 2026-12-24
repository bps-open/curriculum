import { Button, PageHeader } from "../../src";

export default function PageHeaderExample() {
  return (
    <PageHeader
      overline="Test Kék csapat"
      title="Szia, Lilla"
      statement
      subtitle="Ma két feladatod van."
      actions={<Button>Új bejegyzés</Button>}
    />
  );
}
