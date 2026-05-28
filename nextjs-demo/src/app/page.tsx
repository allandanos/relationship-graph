import RelationshipGraph from "@/components/graph/RelationshipGraph";
import GraphNav from "@/components/graph/GraphNav";

export default function Home() {
  return (
    <>
      <GraphNav active="graph" />
      <RelationshipGraph />
    </>
  );
}
