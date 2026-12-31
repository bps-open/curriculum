import { useLabels, DescriptionList } from "../../src";

export default function DescriptionListExample() {
  const en = useLabels().language === "en";
  return (
    <DescriptionList
      items={[
        { label: en ? "Grade" : "Évfolyam", value: en ? "9" : "9." },
        { label: en ? "Sessions" : "Foglalkozás", value: 6 },
        { label: en ? "Owner" : "Felelős", value: en ? "Demo Dora" : "Test Dóra" },
        { label: en ? "Deadline" : "Határidő", value: "" },
        {
          label: en ? "Description" : "Leírás",
          span: true,
          value: en
            ? "Students name their feelings and notice what triggers them."
            : "A diákok megnevezik az érzéseiket, és észreveszik, mi váltja ki őket.",
        },
      ]}
    />
  );
}
