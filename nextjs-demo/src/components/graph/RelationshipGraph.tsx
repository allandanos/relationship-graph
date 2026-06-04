"use client";

import { useState, useCallback, useMemo, useRef, useEffect, lazy, Suspense } from "react";

import type {
  ViewMode,
  CustomerNode,
  CustomerType,
  RelationshipType,
  ThemeMode,
} from "@/types/graph";
import { useGraphData } from "@/hooks/useGraphData";
import { useFocusNavigation } from "@/hooks/useFocusNavigation";
import { useGraphSearch } from "@/hooks/useGraphSearch";
import { useNodeSelection } from "@/hooks/useNodeSelection";
import { useTheme } from "@/hooks/useTheme";
import { useRelationshipConfig } from "@/hooks/useRelationshipConfig";
import { useIsTouchDevice } from "@/hooks/useIsTouchDevice";
import {
  getNeighbors,
  shortestPathEdgeKeys,
  getNeighborEdgeKeys,
  filterPaginated,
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
  }>;
}

export default function RelationshipGraph({
  rootCustomer = "cust_001",
}: RelationshipGraphProps) {
  const { theme, toggleTheme } = useTheme();
  const [viewMode, setViewMode] = useState<ViewMode>("2d");
  const [maxDegree, setMaxDegree] = useState(2);
  const [showLabels, setShowLabels] = useState(false);
  const [activeTypes, setActiveTypes] = useState<Set<string>>(() => new Set());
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

  const initialized = useMemo(() => {
    if (allTypes.length > 0 && activeTypes.size === 0) {
      return new Set(allTypes);
    }
    return activeTypes;
  }, [allTypes, activeTypes]);

  // Focus navigation state (pure state, no BFS)
  const {
    focalId,
    isFocusedOnRoot,
    breadcrumb,
    degree1Page,
    degree1PageSize,
    degree2PageSize,
    pinnedNodeIds,
    navigateTo,
    navigateBack,
    resetFocus,
    nextPage,
    prevPage,
    setDegree1PageSize,
    setDegree2PageSize,
    syncBreadcrumbFromServer,
  } = useFocusNavigation(rootCustomer);

  // Build API params from navigation state
  const apiParams = useMemo(
    () => ({
      rootCustomer,
      maxDegree,
      focalCustomer: isFocusedOnRoot ? rootCustomer : focalId,
      degree1Page,
      degree1PageSize,
      degree2PageSize,
      relationshipTypes:
        initialized.size < allTypes.length ? Array.from(initialized) : undefined,
      pinnedNodes: pinnedNodeIds.length > 0 ? pinnedNodeIds : undefined,
    }),
    [
      rootCustomer,
      maxDegree,
      focalId,
      isFocusedOnRoot,
      degree1Page,
      degree1PageSize,
      degree2PageSize,
      initialized,
      allTypes.length,
      pinnedNodeIds,
    ]
  );

  // Fetch paginated graph data from backend
  const { payload, graph, degrees, getNodeDegree, loading, error } =
    useGraphData(apiParams);

  // Sync breadcrumb from server-provided focalPath
  useEffect(() => {
    if (!payload?.meta?.focalPath || isFocusedOnRoot) return;
    const nodeNames = new Map<string, string>();
    for (const n of payload.nodes) {
      nodeNames.set(n.id, n.name);
    }
    syncBreadcrumbFromServer(payload.meta.focalPath, nodeNames);
  }, [payload?.meta?.focalPath, isFocusedOnRoot, syncBreadcrumbFromServer]);

  const focalName = useMemo(() => {
    if (isFocusedOnRoot) return "";
    if (graph && focalId) {
      return graph.getNodeAttributes(focalId)?.name ?? focalId;
    }
    return "";
  }, [isFocusedOnRoot, graph, focalId]);

  const { query, results, search, clear } = useGraphSearch(graph);
  const [hoveredInfo, setHoveredInfo] = useState<HoveredInfo | null>(null);
  const [tooltipPos, setTooltipPos] = useState({ x: 0, y: 0 });
  const tooltipRef = useRef<HTMLDivElement>(null);

  // Apply client-side pagination so degree2PageSize is enforced even with sample data.
  // When the backend already paginated, this is a near-no-op on the smaller payload.
  const filtered = useMemo(() => {
    if (!graph) return { nodes: [] as CustomerNode[], links: [] as any[], degree1Total: 0, degree1TotalPages: 0, degree1Page: 0, totalReachable: 0 };
    const effectiveFocal = focalId ?? rootCustomer;
    return filterPaginated(
      graph,
      effectiveFocal,
      maxDegree,
      degree1Page,
      degree1PageSize,
      degree2PageSize,
      new Set(pinnedNodeIds)
    );
  }, [graph, focalId, rootCustomer, maxDegree, degree1Page, degree1PageSize, degree2PageSize, pinnedNodeIds]);

  // Extract pagination metadata: prefer server values, fall back to client-computed
  const degree1Total = payload?.meta?.degree1Total ?? filtered.degree1Total;
  const degree1TotalPages = payload?.meta?.degree1TotalPages ?? filtered.degree1TotalPages;
  const totalReachable =
    payload?.meta?.totalReachable ?? filtered.totalReachable ?? payload?.meta?.totalNodes ?? 0;
  const nodes = filtered.nodes;
  const links = filtered.links;

  const handleNodeClick = useCallback(
    (node: CustomerNode) => {
      selectNode(node);
      if (graph) {
        const neighbors = getNeighbors(graph, node.id);
        setNeighbors(neighbors);
        const effectiveFocal = focalId ?? rootCustomer;
        const pathKeys = shortestPathEdgeKeys(graph, effectiveFocal, node.id);
        const neighborKeys = getNeighborEdgeKeys(graph, node.id);
        setEdges(pathKeys, neighborKeys);
      }
    },
    [graph, focalId, rootCustomer, selectNode, setNeighbors, setEdges]
  );

  const handleNodeDoubleClick = useCallback(
    (node: CustomerNode) => {
      if (node.id === (focalId ?? rootCustomer)) return;
      // Get current focal name for breadcrumb
      const currentFocalName = (() => {
        if (isFocusedOnRoot || !graph || !focalId) return "";
        return graph.getNodeAttributes(focalId).name ?? focalId;
      })();
      navigateTo(node.id, node.name, currentFocalName);
      clearSelection();
    },
    [focalId, rootCustomer, isFocusedOnRoot, graph, navigateTo, clearSelection]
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
      const effectiveFocal = focalId ?? rootCustomer;
      const pathKeys = shortestPathEdgeKeys(graph, effectiveFocal, nodeId);
      const neighborKeys = getNeighborEdgeKeys(graph, nodeId);
      setEdges(pathKeys, neighborKeys);
      clear();
    },
    [graph, focalId, rootCustomer, selectNode, setNeighbors, setEdges, clear]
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
        type: string;
        neighborName: string;
        neighborType: CustomerType;
      }> = [];
      graph.forEachEdge(node.id, (_edge, attrs, source, target) => {
        const neighborId = source === node.id ? target : source;
        if (!visibleNodeIds.has(neighborId)) return;

        const neighborAttrs = graph.getNodeAttributes(neighborId);
        relationships.push({
          type: (attrs.type as string) ?? "",
          neighborName: neighborAttrs.name ?? neighborId,
          neighborType: (neighborAttrs.type as CustomerType) ?? "retail",
        });
      });

      setHoveredInfo({ node, relationships });
      setTooltipPos({ x, y });
    },
    [graph, nodes]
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

      <Suspense fallback={null}>
        {viewMode === "2d" ? (
          <Graph2D
            nodes={nodes}
            links={links}
            rootId={rootCustomer}
            focalId={focalId ?? rootCustomer}
            degrees={degrees}
            theme={theme}
            showLabels={showLabels}
            selectedNodeId={selectedNode?.id ?? null}
            highlightedNeighbors={highlightedNeighbors}
            pathEdgeKeys={pathEdgeKeys}
            neighborEdgeKeys={neighborEdgeKeys}
            filteredLinkPairs={null}
            searchResults={results}
            onNodeClick={handleNodeClick}
            onNodeDoubleClick={handleNodeDoubleClick}
            onNodeHover={handleNodeHover}
            onBackgroundClick={handleBackgroundClick}
            getColor={config.getColor}
          />
        ) : (
          <Graph3D
            nodes={nodes}
            links={links}
            rootId={rootCustomer}
            focalId={focalId ?? rootCustomer}
            degrees={degrees}
            theme={theme}
            showLabels={showLabels}
            selectedNodeId={selectedNode?.id ?? null}
            highlightedNeighbors={highlightedNeighbors}
            pathEdgeKeys={pathEdgeKeys}
            neighborEdgeKeys={neighborEdgeKeys}
            filteredLinkPairs={null}
            searchResults={results}
            onNodeClick={handleNodeClick}
            onNodeDoubleClick={handleNodeDoubleClick}
            onNodeHover={handleNodeHover}
            onBackgroundClick={handleBackgroundClick}
            getColor={config.getColor}
          />
        )}
      </Suspense>

      <GraphControls
        viewMode={viewMode}
        onViewModeChange={setViewMode}
        theme={theme}
        onThemeToggle={toggleTheme}
        maxDegree={maxDegree}
        onDegreeChange={setMaxDegree}
        showLabels={showLabels}
        onShowLabelsChange={setShowLabels}
        activeTypes={initialized}
        onActiveTypesChange={setActiveTypes}
        totalNodes={totalReachable}
        visibleNodes={nodes.length}
        visibleLinks={links.length}
        searchQuery={query}
        searchResults={results}
        onSearch={search}
        onSearchClear={clear}
        onSearchResultClick={handleSearchResultClick}
        config={config}
        focalId={focalId ?? rootCustomer}
        focalName={(() => {
          if (isFocusedOnRoot) return "";
          if (graph && focalId) {
            return graph.getNodeAttributes(focalId).name ?? focalId;
          }
          return focalId ?? "";
        })()}
        isFocusedOnRoot={isFocusedOnRoot}
        breadcrumb={breadcrumb}
        onNavigateBack={navigateBack}
        onResetFocus={resetFocus}
        degree1Page={degree1Page}
        degree1Total={degree1Total}
        degree1TotalPages={degree1TotalPages}
        degree1PageSize={degree1PageSize}
        degree2PageSize={degree2PageSize}
        nextPage={nextPage}
        prevPage={prevPage}
        setDegree1PageSize={setDegree1PageSize}
        setDegree2PageSize={setDegree2PageSize}
      />

      <NodeDetail
        node={selectedNode}
        neighborCount={highlightedNeighbors.size}
        degree={selectedNode ? getNodeDegree(selectedNode.id) : 0}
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
