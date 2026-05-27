"use client";

import { useState, useCallback } from "react";
import type { CustomerNode } from "@/types/graph";

export function useNodeSelection() {
  const [selectedNode, setSelectedNode] = useState<CustomerNode | null>(null);
  const [highlightedNeighbors, setHighlightedNeighbors] = useState<
    Set<string>
  >(new Set());
  const [pathEdgeKeys, setPathEdgeKeys] = useState<Set<string>>(new Set());
  const [neighborEdgeKeys, setNeighborEdgeKeys] = useState<Set<string>>(
    new Set()
  );

  const selectNode = useCallback((node: CustomerNode | null) => {
    setSelectedNode(node);
  }, []);

  const setNeighbors = useCallback((neighborIds: string[]) => {
    setHighlightedNeighbors(new Set(neighborIds));
  }, []);

  const setEdges = useCallback(
    (path: Set<string>, neighbors: Set<string>) => {
      setPathEdgeKeys(path);
      setNeighborEdgeKeys(neighbors);
    },
    []
  );

  const clearSelection = useCallback(() => {
    setSelectedNode(null);
    setHighlightedNeighbors(new Set());
    setPathEdgeKeys(new Set());
    setNeighborEdgeKeys(new Set());
  }, []);

  return {
    selectedNode,
    highlightedNeighbors,
    pathEdgeKeys,
    neighborEdgeKeys,
    selectNode,
    setNeighbors,
    setEdges,
    clearSelection,
  };
}
