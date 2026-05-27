"use client";

import { useMemo } from "react";
import Graph from "graphology";
import { filterToDegree } from "@/lib/degree-traversal";

export function useDegreeFilter(
  graph: Graph | null,
  rootId: string | null,
  maxDegree: number
) {
  return useMemo(() => {
    if (!graph || !rootId) return { nodes: [], links: [] };
    return filterToDegree(graph, rootId, maxDegree);
  }, [graph, rootId, maxDegree]);
}
