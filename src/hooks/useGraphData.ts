"use client";

import { useState, useEffect, useMemo, useCallback } from "react";
import Graph from "graphology";
import type { GraphPayload } from "@/types/graph";
import { buildGraphologyGraph, computeDegrees } from "@/lib/degree-traversal";

export function useGraphData(dataUrl: string) {
  const [payload, setPayload] = useState<GraphPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch(dataUrl)
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json();
      })
      .then((data: GraphPayload) => {
        setPayload(data);
        setLoading(false);
      })
      .catch((err) => {
        setError(err.message);
        setLoading(false);
      });
  }, [dataUrl]);

  const graph = useMemo(() => {
    if (!payload) return null;
    return buildGraphologyGraph(payload.nodes, payload.links);
  }, [payload]);

  const degrees = useMemo(() => {
    if (!graph || !payload) return null;
    return computeDegrees(graph, payload.rootCustomer, payload.meta.maxDepth);
  }, [graph, payload]);

  const getNodeDegree = useCallback(
    (nodeId: string): number => {
      return degrees?.get(nodeId) ?? -1;
    },
    [degrees]
  );

  return { payload, graph, degrees, getNodeDegree, loading, error };
}
