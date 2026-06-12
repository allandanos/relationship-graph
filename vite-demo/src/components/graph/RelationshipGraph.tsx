
import { useState, useCallback, useMemo, useRef, useEffect, lazy, Suspense } from "react";

import type {
  ViewMode,
  CustomerNode,
  CustomerType,
  RelationshipType,
  ThemeMode,
} from "@/types/graph";
import { useGraphData } from "@/hooks/useGraphData";
import { useGraphSearch } from "@/hooks/useGraphSearch";
import { useNodeSelection } from "@/hooks/useNodeSelection";
import { useTheme } from "@/hooks/useTheme";
import { useRelationshipConfig } from "@/hooks/useRelationshipConfig";
import { useIsTouchDevice } from "@/hooks/useIsTouchDevice";
import {
  getNeighbors,
  shortestPathEdgeKeys,
  getNeighborEdgeKeys,
  computeAllPaths,
} from "@/lib/degree-traversal";
import GraphControls from "./GraphControls";
import NodeDetail from "./NodeDetail";
import GraphNav from "./GraphNav";

const Graph2D = lazy(() => import("./Graph2D"));
const Graph3D = lazy(() => import("./Graph3D"));

interface RelationshipGraphProps {
  rootCustomer?: string;
}

interface HoveredInfo {
  node: CustomerNode;
  relationships: Array<{
    type: RelationshipType;
    neighborName: string;
    neighborType: CustomerType;
    isHoveredSource: boolean;
  }>;
}

export default function RelationshipGraph({
  rootCustomer = "cust_001",
}: RelationshipGraphProps) {
  const { theme, toggleTheme } = useTheme();
  const [viewMode, setViewMode] = useState<ViewMode>("2d");
  const [showLabels, setShowLabels] = useState(false);
  // Default to CPT_PERSREL only — most common type, works for all root customers
  const [activeTypes, setActiveTypes] = useState<Set<string> | null>(
    () => new Set(["CPT_PERSREL"])
  );
  const [expandedNodeIds, setExpandedNodeIds] = useState<Set<string>>(
    () => new Set()
  );
  // Snapshot of types for initial SSE fetch — only updates on root change
  const [loadTypes, setLoadTypes] = useState<Set<string>>(
    () => new Set(["CPT_PERSREL"])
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

  const config = useRelationshipConfig();
  const isTouch = useIsTouchDevice();
  const allTypes = config.allTypes;

  // Initialize: null → all types; explicit empty Set stays empty (user cleared)
  const initialized = useMemo(() => {
    if (activeTypes !== null) return activeTypes;
    if (allTypes.length > 0) return new Set(allTypes);
    return new Set<string>();
  }, [activeTypes, allTypes]);

  const apiParams = useMemo(
    () => ({ rootCustomer, linkTypes: loadTypes }),
    [rootCustomer, loadTypes]
  );

  const { payload, graph, graphEpoch, degrees, getNodeDegree, expandNode, loading, streaming, streamStats, error } =
    useGraphData(apiParams);

  // Track previous initialized to detect newly added types
  const prevInitializedRef = useRef<Set<string>>(initialized);
  // Read current expanded nodes without triggering effects
  const expandedNodeIdsRef = useRef<Set<string>>(expandedNodeIds);
  expandedNodeIdsRef.current = expandedNodeIds;
  // Track which nodes have been explicitly fetched via expand (not just discovered via BFS)
  const fetchedNodeIdsRef = useRef<Set<string>>(new Set());

  // Reset expand state + snapshot types on root change only
  useEffect(() => {
    setExpandedNodeIds(new Set());
    setLoadTypes(new Set(initialized));
    prevInitializedRef.current = new Set(initialized);
    fetchedNodeIdsRef.current = new Set();
  }, [rootCustomer]);

  // Incremental type merge: when a new type is checked, fetch only that type
  // for root + all expanded nodes and merge into existing graph
  useEffect(() => {
    const prev = prevInitializedRef.current;

    const addedTypes = new Set<string>();
    for (const t of initialized) {
      if (!prev.has(t)) addedTypes.add(t);
    }

    if (loading) return;
    prevInitializedRef.current = new Set(initialized);

    if (addedTypes.size === 0) return;

    expandNode(rootCustomer, addedTypes);
    for (const nodeId of expandedNodeIdsRef.current) {
      expandNode(nodeId, addedTypes);
    }
  }, [initialized, rootCustomer, expandNode, loading]);

  // BFS tree from root — unlimited depth to discover all merged nodes
  // graphEpoch forces recomputation when graph is mutated in-place during streaming
  const bfsTree = useMemo(() => {
    if (!graph || !graph.hasNode(rootCustomer)) return null;
    return computeAllPaths(graph, rootCustomer, Infinity);
  }, [graph, graphEpoch, rootCustomer]);

  // Children map derived from BFS parent map
  const childrenOf = useMemo(() => {
    if (!bfsTree) return new Map<string, string[]>();
    const children = new Map<string, string[]>();
    for (const [child, parent] of bfsTree.parent) {
      if (!children.has(parent)) children.set(parent, []);
      children.get(parent)!.push(child);
    }
    return children;
  }, [bfsTree]);

  // Visible nodes: root + root's children (degree 1) always shown,
  // plus children of each expanded node
  const visibleNodeIds = useMemo(() => {
    const visible = new Set<string>();
    visible.add(rootCustomer);
    for (const child of childrenOf.get(rootCustomer) ?? []) {
      visible.add(child);
    }
    for (const expandedId of expandedNodeIds) {
      for (const child of childrenOf.get(expandedId) ?? []) {
        visible.add(child);
      }
    }
    return visible;
  }, [rootCustomer, childrenOf, expandedNodeIds]);

  // Visible non-root nodes that have hidden children (show "+" indicator)
  const expandableNodeIds = useMemo(() => {
    const expandable = new Set<string>();
    for (const [parentId, children] of childrenOf) {
      if (parentId === rootCustomer) continue;
      if (visibleNodeIds.has(parentId)) {
        if (children.some((c) => !visibleNodeIds.has(c))) {
          expandable.add(parentId);
        }
      }
    }
    return expandable;
  }, [childrenOf, visibleNodeIds, rootCustomer]);

  const allNodes = payload?.nodes ?? [];
  const allLinks = payload?.links ?? [];

  // Filter nodes/links by expand/collapse visibility
  const visibleNodes = useMemo(
    () => allNodes.filter((n) => visibleNodeIds.has(n.id)),
    [allNodes, visibleNodeIds]
  );
  const visibleLinks = useMemo(
    () =>
      allLinks.filter((l) => {
        const src = typeof l.source === "string" ? l.source : l.source;
        const tgt = typeof l.target === "string" ? l.target : l.target;
        return visibleNodeIds.has(src) && visibleNodeIds.has(tgt);
      }),
    [allLinks, visibleNodeIds]
  );

  // Relationship type filter — visual hiding via filteredLinkPairs
  const filteredLinkPairs = useMemo(() => {
    if (initialized.size === allTypes.length) return null;
    const linkPairs = new Set<string>();
    const nodeIds = new Set<string>([rootCustomer]);
    for (const link of visibleLinks) {
      const src = typeof link.source === "string" ? link.source : link.source;
      const tgt = typeof link.target === "string" ? link.target : link.target;
      const filterType = config.resolveFilterType(link.type);
      if (initialized.has(filterType)) {
        const pair = src < tgt ? `${src}::${tgt}` : `${tgt}::${src}`;
        linkPairs.add(pair);
        nodeIds.add(src);
        nodeIds.add(tgt);
      }
    }
    return { linkPairs, nodeIds };
  }, [initialized, allTypes.length, visibleLinks, rootCustomer, config]);

  const { query, results, search, clear } = useGraphSearch(graph);
  const [hoveredInfo, setHoveredInfo] = useState<HoveredInfo | null>(null);
  const [tooltipPos, setTooltipPos] = useState({ x: 0, y: 0 });
  const tooltipRef = useRef<HTMLDivElement>(null);

  // Click node body = select only (show details)
  const handleNodeClick = useCallback(
    (node: CustomerNode) => {
      selectNode(node);
      if (graph) {
        const neighbors = getNeighbors(graph, node.id);
        setNeighbors(neighbors);
        const pathKeys = shortestPathEdgeKeys(graph, rootCustomer, node.id);
        const neighborKeys = getNeighborEdgeKeys(graph, node.id);
        setEdges(pathKeys, neighborKeys);
      }
    },
    [graph, rootCustomer, selectNode, setNeighbors, setEdges]
  );

  // Click +/- badge = toggle expand + select node + center canvas
  const handleBadgeClick = useCallback(
    (node: CustomerNode) => {
      if (node.id === rootCustomer) return;
      const isExpanding = !expandedNodeIds.has(node.id);

      // Pure state update — no side effects inside updater
      setExpandedNodeIds((prev) => {
        const next = new Set(prev);
        if (next.has(node.id)) {
          next.delete(node.id);
          const stack = [...(childrenOf.get(node.id) ?? [])];
          while (stack.length > 0) {
            const child = stack.pop()!;
            next.delete(child);
            stack.push(...(childrenOf.get(child) ?? []));
          }
        } else {
          next.add(node.id);
        }
        return next;
      });

      // Fetch only when expanding AND node wasn't previously fetched
      if (isExpanding) {
        if (!fetchedNodeIdsRef.current.has(node.id)) {
          fetchedNodeIdsRef.current.add(node.id);
          expandNode(node.id, initialized);
        }
      }

      // Select node (show details panel)
      selectNode(node);
      if (graph) {
        const neighbors = getNeighbors(graph, node.id);
        setNeighbors(neighbors);
        const pathKeys = shortestPathEdgeKeys(graph, rootCustomer, node.id);
        const neighborKeys = getNeighborEdgeKeys(graph, node.id);
        setEdges(pathKeys, neighborKeys);
      }
    },
    [rootCustomer, expandedNodeIds, graph, selectNode, setNeighbors, setEdges, expandNode, initialized]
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
      const pathKeys = shortestPathEdgeKeys(graph, rootCustomer, nodeId);
      const neighborKeys = getNeighborEdgeKeys(graph, nodeId);
      setEdges(pathKeys, neighborKeys);
      clear();
    },
    [graph, rootCustomer, selectNode, setNeighbors, setEdges, clear]
  );

  const handleNodeHover = useCallback(
    (node: CustomerNode | null, x: number, y: number) => {
      if (!node || !graph) {
        setHoveredInfo(null);
        return;
      }

      const currentVisibleIds = visibleNodeIds;
      const relationships: Array<{
        type: string;
        neighborName: string;
        neighborType: CustomerType;
        isHoveredSource: boolean;
      }> = [];
      graph.forEachEdge(node.id, (_edge, attrs, source, target) => {
        const neighborId = source === node.id ? target : source;
        if (!currentVisibleIds.has(neighborId)) return;

        const neighborAttrs = graph.getNodeAttributes(neighborId);
        // Determine direction: original source is stored in edge attrs
        const edgeSource = attrs.source as string | undefined;
        const isHoveredSource = edgeSource != null ? node.id === edgeSource : true;

        relationships.push({
          type: (attrs.type as string) ?? "",
          neighborName: neighborAttrs.name ?? neighborId,
          neighborType: (neighborAttrs.type as CustomerType) ?? "retail",
          isHoveredSource,
        });
      });

      setHoveredInfo({ node, relationships });
      setTooltipPos({ x, y });
    },
    [graph, visibleNodeIds]
  );

  const isDark = theme === "dark";

  if (loading && !graph) {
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

      <Suspense fallback={null}>
        {viewMode === "2d" ? (
          <Graph2D
            nodes={visibleNodes}
            links={visibleLinks}
            rootId={rootCustomer}
            focalId={rootCustomer}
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
            onNodeDoubleClick={undefined}
            onNodeHover={handleNodeHover}
            onBackgroundClick={handleBackgroundClick}
            getColor={config.getColor}
            expandedNodeIds={expandedNodeIds}
            expandableNodeIds={expandableNodeIds}
            onBadgeClick={handleBadgeClick}
          />
        ) : (
          <Graph3D
            nodes={visibleNodes}
            links={visibleLinks}
            rootId={rootCustomer}
            focalId={rootCustomer}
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
            onNodeDoubleClick={undefined}
            onNodeHover={handleNodeHover}
            onBackgroundClick={handleBackgroundClick}
            getColor={config.getColor}
            expandedNodeIds={expandedNodeIds}
            expandableNodeIds={expandableNodeIds}
            onBadgeClick={handleBadgeClick}
          />
        )}
      </Suspense>

      <GraphControls
        viewMode={viewMode}
        onViewModeChange={setViewMode}
        theme={theme}
        onThemeToggle={toggleTheme}
        showLabels={showLabels}
        onShowLabelsChange={setShowLabels}
        activeTypes={initialized}
        onActiveTypesChange={setActiveTypes}
        totalNodes={payload?.meta?.totalNodes ?? 0}
        visibleNodes={visibleNodes.length}
        visibleLinks={visibleLinks.length}
        searchQuery={query}
        searchResults={results}
        onSearch={search}
        onSearchClear={clear}
        onSearchResultClick={handleSearchResultClick}
        config={config}
      />

      <NodeDetail
        node={selectedNode}
        neighborCount={highlightedNeighbors.size}
        degree={selectedNode ? (bfsTree?.degrees.get(selectedNode.id) ?? getNodeDegree(selectedNode.id)) : 0}
        theme={theme}
        onClose={clearSelection}
      />

      {hoveredInfo && !isTouch && (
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
                    background: config.getColor(rel.type, theme as ThemeMode),
                    flexShrink: 0,
                  }}
                />
                <span style={{ color: isDark ? "#94a3b8" : "#64748b" }}>
                  {config.formatTooltip(
                    rel.type,
                    hoveredInfo.node.type,
                    rel.neighborName,
                    rel.neighborType,
                    hoveredInfo.node.name,
                    isDark,
                    rel.isHoveredSource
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

      {streaming && streamStats && (
        <div
          style={{
            position: "absolute",
            bottom: 16,
            left: "50%",
            transform: "translateX(-50%)",
            padding: "8px 18px",
            borderRadius: 10,
            background: isDark ? "rgba(15,23,42,0.92)" : "rgba(255,255,255,0.92)",
            border: `1px solid ${isDark ? "rgba(148,163,184,0.2)" : "rgba(0,0,0,0.1)"}`,
            backdropFilter: "blur(12px)",
            fontSize: 11,
            color: isDark ? "#94a3b8" : "#64748b",
            fontFamily: "Inter, system-ui, sans-serif",
            display: "flex",
            alignItems: "center",
            gap: 12,
            zIndex: 10,
          }}
        >
          <div
            style={{
              width: 10,
              height: 10,
              border: `2px solid ${isDark ? "#334155" : "#e2e8f0"}`,
              borderTopColor: isDark ? "#60a5fa" : "#3b82f6",
              borderRadius: "50%",
              animation: "spin 0.8s linear infinite",
              flexShrink: 0,
            }}
          />
          <span>
            Streaming degree {streamStats.currentDegree}/{streamStats.maxDepth}
          </span>
          <span style={{ opacity: 0.5 }}>|</span>
          <span>
            {streamStats.receivedNodes}/{streamStats.totalNodes} nodes
          </span>
          <span style={{ opacity: 0.5 }}>|</span>
          <span>
            {streamStats.receivedLinks}/{streamStats.totalLinks} links
          </span>
        </div>
      )}
    </div>
  );
}
