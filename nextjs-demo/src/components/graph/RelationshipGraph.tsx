"use client";

import { useState, useCallback, useMemo, useRef } from "react";
import dynamic from "next/dynamic";
import type {
  ViewMode,
  CustomerNode,
  CustomerType,
  RelationshipType,
  ThemeMode,
} from "@/types/graph";
import { CATEGORY_GROUPS, RELATIONSHIP_LABELS } from "@/types/graph";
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
import { getRelationshipColor } from "@/lib/graph-styles";
import GraphControls from "./GraphControls";
import NodeDetail from "./NodeDetail";
import GraphNav from "./GraphNav";

const Graph2D = dynamic(() => import("./Graph2D"), { ssr: false });
const Graph3D = dynamic(() => import("./Graph3D"), { ssr: false });

const ALL_TYPES: RelationshipType[] = CATEGORY_GROUPS.flatMap((g) => g.types);

interface RelationshipGraphProps {
  dataUrl?: string;
}

const emphasized = (isDark: boolean) =>
  isDark ? "#cbd5e1" : "#475569";

function formatTooltipRelationship(
  hoveredType: CustomerType,
  relType: RelationshipType,
  neighborName: string,
  neighborType: CustomerType,
  isDark: boolean
) {
  const label = RELATIONSHIP_LABELS[relType];
  const emph = { color: emphasized(isDark) };

  switch (relType) {
    // Related Parties — commercial→retail direction
    case "authorized-representative":
    case "authorized-signatory":
    case "beneficial-owner":
      if (hoveredType === "commercial" && neighborType === "retail") {
        return (
          <>
            {neighborName}
            {" is "}
            <span style={emph}>{label}</span>
          </>
        );
      }
      return (
        <>
          <span style={emph}>{label}</span>
          {" of "}
          {neighborName}
        </>
      );

    // Related Parties — retail↔retail
    case "personal-relationship":
      return (
        <>
          <span style={emph}>{label}</span>
          {" with "}
          {neighborName}
        </>
      );

    // Joint Holders — retail↔retail
    case "joint-holder-or":
    case "joint-holder-and":
      return (
        <>
          <span style={emph}>{label}</span>
          {" with "}
          {neighborName}
        </>
      );

    // Business External — commercial↔commercial
    case "business-client":
      return (
        <>
          <span style={emph}>Client / Customer</span>
          {" of "}
          {neighborName}
        </>
      );
    case "business-vendor":
      return (
        <>
          <span style={emph}>Vendor / Supplier</span>
          {" of "}
          {neighborName}
        </>
      );
    case "business-partner":
      return (
        <>
          <span style={emph}>B2B Partner</span>
          {" with "}
          {neighborName}
        </>
      );

    // Business Internal — commercial→retail (employer), retail↔retail (colleague)
    case "business-employer":
      if (hoveredType === "commercial") {
        return (
          <>
            <span style={emph}>Employer</span>
            {" of "}
            {neighborName}
          </>
        );
      }
      return (
        <>
          <span style={emph}>Employee</span>
          {" of "}
          {neighborName}
        </>
      );
    case "business-colleague":
      return (
        <>
          <span style={emph}>Colleague / Peer</span>
          {" with "}
          {neighborName}
        </>
      );

    default:
      return (
        <>
          <span style={emph}>{label}</span>
          {" — "}
          {neighborName}
        </>
      );
  }
}

interface HoveredInfo {
  node: CustomerNode;
  relationships: Array<{ type: RelationshipType; neighborName: string; neighborType: CustomerType }>;
}

export default function RelationshipGraph({
  dataUrl = "/sample-data.json",
}: RelationshipGraphProps) {
  const { payload, graph, degrees, getNodeDegree, loading, error } =
    useGraphData(dataUrl);
  const { theme, toggleTheme } = useTheme();
  const [viewMode, setViewMode] = useState<ViewMode>("2d");
  const [maxDegree, setMaxDegree] = useState(2);
  const [showLabels, setShowLabels] = useState(false);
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

  const [hoveredInfo, setHoveredInfo] = useState<HoveredInfo | null>(null);
  const [tooltipPos, setTooltipPos] = useState({ x: 0, y: 0 });
  const tooltipRef = useRef<HTMLDivElement>(null);

  const { nodes: degreeNodes, links: degreeLinks } = useDegreeFilter(
    graph,
    payload?.rootCustomer ?? null,
    maxDegree
  );

  const nodes = degreeNodes;
  const links = degreeLinks;

  const filteredLinkPairs = useMemo(() => {
    if (activeTypes.size === ALL_TYPES.length) return null;
    const pairs = new Set<string>();
    for (const link of degreeLinks) {
      if (activeTypes.has(link.type as RelationshipType)) {
        const src = typeof link.source === "string" ? link.source : String(link.source);
        const tgt = typeof link.target === "string" ? link.target : String(link.target);
        pairs.add(src < tgt ? `${src}::${tgt}` : `${tgt}::${src}`);
      }
    }
    const connectedNodeIds = new Set<string>();
    for (const link of degreeLinks) {
      if (activeTypes.has(link.type as RelationshipType)) {
        const src = typeof link.source === "string" ? link.source : String(link.source);
        const tgt = typeof link.target === "string" ? link.target : String(link.target);
        connectedNodeIds.add(src);
        connectedNodeIds.add(tgt);
      }
    }
    return { linkPairs: pairs, nodeIds: connectedNodeIds };
  }, [degreeLinks, activeTypes]);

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
        type: attrs.type ?? "retail",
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

  const handleNodeHover = useCallback(
    (node: CustomerNode | null, x: number, y: number) => {
      if (!node || !graph) {
        setHoveredInfo(null);
        return;
      }

      const visibleNodeIds = new Set(nodes.map((n) => n.id));
      const edgePairStr = (a: string, b: string) =>
        a < b ? `${a}::${b}` : `${b}::${a}`;

      const relationships: Array<{
        type: RelationshipType;
        neighborName: string;
        neighborType: CustomerType;
      }> = [];
      graph.forEachEdge(node.id, (_edge, attrs, source, target) => {
        const neighborId = source === node.id ? target : source;

        if (!visibleNodeIds.has(neighborId)) return;

        if (filteredLinkPairs) {
          const pair = edgePairStr(source, target);
          if (!filteredLinkPairs.linkPairs.has(pair)) return;
        }

        const neighborAttrs = graph.getNodeAttributes(neighborId);
        relationships.push({
          type: (attrs.type as RelationshipType) ?? "personal-relationship",
          neighborName: neighborAttrs.name ?? neighborId,
          neighborType: (neighborAttrs.type as CustomerType) ?? "retail",
        });
      });

      setHoveredInfo({ node, relationships });
      setTooltipPos({ x, y });
    },
    [graph, nodes, filteredLinkPairs]
  );

  const isDark = theme === "dark";

  if (loading) {
    return (
      <div
        style={{
          width: "100%",
          height: "100vh",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: isDark ? "#0f172a" : "#faf9f6",
          color: isDark ? "#e2e8f0" : "#1e293b",
          fontFamily: "Inter, system-ui, sans-serif",
        }}
      >
        <div style={{ textAlign: "center" }}>
          <div
            style={{
              width: 32,
              height: 32,
              border: `3px solid ${isDark ? "#334155" : "#e2e8f0"}`,
              borderTopColor: isDark ? "#60a5fa" : "#3b82f6",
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
          background: isDark ? "#0f172a" : "#faf9f6",
          color: isDark ? "#f87171" : "#dc2626",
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
      <GraphNav active="graph" />

      {viewMode === "2d" ? (
        <Graph2D
          nodes={nodes}
          links={links}
          rootId={payload?.rootCustomer ?? ""}
          degrees={degrees}
          theme={theme}
          showLabels={showLabels}
          selectedNodeId={selectedNode?.id ?? null}
          highlightedNeighbors={highlightedNeighbors}
          pathEdgeKeys={pathEdgeKeys}
          neighborEdgeKeys={neighborEdgeKeys}
          filteredLinkPairs={filteredLinkPairs}
          searchResults={results}
          onNodeClick={handleNodeClick}
          onNodeHover={handleNodeHover}
          onBackgroundClick={handleBackgroundClick}
        />
      ) : (
        <Graph3D
          nodes={nodes}
          links={links}
          rootId={payload?.rootCustomer ?? ""}
          degrees={degrees}
          theme={theme}
          showLabels={showLabels}
          selectedNodeId={selectedNode?.id ?? null}
          highlightedNeighbors={highlightedNeighbors}
          pathEdgeKeys={pathEdgeKeys}
          neighborEdgeKeys={neighborEdgeKeys}
          filteredLinkPairs={filteredLinkPairs}
          searchResults={results}
          onNodeClick={handleNodeClick}
          onNodeHover={handleNodeHover}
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
        showLabels={showLabels}
        onShowLabelsChange={setShowLabels}
        activeTypes={activeTypes}
        onActiveTypesChange={setActiveTypes}
        totalNodes={payload?.meta.totalNodes ?? 0}
        visibleNodes={filteredLinkPairs ? filteredLinkPairs.nodeIds.size : nodes.length}
        visibleLinks={filteredLinkPairs ? filteredLinkPairs.linkPairs.size : links.length}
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

      {hoveredInfo && (
        <div
          ref={tooltipRef}
          style={{
            position: "absolute",
            left: Math.min(tooltipPos.x + 16, window.innerWidth - 260),
            top: Math.max(tooltipPos.y - 12, 8),
            zIndex: 20,
            padding: "10px 12px",
            borderRadius: 8,
            border: `1px solid ${isDark ? "rgba(148,163,184,0.2)" : "rgba(0,0,0,0.1)"}`,
            background: isDark
              ? "rgba(15,23,42,0.95)"
              : "rgba(255,255,255,0.97)",
            backdropFilter: "blur(12px)",
            boxShadow: isDark
              ? "0 4px 24px rgba(0,0,0,0.4)"
              : "0 4px 24px rgba(0,0,0,0.08)",
            maxWidth: 240,
            pointerEvents: "none",
          }}
        >
          <div
            style={{
              fontWeight: 600,
              fontSize: 13,
              color: isDark ? "#f1f5f9" : "#0f172a",
              marginBottom: 2,
            }}
          >
            {hoveredInfo.node.name}
          </div>
          {hoveredInfo.node.metadata?.company && (
            <div
              style={{
                fontSize: 11,
                color: isDark ? "#94a3b8" : "#64748b",
                marginBottom: 6,
              }}
            >
              {hoveredInfo.node.metadata.title
                ? `${hoveredInfo.node.metadata.title} at `
                : ""}
              {hoveredInfo.node.metadata.company}
            </div>
          )}
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              gap: 3,
              maxHeight: 120,
              overflow: "hidden",
            }}
          >
            {hoveredInfo.relationships.slice(0, 8).map((rel, i) => (
              <div
                key={i}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 5,
                  fontSize: 11,
                }}
              >
                <div
                  style={{
                    width: 6,
                    height: 6,
                    borderRadius: "50%",
                    background: getRelationshipColor(rel.type, theme as ThemeMode),
                    flexShrink: 0,
                  }}
                />
                <span style={{ color: isDark ? "#94a3b8" : "#64748b" }}>
                  {formatTooltipRelationship(
                    hoveredInfo.node.type,
                    rel.type,
                    rel.neighborName,
                    rel.neighborType,
                    isDark
                  )}
                </span>
              </div>
            ))}
            {hoveredInfo.relationships.length > 8 && (
              <div
                style={{
                  fontSize: 10,
                  color: isDark ? "#64748b" : "#94a3b8",
                  paddingLeft: 11,
                }}
              >
                +{hoveredInfo.relationships.length - 8} more
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
