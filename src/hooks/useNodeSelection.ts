"use client";

import { useState, useCallback } from "react";
import type { CustomerNode } from "@/types/graph";

export function useNodeSelection() {
  const [selectedNode, setSelectedNode] = useState<CustomerNode | null>(null);
  const [highlightedNeighbors, setHighlightedNeighbors] = useState<
    Set<string>
  >(new Set());

  const selectNode = useCallback((node: CustomerNode | null) => {
    setSelectedNode(node);
  }, []);

  const setNeighbors = useCallback((neighborIds: string[]) => {
    setHighlightedNeighbors(new Set(neighborIds));
  }, []);

  const clearSelection = useCallback(() => {
    setSelectedNode(null);
    setHighlightedNeighbors(new Set());
  }, []);

  return {
    selectedNode,
    highlightedNeighbors,
    selectNode,
    setNeighbors,
    clearSelection,
  };
}
