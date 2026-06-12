import { Routes, Route, useSearchParams } from "react-router-dom";
import { GraphDataProvider } from "./context/GraphDataContext";
import RelationshipGraph from "./components/graph/RelationshipGraph";
import RelationshipTable from "./components/table/RelationshipTable";

function GraphRoute() {
  return <RelationshipGraph />;
}

function TableRoute() {
  return <RelationshipTable />;
}

export default function App() {
  const [searchParams] = useSearchParams();
  const rootCustomer = searchParams.get("root") || "cust_001";

  return (
    <GraphDataProvider rootCustomer={rootCustomer}>
      <Routes>
        <Route path="/" element={<GraphRoute />} />
        <Route path="/table" element={<TableRoute />} />
      </Routes>
    </GraphDataProvider>
  );
}
