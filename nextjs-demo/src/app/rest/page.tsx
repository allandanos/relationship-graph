import RelationshipGraph from "@/components/graph/RelationshipGraph";
import GraphNav from "@/components/graph/GraphNav";

export default function RestGraphPage() {
  return (
    <>
      <GraphNav active="graph" />
      <RelationshipGraph />
    </>
  );
}
