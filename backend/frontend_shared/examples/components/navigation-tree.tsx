import { useState } from "react";
import { useLabels, NavigationTree } from "../../src";

export default function NavigationTreeExample() {
  const en = useLabels().language === "en";
  const nodes = [
    {
      id: "erzelmek",
      label: en ? "Example Emotions" : "Test Érzelmek",
      href: "#/navigation-tree",
      count: 2,
      children: [
        { id: "felismeres", label: en ? "Recognition" : "Felismerés", href: "#/navigation-tree" },
        { id: "kifejezes", label: en ? "Expression" : "Kifejezés", href: "#/navigation-tree" },
      ],
    },
    {
      id: "kapcsolatok",
      label: en ? "Example Relationships" : "Test Kapcsolatok",
      href: "#/navigation-tree",
    },
  ];

  const [current, setCurrent] = useState("felismeres");
  return (
    <nav aria-label={en ? "Example content tree" : "Példa tartalomfa"} className="max-w-72">
      <NavigationTree
        nodes={nodes}
        current={current}
        scrollToCurrent={false}
        onSelect={(node, event) => {
          event.preventDefault();
          setCurrent(node.id);
        }}
      />
    </nav>
  );
}
