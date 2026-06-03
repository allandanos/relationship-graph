import RelationshipTable from "@/components/table/RelationshipTable";

export default async function TablePage({
  searchParams,
}: {
  searchParams: Promise<{ root?: string }>;
}) {
  const params = await searchParams;
  const rootCustomer = params.root || "cust_001";

  return <RelationshipTable rootCustomer={rootCustomer} />;
}
