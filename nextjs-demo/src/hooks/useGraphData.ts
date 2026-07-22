
import { useState, useEffect, useCallback, useRef } from "react";
import Graph from "graphology";
import type {
  GraphPayload,
  CustomerNode,
  RelationshipLink,
  StreamMetaEvent,
  StreamNodesEvent,
  StreamLinksEvent,
} from "@/types/graph";
import { simulateGraph } from "@/lib/staticGraph";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "";
const STATIC = !API_URL;
const DEFAULT_ROOT = "HUB_0500";
const EXPAND_DEGREE = 1;

export interface GraphPageParams {
  rootCustomer: string;
  linkTypes?: Set<string>;
  mode?: "stream" | "rest";
}

export interface StreamStats {
  totalNodes: number;
  totalLinks: number;
  receivedNodes: number;
  receivedLinks: number;
  currentDegree: number;
  maxDepth: number;
}

export function useGraphData(params: GraphPageParams) {
  const { rootCustomer = DEFAULT_ROOT, linkTypes, mode = "stream" } = params;

  const linkTypesKey = linkTypes ? Array.from(linkTypes).sort().join(",") : "";

  const [payload, setPayload] = useState<GraphPayload | null>(null);
  const [graph, setGraph] = useState<Graph | null>(null);
  const [degrees, setDegrees] = useState<Map<string, number> | null>(null);
  const [loading, setLoading] = useState(true);
  const [streaming, setStreaming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Incremented on each graph mutation so downstream useMemo recomputes
  const [graphEpoch, setGraphEpoch] = useState(0);
  const [streamStats, setStreamStats] = useState<StreamStats | null>(null);

  // Refs for incremental graph building (avoid stale closure issues)
  const graphRef = useRef<Graph | null>(null);
  const nodesRef = useRef<CustomerNode[]>([]);
  const linksRef = useRef<RelationshipLink[]>([]);
  const degreesRef = useRef<Map<string, number>>(new Map());
  const statsRef = useRef<StreamStats>({
    totalNodes: 0,
    totalLinks: 0,
    receivedNodes: 0,
    receivedLinks: 0,
    currentDegree: 0,
    maxDepth: 0,
  });

  // Build the graphology graph from a full payload (REST + static initial).
  const applyInitial = useCallback((data: GraphPayload) => {
    const g = new Graph({ multi: false, type: "undirected" });
    const degMap = new Map<string, number>();
    for (const node of data.nodes) {
      try {
        g.addNode(node.id, { ...node });
      } catch {
        // Skip duplicate nodes
      }
      if (node.degree != null) degMap.set(node.id, node.degree);
    }
    for (const link of data.links) {
      const src = typeof link.source === "string" ? link.source : (link.source as string);
      const tgt = typeof link.target === "string" ? link.target : (link.target as string);
      if (!g.hasNode(src) || !g.hasNode(tgt)) continue;
      try {
        g.addUndirectedEdge(src, tgt, { ...link });
      } catch {
        // Skip duplicate edges
      }
    }

    const totalNodes = data.meta?.totalNodes ?? data.nodes.length;
    const totalLinks = data.meta?.totalLinks ?? data.links.length;
    const maxDepth = data.meta?.maxDepth ?? 0;

    graphRef.current = g;
    nodesRef.current = data.nodes;
    linksRef.current = data.links;
    degreesRef.current = degMap;
    statsRef.current = {
      totalNodes,
      totalLinks,
      receivedNodes: data.nodes.length,
      receivedLinks: data.links.length,
      currentDegree: maxDepth,
      maxDepth,
    };

    setPayload(data);
    setGraph(g);
    setDegrees(new Map(degMap));
    setLoading(false);
    setStreaming(false);
    setGraphEpoch(1);
    setStreamStats({ ...statsRef.current });
  }, []);

  // Merge a payload into the existing graph (REST + static expand).
  const applyExpand = useCallback((data: GraphPayload) => {
    const g = graphRef.current;
    if (!g) return;

    const existingIds = new Set(nodesRef.current.map((n) => n.id));
    const newNodes: CustomerNode[] = [];

    for (const node of data.nodes) {
      try {
        g.addNode(node.id, { ...node });
      } catch {
        if (node.neighborCount != null) {
          g.mergeNodeAttributes(node.id, { neighborCount: node.neighborCount });
        }
      }
      if (!existingIds.has(node.id)) {
        newNodes.push(node);
      }
    }

    const newLinks: RelationshipLink[] = [];
    for (const link of data.links) {
      const src = typeof link.source === "string" ? link.source : (link.source as string);
      const tgt = typeof link.target === "string" ? link.target : (link.target as string);
      if (!g.hasNode(src) || !g.hasNode(tgt)) continue;
      try {
        g.addUndirectedEdge(src, tgt, { ...link });
        newLinks.push(link);
      } catch {
        // Skip duplicate edges
      }
    }

    nodesRef.current = [...nodesRef.current, ...newNodes];
    linksRef.current = [...linksRef.current, ...newLinks];
    setGraphEpoch((v) => v + 1);
    setPayload((prev) =>
      prev ? { ...prev, nodes: [...nodesRef.current], links: [...linksRef.current] } : prev
    );
    setStreaming(false);
  }, []);

  useEffect(() => {
    setLoading(true);
    setError(null);
    setStreaming(false);
    setPayload(null);
    setGraph(null);
    setDegrees(null);
    setGraphEpoch(0);
    setStreamStats(null);
    nodesRef.current = [];
    linksRef.current = [];
    degreesRef.current = new Map();
    statsRef.current = {
      totalNodes: 0,
      totalLinks: 0,
      receivedNodes: 0,
      receivedLinks: 0,
      currentDegree: 0,
      maxDepth: 0,
    };

    // Static (standalone, no backend): slice the captured HUB_0500 snapshot.
    if (STATIC) {
      setStreaming(true);
      simulateGraph(rootCustomer, EXPAND_DEGREE, linkTypes, {
        mode,
        operation: "initial",
      })
        .then(applyInitial)
        .catch((err: unknown) => {
          setError(err instanceof Error ? err.message : "Failed to load graph snapshot");
          setLoading(false);
          setStreaming(false);
        });
      return;
    }

    // Build query params (shared between REST and SSE)
    const sp = new URLSearchParams();
    sp.set("rootCustomer", rootCustomer);
    sp.set("maxDegree", String(EXPAND_DEGREE));
    if (linkTypes && linkTypes.size > 0) {
      sp.set("linkTypes", Array.from(linkTypes).join(","));
    }

    // REST mode: single fetch to /graph
    if (mode === "rest") {
      const url = `${API_URL}/graph?${sp.toString()}`;
      setStreaming(true);
      fetch(url)
        .then((res) => {
          if (!res.ok) throw new Error(`HTTP ${res.status}`);
          return res.json();
        })
        .then((data: GraphPayload) => applyInitial(data))
        .catch((err) => {
          setError(err.message);
          setLoading(false);
          setStreaming(false);
        });
      return;
    }

    // SSE streaming from API
    const url = `${API_URL}/graph/stream?${sp.toString()}`;

    const es = new EventSource(url);

    es.addEventListener("meta", (e: MessageEvent) => {
      const meta = JSON.parse(e.data) as StreamMetaEvent;

      const graphPayload: GraphPayload = {
        version: "1.0",
        generatedAt: new Date().toISOString(),
        rootCustomer: meta.rootCustomer,
        nodes: [],
        links: [],
        meta: {
          totalNodes: meta.totalNodes,
          totalLinks: meta.totalLinks,
          maxDepth: meta.maxDepth,
          degreeDistribution: meta.degreeDistribution,
          totalReachable: meta.totalReachable,
        },
      };

      const g = new Graph({ multi: false, type: "undirected" });

      nodesRef.current = [];
      linksRef.current = [];
      degreesRef.current = new Map();
      graphRef.current = g;
      statsRef.current = {
        totalNodes: meta.totalNodes,
        totalLinks: meta.totalLinks,
        receivedNodes: 0,
        receivedLinks: 0,
        currentDegree: 0,
        maxDepth: meta.maxDepth,
      };

      setPayload(graphPayload);
      setGraph(g);
      setDegrees(new Map());
      setLoading(false);
      setStreaming(true);
      setGraphEpoch(1);
      setStreamStats({ ...statsRef.current });
    });

    es.addEventListener("nodes", (e: MessageEvent) => {
      const event = JSON.parse(e.data) as StreamNodesEvent;
      const g = graphRef.current;
      if (!g) return;

      const degree = event.degree;
      for (const node of event.nodes) {
        try {
          g.addNode(node.id, { ...node });
        } catch {
          // Skip duplicate nodes
        }
        degreesRef.current.set(node.id, degree);
      }

      statsRef.current.receivedNodes += event.nodes.length;
      statsRef.current.currentDegree = degree;

      nodesRef.current = [...nodesRef.current, ...event.nodes];
      setGraphEpoch((v) => v + 1);
      setDegrees(new Map(degreesRef.current));
      setPayload((prev) =>
        prev ? { ...prev, nodes: [...nodesRef.current] } : prev
      );
      setStreamStats({ ...statsRef.current });
    });

    es.addEventListener("links", (e: MessageEvent) => {
      const event = JSON.parse(e.data) as StreamLinksEvent;
      const g = graphRef.current;
      if (!g) return;

      for (const link of event.links) {
        const src =
          typeof link.source === "string" ? link.source : (link.source as string);
        const tgt =
          typeof link.target === "string" ? link.target : (link.target as string);
        if (!g.hasNode(src) || !g.hasNode(tgt)) continue;
        try {
          g.addUndirectedEdge(src, tgt, { ...link });
        } catch {
          // Skip duplicate edges
        }
      }

      statsRef.current.receivedLinks += event.links.length;

      linksRef.current = [...linksRef.current, ...event.links];
      setGraphEpoch((v) => v + 1);
      setPayload((prev) =>
        prev ? { ...prev, links: [...linksRef.current] } : prev
      );
      setStreamStats({ ...statsRef.current });
    });

    es.addEventListener("complete", (e: MessageEvent) => {
      const data = JSON.parse(e.data);
      statsRef.current.totalLinks = data.totalLinks ?? statsRef.current.totalLinks;
      statsRef.current.totalNodes = data.totalNodes ?? statsRef.current.totalNodes;
      setStreamStats((prev) => prev ? { ...prev, totalLinks: statsRef.current.totalLinks, totalNodes: statsRef.current.totalNodes } : null);
      setStreaming(false);
      es.close();
    });

    es.onerror = () => {
      // If we never got meta, it's a real error
      if (!graphRef.current) {
        setError("Failed to connect to graph stream");
        setLoading(false);
      }
      setStreaming(false);
      es.close();
    };

    return () => {
      es.close();
    };
  }, [rootCustomer, linkTypesKey, mode, applyInitial]);

  const expandNode = useCallback(
    (nodeId: string, expandLinkTypes?: Set<string>) => {
      if (!graphRef.current) return;

      // Static (standalone) mode: slice the snapshot from this node.
      if (STATIC) {
        setStreaming(true);
        simulateGraph(nodeId, EXPAND_DEGREE, expandLinkTypes, {
          mode,
          operation: "expand",
        })
          .then(applyExpand)
          .catch(() => {
            setStreaming(false);
          });
        return;
      }

      const sp = new URLSearchParams();
      sp.set("rootCustomer", nodeId);
      sp.set("maxDegree", String(EXPAND_DEGREE));
      if (expandLinkTypes && expandLinkTypes.size > 0) {
        sp.set("linkTypes", Array.from(expandLinkTypes).join(","));
      }

      // REST mode: single fetch to /graph
      if (mode === "rest") {
        const url = `${API_URL}/graph?${sp.toString()}`;
        setStreaming(true);
        fetch(url)
          .then((res) => {
            if (!res.ok) throw new Error(`HTTP ${res.status}`);
            return res.json();
          })
          .then((data: GraphPayload) => applyExpand(data))
          .catch(() => {
            setStreaming(false);
          });
        return;
      }

      const url = `${API_URL}/graph/stream?${sp.toString()}`;

      const es = new EventSource(url);

      es.addEventListener("meta", () => {
        // Don't reset — just validate the stream started
      });

      es.addEventListener("nodes", (e: MessageEvent) => {
        const event = JSON.parse(e.data) as StreamNodesEvent;
        const g = graphRef.current;
        if (!g) return;

        const existingIds = new Set(nodesRef.current.map((n) => n.id));
        const newNodes: CustomerNode[] = [];

        for (const node of event.nodes) {
          try {
            g.addNode(node.id, { ...node });
          } catch {
            // Skip duplicate nodes
          }
          if (!existingIds.has(node.id)) {
            newNodes.push(node);
          }
        }

        nodesRef.current = [...nodesRef.current, ...newNodes];
        setGraphEpoch((v) => v + 1);
        setPayload((prev) =>
          prev ? { ...prev, nodes: [...nodesRef.current] } : prev
        );
      });

      es.addEventListener("links", (e: MessageEvent) => {
        const event = JSON.parse(e.data) as StreamLinksEvent;
        const g = graphRef.current;
        if (!g) return;

        const newLinks: RelationshipLink[] = [];

        for (const link of event.links) {
          const src =
            typeof link.source === "string" ? link.source : (link.source as string);
          const tgt =
            typeof link.target === "string" ? link.target : (link.target as string);
          if (!g.hasNode(src) || !g.hasNode(tgt)) continue;
          try {
            g.addUndirectedEdge(src, tgt, { ...link });
            newLinks.push(link);
          } catch {
            // Skip duplicate edges
          }
        }

        linksRef.current = [...linksRef.current, ...newLinks];
        setGraphEpoch((v) => v + 1);
        setPayload((prev) =>
          prev ? { ...prev, links: [...linksRef.current] } : prev
        );
      });

      es.addEventListener("complete", () => {
        // Final epoch bump to trigger downstream recomputation
        setGraphEpoch((v) => v + 1);
        setStreaming(false);
        es.close();
      });

      es.onerror = () => {
        setStreaming(false);
        es.close();
      };
    },
    [mode, applyExpand]
  );

  const getNodeDegree = useCallback(
    (nodeId: string): number => {
      return degrees?.get(nodeId) ?? -1;
    },
    [degrees]
  );

  return { payload, graph, graphEpoch, degrees, getNodeDegree, expandNode, loading, streaming, streamStats, error };
}
