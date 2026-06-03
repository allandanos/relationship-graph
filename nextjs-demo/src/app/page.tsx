import { Suspense } from "react";
import RelationshipGraph from "@/components/graph/RelationshipGraph";
import GraphNav from "@/components/graph/GraphNav";

export default async function Home({
  searchParams,
}: {
  searchParams: Promise<{ root?: string }>;
}) {
  const params = await searchParams;
  const rootCustomer = params.root || "cust_001";

  return (
    <>
      <GraphNav active="graph" />
      <RelationshipGraph rootCustomer={rootCustomer} />
    </>
  );
}
