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
  focalCustomer?: string | null;
  degree1Page?: number;
  degree1PageSize?: number;
  degree2PageSize?: number;
  relationshipTypes?: string[];
  pinnedNodes?: string[];
}

export function useGraphData(params: GraphPageParams) {
  const {
    rootCustomer = DEFAULT_ROOT,
    maxDegree = 5,
    focalCustomer,
    degree1Page = 0,
    degree1PageSize = 10,
    degree2PageSize = 3,
    relationshipTypes,
    pinnedNodes,
  } = params;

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
      if (focalCustomer) sp.set("focalCustomer", focalCustomer);
      if (degree1Page > 0) sp.set("degree1Page", String(degree1Page));
      if (degree1PageSize !== 10) sp.set("degree1PageSize", String(degree1PageSize));
      if (degree2PageSize !== 3) sp.set("degree2PageSize", String(degree2PageSize));
      if (relationshipTypes && relationshipTypes.length > 0) {
        sp.set("relationshipTypes", relationshipTypes.join(","));
      }
      if (pinnedNodes && pinnedNodes.length > 0) {
        sp.set("pinnedNodes", pinnedNodes.join(","));
      }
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
  }, [
    rootCustomer,
    maxDegree,
    focalCustomer,
    degree1Page,
    degree1PageSize,
    degree2PageSize,
    relationshipTypes?.join(","),
    pinnedNodes?.join(","),
  ]);

  const graph = useMemo(() => {
    if (!payload) return null;
    return buildGraphologyGraph(payload.nodes, payload.links);
  }, [payload]);

  // Derive degrees from server-provided degree, fallback to computeDegrees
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
    // Static fallback: compute degrees client-side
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
