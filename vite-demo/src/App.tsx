import { Routes, Route, useSearchParams } from "react-router-dom";
import RelationshipGraph from "./components/graph/RelationshipGraph";
import RelationshipTable from "./components/table/RelationshipTable";

function GraphRoute() {
  const [searchParams] = useSearchParams();
  const rootCustomer = searchParams.get("root") || "cust_001";
  return <RelationshipGraph rootCustomer={rootCustomer} />;
}

function TableRoute() {
  const [searchParams] = useSearchParams();
  const rootCustomer = searchParams.get("root") || "cust_001";
  return <RelationshipTable rootCustomer={rootCustomer} />;
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<GraphRoute />} />
      <Route path="/table" element={<TableRoute />} />
    </Routes>
  );
}
