import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";
import RelationshipGraph from "./components/graph/RelationshipGraph";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <RelationshipGraph />
  </StrictMode>
);
