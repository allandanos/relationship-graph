import { Routes, Route, useSearchParams, useLocation } from "react-router-dom";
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
  const location = useLocation();
  const rootCustomer = searchParams.get("root") || "cust_001";
  const mode = location.pathname.startsWith("/rest") ? "rest" : "stream";

  return (
    <GraphDataProvider key={mode} rootCustomer={rootCustomer} mode={mode}>
      <Routes>
        <Route path="/" element={<GraphRoute />} />
        <Route path="/table" element={<TableRoute />} />
        <Route path="/rest" element={<GraphRoute />} />
        <Route path="/rest/table" element={<TableRoute />} />
      </Routes>
    </GraphDataProvider>
  );
}
