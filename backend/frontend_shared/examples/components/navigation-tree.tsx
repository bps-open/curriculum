import { useState } from "react";
import { NavigationTree } from "../../src";

const nodes = [
  {
    id: "erzelmek",
    label: "Test Érzelmek",
    href: "#/navigation-tree",
    count: 2,
    children: [
      { id: "felismeres", label: "Felismerés", href: "#/navigation-tree" },
      { id: "kifejezes", label: "Kifejezés", href: "#/navigation-tree" },
    ],
  },
  { id: "kapcsolatok", label: "Test Kapcsolatok", href: "#/navigation-tree" },
];

export default function NavigationTreeExample() {
  const [current, setCurrent] = useState("felismeres");
  return (
    <nav aria-label="Példa tartalomfa" className="max-w-72">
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
