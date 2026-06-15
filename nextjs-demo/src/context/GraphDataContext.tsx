"use client";

import {
  createContext,
  useContext,
  useState,
  useEffect,
  type ReactNode,
} from "react";
import Graph from "graphology";
import type { GraphPayload } from "@/types/graph";
import { useGraphData, type StreamStats } from "@/hooks/useGraphData";

interface GraphDataContextType {
  rootCustomer: string;
  payload: GraphPayload | null;
  graph: Graph | null;
  graphEpoch: number;
  degrees: Map<string, number> | null;
  getNodeDegree: (nodeId: string) => number;
  expandNode: (nodeId: string, expandLinkTypes?: Set<string>) => void;
  loading: boolean;
  streaming: boolean;
  streamStats: StreamStats | null;
  error: string | null;
  expandedNodeIds: Set<string>;
  setExpandedNodeIds: React.Dispatch<React.SetStateAction<Set<string>>>;
  activeTypes: Set<string> | null;
  setActiveTypes: React.Dispatch<React.SetStateAction<Set<string> | null>>;
}

const GraphDataContext = createContext<GraphDataContextType | null>(null);

export function GraphDataProvider({
  rootCustomer,
  mode = "stream",
  children,
}: {
  rootCustomer: string;
  mode?: "stream" | "rest";
  children: ReactNode;
}) {
  const [loadTypes, setLoadTypes] = useState<Set<string>>(
    () => new Set(["CPT_PERSREL"])
  );
  const graphData = useGraphData({ rootCustomer, linkTypes: loadTypes, mode });
  const [expandedNodeIds, setExpandedNodeIds] = useState<Set<string>>(
    () => new Set()
  );
  const [activeTypes, setActiveTypes] = useState<Set<string> | null>(
    () => new Set(["CPT_PERSREL"])
  );

  useEffect(() => {
    setExpandedNodeIds(new Set());
    setLoadTypes(new Set(["CPT_PERSREL"]));
    setActiveTypes(new Set(["CPT_PERSREL"]));
  }, [rootCustomer]);

  return (
    <GraphDataContext.Provider
      value={{
        rootCustomer,
        ...graphData,
        expandedNodeIds,
        setExpandedNodeIds,
        activeTypes,
        setActiveTypes,
      }}
    >
      {children}
    </GraphDataContext.Provider>
  );
}

export function useGraphDataContext() {
  const ctx = useContext(GraphDataContext);
  if (!ctx)
    throw new Error(
      "useGraphDataContext must be used within a GraphDataProvider"
    );
  return ctx;
}
