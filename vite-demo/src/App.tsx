import { Routes, Route } from "react-router-dom";
import RelationshipGraph from "./components/graph/RelationshipGraph";
import RelationshipTable from "./components/table/RelationshipTable";

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<RelationshipGraph />} />
      <Route path="/table" element={<RelationshipTable />} />
    </Routes>
  );
}
