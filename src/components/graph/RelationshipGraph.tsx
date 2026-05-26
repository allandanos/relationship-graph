"use client";

import { useState, useCallback, useMemo } from "react";
import dynamic from "next/dynamic";
import type { ViewMode, CustomerNode, RelationshipType } from "@/types/graph";
import { useGraphData } from "@/hooks/useGraphData";
import { useDegreeFilter } from "@/hooks/useDegreeFilter";
import { useGraphSearch } from "@/hooks/useGraphSearch";
import { useNodeSelection } from "@/hooks/useNodeSelection";
import { useTheme } from "@/hooks/useTheme";
import {
  getNeighbors,
  shortestPathEdgeKeys,
  getNeighborEdgeKeys,
} from "@/lib/degree-traversal";
import GraphControls from "./GraphControls";
import NodeDetail from "./NodeDetail";

const Graph2D = dynamic(() => import("./Graph2D"), { ssr: false });
const Graph3D = dynamic(() => import("./Graph3D"), { ssr: false });

const ALL_TYPES: RelationshipType[] = [
  "colleague",
  "friend",
  "family",
  "advisor",
  "investor",
  "client",
  "vendor",
  "partner",
  "mentor",
  "alumni",
];

interface RelationshipGraphProps {
  dataUrl?: string;
}

export default function RelationshipGraph({
  dataUrl = "/sample-data.json",
}: RelationshipGraphProps) {
  const { payload, graph, degrees, getNodeDegree, loading, error } =
    useGraphData(dataUrl);
  const { theme, toggleTheme } = useTheme();
  const [viewMode, setViewMode] = useState<ViewMode>("2d");
  const [maxDegree, setMaxDegree] = useState(3);
  const [activeTypes, setActiveTypes] = useState<Set<RelationshipType>>(
    () => new Set(ALL_TYPES)
  );
  const {
    selectedNode,
    highlightedNeighbors,
    pathEdgeKeys,
    neighborEdgeKeys,
    selectNode,
    setNeighbors,
    setEdges,
    clearSelection,
  } = useNodeSelection();
  const { query, results, search, clear } = useGraphSearch(graph);

  const { nodes: degreeNodes, links: degreeLinks } = useDegreeFilter(
    graph,
    payload?.rootCustomer ?? null,
    maxDegree
  );

  const { nodes, links } = useMemo(() => {
    if (activeTypes.size === ALL_TYPES.length) {
      return { nodes: degreeNodes, links: degreeLinks };
    }

    const filteredLinks = degreeLinks.filter((link) =>
      activeTypes.has(link.type as RelationshipType)
    );

    const connectedNodeIds = new Set<string>();
    for (const link of filteredLinks) {
      const src =
        typeof link.source === "string" ? link.source : String(link.source);
      const tgt =
        typeof link.target === "string" ? link.target : String(link.target);
      connectedNodeIds.add(src);
      connectedNodeIds.add(tgt);
    }

    const filteredNodes = degreeNodes.filter((node) =>
      connectedNodeIds.has(node.id)
    );

    return { nodes: filteredNodes, links: filteredLinks };
  }, [degreeNodes, degreeLinks, activeTypes]);

  const handleNodeClick = useCallback(
    (node: CustomerNode) => {
      selectNode(node);
      if (graph && payload) {
        const neighbors = getNeighbors(graph, node.id);
        setNeighbors(neighbors);
        const pathKeys = shortestPathEdgeKeys(
          graph,
          payload.rootCustomer,
          node.id
        );
        const neighborKeys = getNeighborEdgeKeys(graph, node.id);
        setEdges(pathKeys, neighborKeys);
      }
    },
    [graph, payload, selectNode, setNeighbors, setEdges]
  );

  const handleBackgroundClick = useCallback(() => {
    clearSelection();
  }, [clearSelection]);

  const handleSearchResultClick = useCallback(
    (nodeId: string) => {
      if (!graph) return;
      const attrs = graph.getNodeAttributes(nodeId);
      const node: CustomerNode = {
        id: nodeId,
        name: attrs.name ?? nodeId,
        email: attrs.email,
        avatar: attrs.avatar,
        type: attrs.type ?? "individual",
        tags: attrs.tags,
        metadata: attrs.metadata,
      };
      selectNode(node);
      setNeighbors(getNeighbors(graph, nodeId));
      if (payload) {
        const pathKeys = shortestPathEdgeKeys(
          graph,
          payload.rootCustomer,
          nodeId
        );
        const neighborKeys = getNeighborEdgeKeys(graph, nodeId);
        setEdges(pathKeys, neighborKeys);
      }
      clear();
    },
    [graph, payload, selectNode, setNeighbors, setEdges, clear]
  );

  if (loading) {
    return (
      <div
        style={{
          width: "100%",
          height: "100vh",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: theme === "dark" ? "#0f172a" : "#faf9f6",
          color: theme === "dark" ? "#e2e8f0" : "#1e293b",
          fontFamily: "Inter, system-ui, sans-serif",
        }}
      >
        <div style={{ textAlign: "center" }}>
          <div
            style={{
              width: 32,
              height: 32,
              border: `3px solid ${theme === "dark" ? "#334155" : "#e2e8f0"}`,
              borderTopColor: theme === "dark" ? "#60a5fa" : "#3b82f6",
              borderRadius: "50%",
              animation: "spin 0.8s linear infinite",
              margin: "0 auto 12px",
            }}
          />
          <div style={{ fontSize: 14, opacity: 0.7 }}>
            Loading relationship graph...
          </div>
        </div>
        <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
      </div>
    );
  }

  if (error) {
    return (
      <div
        style={{
          width: "100%",
          height: "100vh",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: theme === "dark" ? "#0f172a" : "#faf9f6",
          color: theme === "dark" ? "#f87171" : "#dc2626",
          fontFamily: "Inter, system-ui, sans-serif",
        }}
      >
        <div style={{ textAlign: "center" }}>
          <div style={{ fontSize: 18, fontWeight: 600, marginBottom: 8 }}>
            Failed to load graph data
          </div>
          <div style={{ fontSize: 14, opacity: 0.7 }}>{error}</div>
        </div>
      </div>
    );
  }

  return (
    <div
      style={{
        width: "100%",
        height: "100vh",
        position: "relative",
        overflow: "hidden",
        fontFamily: "Inter, system-ui, sans-serif",
      }}
    >
      {viewMode === "2d" ? (
        <Graph2D
          nodes={nodes}
          links={links}
          rootId={payload?.rootCustomer ?? ""}
          degrees={degrees}
          theme={theme}
          selectedNodeId={selectedNode?.id ?? null}
          highlightedNeighbors={highlightedNeighbors}
          pathEdgeKeys={pathEdgeKeys}
          neighborEdgeKeys={neighborEdgeKeys}
          searchResults={results}
          onNodeClick={handleNodeClick}
          onBackgroundClick={handleBackgroundClick}
        />
      ) : (
        <Graph3D
          nodes={nodes}
          links={links}
          rootId={payload?.rootCustomer ?? ""}
          degrees={degrees}
          theme={theme}
          selectedNodeId={selectedNode?.id ?? null}
          highlightedNeighbors={highlightedNeighbors}
          pathEdgeKeys={pathEdgeKeys}
          neighborEdgeKeys={neighborEdgeKeys}
          searchResults={results}
          onNodeClick={handleNodeClick}
          onBackgroundClick={handleBackgroundClick}
        />
      )}

      <GraphControls
        viewMode={viewMode}
        onViewModeChange={setViewMode}
        theme={theme}
        onThemeToggle={toggleTheme}
        maxDegree={maxDegree}
        onDegreeChange={setMaxDegree}
        activeTypes={activeTypes}
        onActiveTypesChange={setActiveTypes}
        totalNodes={payload?.meta.totalNodes ?? 0}
        visibleNodes={nodes.length}
        visibleLinks={links.length}
        searchQuery={query}
        searchResults={results}
        onSearch={search}
        onSearchClear={clear}
        onSearchResultClick={handleSearchResultClick}
      />

      <NodeDetail
        node={selectedNode}
        neighborCount={highlightedNeighbors.size}
        degree={selectedNode ? getNodeDegree(selectedNode.id) : 0}
        theme={theme}
        onClose={clearSelection}
      />
    </div>
  );
}
