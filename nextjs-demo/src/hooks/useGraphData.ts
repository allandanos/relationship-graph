"use client";

import { useState, useEffect, useMemo, useCallback } from "react";
import Graph from "graphology";
import type { GraphPayload } from "@/types/graph";
import { buildGraphologyGraph, computeDegrees } from "@/lib/degree-traversal";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "";
const DEFAULT_ROOT = "cust_001";

export interface GraphPageParams {
  rootCustomer: string;
  maxDegree: number;
}

export function useGraphData(params: GraphPageParams) {
  const { rootCustomer = DEFAULT_ROOT, maxDegree = 5 } = params;

  const [payload, setPayload] = useState<GraphPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setLoading(true);
    setError(null);

    let url: string;
    if (API_URL) {
      const sp = new URLSearchParams();
      sp.set("rootCustomer", rootCustomer);
      sp.set("maxDegree", String(maxDegree));
      url = `${API_URL}/graph?${sp.toString()}`;
    } else {
      url = "/sample-data.json";
    }

    fetch(url)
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
  }, [rootCustomer, maxDegree]);

  const graph = useMemo(() => {
    if (!payload) return null;
    return buildGraphologyGraph(payload.nodes, payload.links);
  }, [payload]);

  const degrees = useMemo(() => {
    if (!payload) return null;
    const hasServerDegrees = payload.nodes.some(
      (n) => n.degree !== undefined && n.degree !== null
    );
    if (hasServerDegrees) {
      const deg = new Map<string, number>();
      for (const node of payload.nodes) {
        deg.set(node.id, node.degree ?? -1);
      }
      return deg;
    }
    if (!graph) return null;
    return computeDegrees(graph, payload.rootCustomer, payload.meta.maxDepth);
  }, [payload, graph]);

  const getNodeDegree = useCallback(
    (nodeId: string): number => {
      return degrees?.get(nodeId) ?? -1;
    },
    [degrees]
  );

  return { payload, graph, degrees, getNodeDegree, loading, error };
}
