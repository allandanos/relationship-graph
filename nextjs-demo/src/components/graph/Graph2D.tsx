"use client";

import { useCallback, useMemo, useRef, useEffect } from "react";
import ForceGraph2D, { type ForceGraphMethods } from "react-force-graph-2d";
import type { CustomerNode, ThemeMode } from "@/types/graph";
import {
  getNodeColor,
  getNodeSize,
  getLinkWidth,
  getBackgroundColor,
} from "@/lib/graph-styles";

let lastMouseX = 0;
let lastMouseY = 0;
if (typeof window !== "undefined") {
  window.addEventListener("mousemove", (e) => {
    lastMouseX = e.clientX;
    lastMouseY = e.clientY;
  });
}

interface Graph2DProps {
  nodes: CustomerNode[];
  links: Array<{
    source: string;
    target: string;
    type: string;
    strength: number;
  }>;
  rootId: string;
  focalId: string;
  degrees: Map<string, number> | null;
  theme: ThemeMode;
  showLabels: boolean;
  selectedNodeId: string | null;
  highlightedNeighbors: Set<string>;
  pathEdgeKeys: Set<string>;
  neighborEdgeKeys: Set<string>;
  filteredLinkPairs: { linkPairs: Set<string>; nodeIds: Set<string> } | null;
  searchResults: Array<{ id: string }>;
  onNodeClick: (node: CustomerNode) => void;
  onNodeDoubleClick?: (node: CustomerNode) => void;
  onNodeHover: (node: CustomerNode | null, x: number, y: number) => void;
  onBackgroundClick: () => void;
  getColor: (typeId: string, theme: ThemeMode) => string;
  expandedNodeIds?: Set<string>;
  overflowCounts?: Map<string, number>;
  onBadgeClick?: (node: CustomerNode) => void;
}

interface NodeObject {
  id: string;
  x?: number;
  y?: number;
  avatar?: string;
  [key: string]: unknown;
}

interface LinkObject {
  source: NodeObject;
  target: NodeObject;
  [key: string]: unknown;
}

export default function Graph2D({
  nodes,
  links,
  rootId,
  focalId,
  degrees,
  theme,
  showLabels,
  selectedNodeId,
  highlightedNeighbors,
  pathEdgeKeys,
  neighborEdgeKeys,
  filteredLinkPairs,
  searchResults,
  onNodeClick,
  onNodeDoubleClick,
  onNodeHover,
  onBackgroundClick,
  getColor,
  expandedNodeIds,
  overflowCounts,
  onBadgeClick,
}: Graph2DProps) {
  const avatarCache = useRef<Map<string, HTMLImageElement>>(new Map());
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const graphRef = useRef<any>(null);
  const lastClickTimeRef = useRef(0);
  const lastClickNodeRef = useRef<string | null>(null);
  const hasZoomedRef = useRef(false);
  const positionsRef = useRef<Map<string, { x: number; y: number }>>(new Map());
  const centerTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    hasZoomedRef.current = false;
    if (centerTimeoutRef.current) clearTimeout(centerTimeoutRef.current);
  }, [rootId]);

  useEffect(() => {
    const fg = graphRef.current;
    if (fg && !hasZoomedRef.current && nodes.length > 0) {
      hasZoomedRef.current = true;
      fg.zoom(3, 500);
    }
  }, [nodes]);

  const pathEdgePairs = useMemo(() => pathEdgeKeys, [pathEdgeKeys]);
  const neighborEdgePairs = useMemo(() => neighborEdgeKeys, [neighborEdgeKeys]);

  function edgePair(a: string, b: string): string {
    return a < b ? `${a}::${b}` : `${b}::${a}`;
  }

  // Pre-compute connection counts (O(E) instead of O(N*E))
  const connectionCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const l of links) {
      const src = typeof l.source === "string" ? l.source : String(l.source);
      const tgt = typeof l.target === "string" ? l.target : String(l.target);
      counts.set(src, (counts.get(src) ?? 0) + 1);
      counts.set(tgt, (counts.get(tgt) ?? 0) + 1);
    }
    return counts;
  }, [links]);

  const graphData = useMemo(() => {
    const livePositions = positionsRef.current;

    // Build neighbor lookup for positioning new nodes near their parent
    const neighborOf = new Map<string, string[]>();
    for (const l of links) {
      const src = typeof l.source === "string" ? l.source : String(l.source);
      const tgt = typeof l.target === "string" ? l.target : String(l.target);
      neighborOf.set(src, [...(neighborOf.get(src) ?? []), tgt]);
      neighborOf.set(tgt, [...(neighborOf.get(tgt) ?? []), src]);
    }

    return {
      nodes: nodes.map((n) => {
        const base = {
          id: n.id,
          name: n.name,
          email: n.email,
          avatar: n.avatar,
          type: n.type,
          tags: n.tags,
          metadata: n.metadata,
          __degree: degrees?.get(n.id) ?? -1,
          __isRoot: n.id === rootId,
          __isFocal: n.id === focalId,
          __connectionCount: connectionCounts.get(n.id) ?? 0,
        };
        const pos = livePositions.get(n.id);
        if (pos) return { ...base, x: pos.x, y: pos.y };
        const neighbors = neighborOf.get(n.id) ?? [];
        for (const nid of neighbors) {
          const npos = livePositions.get(nid);
          if (npos) {
            return {
              ...base,
              x: npos.x + (Math.random() - 0.5) * 30,
              y: npos.y + (Math.random() - 0.5) * 30,
            };
          }
        }
        return base;
      }),
      links: links.map((l) => ({
        source: l.source,
        target: l.target,
        type: l.type,
        strength: l.strength,
      })),
    };
  }, [nodes, links, degrees, rootId, focalId, connectionCounts]);

  const searchIds = new Set(searchResults.map((r) => r.id));

  const getAvatar = useCallback((url: string): HTMLImageElement | null => {
    if (avatarCache.current.has(url)) {
      return avatarCache.current.get(url)!;
    }
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.src = url;
    avatarCache.current.set(url, img);
    return img;
  }, []);

  const drawInitials = useCallback(
    (ctx: CanvasRenderingContext2D, cx: number, cy: number, nodeSize: number, name: string) => {
      const parts = name.trim().split(/\s+/);
      let initials: string;
      if (parts.length >= 2) {
        initials = (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
      } else {
        initials = name.slice(0, 2).toUpperCase();
      }
      const fontSize = Math.max(4, nodeSize * 0.75);
      ctx.font = `600 ${fontSize}px Inter, system-ui, sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = theme === "dark" ? "rgba(241,245,249,0.9)" : "rgba(255,255,255,0.9)";
      ctx.fillText(initials, cx, cy);
    },
    [theme]
  );

  const paintNode = useCallback(
    (node: NodeObject, ctx: CanvasRenderingContext2D, globalScale: number) => {
      // Snapshot positions for graphData memo (preserves settled coordinates on expand)
      if (node.x != null && node.y != null) {
        positionsRef.current.set(node.id, { x: node.x, y: node.y });
      }

      const degree = (node.__degree as number) ?? -1;
      const isRoot = node.__isRoot as boolean;
      const isFocal = node.__isFocal as boolean;
      const connectionCount = (node.__connectionCount as number) ?? 0;
      const nodeId = node.id;
      const avatarUrl = node.avatar as string | undefined;

      const isFilteredOut = filteredLinkPairs
        ? !filteredLinkPairs.nodeIds.has(nodeId) && !isRoot
        : false;

      if (isFilteredOut) {
        ctx.beginPath();
        ctx.arc(node.x ?? 0, node.y ?? 0, 2, 0, 2 * Math.PI);
        ctx.fillStyle = theme === "dark"
          ? "rgba(148,163,184,0.08)"
          : "rgba(100,116,139,0.06)";
        ctx.fill();
        return;
      }

      const isSelected = nodeId === selectedNodeId;
      const isNeighbor = highlightedNeighbors.has(nodeId);
      const isSearchMatch = searchIds.has(nodeId);

      const size = getNodeSize(connectionCount, isRoot);
      const color = getNodeColor(degree, isRoot, theme);
      const x = node.x ?? 0;
      const y = node.y ?? 0;

      if (avatarUrl) {
        const img = getAvatar(avatarUrl);
        if (img?.complete && img.naturalWidth > 0) {
          ctx.save();
          ctx.beginPath();
          ctx.arc(x, y, size, 0, 2 * Math.PI);
          ctx.clip();
          ctx.drawImage(img, x - size, y - size, size * 2, size * 2);
          ctx.restore();
        } else {
          ctx.beginPath();
          ctx.arc(x, y, size, 0, 2 * Math.PI);
          ctx.fillStyle = color;
          ctx.fill();
          drawInitials(ctx, x, y, size, (node.name as string) ?? node.id);
        }
      } else {
        ctx.beginPath();
        ctx.arc(x, y, size, 0, 2 * Math.PI);
        ctx.fillStyle = color;
        ctx.fill();
        drawInitials(ctx, x, y, size, (node.name as string) ?? node.id);
      }

      ctx.beginPath();
      ctx.arc(x, y, size, 0, 2 * Math.PI);

      if (isRoot) {
        ctx.strokeStyle = "#019ED8";
        ctx.lineWidth = 2.5;
        ctx.stroke();
      }

      if (isFocal && !isRoot) {
        ctx.strokeStyle = theme === "dark" ? "#34d399" : "#059669";
        ctx.lineWidth = 2.5;
        ctx.stroke();
      }

      if (isSelected) {
        ctx.strokeStyle = theme === "dark" ? "#f8fafc" : "#1e293b";
        ctx.lineWidth = 2.5;
        ctx.stroke();
      }

      if (isSearchMatch) {
        ctx.beginPath();
        ctx.arc(x, y, size + 4, 0, 2 * Math.PI);
        ctx.strokeStyle = theme === "dark" ? "#fbbf24" : "#f59e0b";
        ctx.lineWidth = 2;
        ctx.setLineDash([3, 3]);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      if (showLabels) {
        const label = (node.name as string) ?? node.id;
        const fontSize = Math.max(6, 8 / globalScale);
        ctx.font = `${fontSize}px Inter, system-ui, sans-serif`;
        ctx.textAlign = "center";
        ctx.textBaseline = "top";
        ctx.fillStyle = theme === "dark" ? "#cbd5e1" : "#334155";
        ctx.fillText(label, x, y + size + 2);
      }

      // Expand/collapse/overflow indicator badge
      const isExpanded = expandedNodeIds?.has(nodeId) ?? false;
      const overflow = overflowCounts?.get(nodeId);
      const hasOverflow = overflow != null && overflow > 0;

      if (isExpanded || hasOverflow) {
        const badgeR = Math.max(3, size * 0.28);
        const bx = x + size * 0.7;
        const by = y + size * 0.7;

        if (hasOverflow) {
          // Green badge with "+N" text (expand or show more)
          ctx.beginPath();
          ctx.arc(bx, by, badgeR, 0, 2 * Math.PI);
          ctx.fillStyle = theme === "dark" ? "rgba(52,211,153,0.9)" : "rgba(5,150,105,0.85)";
          ctx.fill();

          const text = overflow >= 20 ? `+${overflow}` : "+";
          const fontSize = Math.max(5, badgeR * 1.1);
          ctx.font = `700 ${fontSize}px Inter, system-ui, sans-serif`;
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillStyle = "#ffffff";
          ctx.fillText(text, bx, by + 0.5);
        } else if (isExpanded) {
          // Blue badge with "−" (collapse)
          ctx.beginPath();
          ctx.arc(bx, by, badgeR, 0, 2 * Math.PI);
          ctx.fillStyle = theme === "dark" ? "rgba(96,165,250,0.9)" : "rgba(59,130,246,0.85)";
          ctx.fill();

          ctx.strokeStyle = "#ffffff";
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.moveTo(bx - badgeR * 0.45, by);
          ctx.lineTo(bx + badgeR * 0.45, by);
          ctx.stroke();
        }
      }
    },
    [theme, showLabels, selectedNodeId, highlightedNeighbors, searchIds, getAvatar, filteredLinkPairs, expandedNodeIds, overflowCounts]
  );

  const paintLink = useCallback(
    (link: LinkObject, ctx: CanvasRenderingContext2D) => {
      const srcObj = link.source as NodeObject;
      const tgtObj = link.target as NodeObject;
      const srcId = srcObj.id;
      const tgtId = tgtObj.id;
      const pairKey = edgePair(srcId, tgtId);

      if (filteredLinkPairs && !filteredLinkPairs.linkPairs.has(pairKey)) {
        return;
      }

      const isPath = pathEdgePairs.has(pairKey);
      const isNeighborEdge = neighborEdgePairs.has(pairKey);

      const sx = (link.source as NodeObject).x ?? 0;
      const sy = (link.source as NodeObject).y ?? 0;
      const tx = (link.target as NodeObject).x ?? 0;
      const ty = (link.target as NodeObject).y ?? 0;

      const linkType = (link.type as string) ?? "";
      const typeColor = getColor(linkType, theme);

      if (isPath) {
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(tx, ty);
        ctx.strokeStyle = typeColor;
        ctx.lineWidth = 2.5;
        ctx.globalAlpha = 0.9;
        ctx.stroke();
        ctx.globalAlpha = 1;
      } else if (isNeighborEdge) {
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(tx, ty);
        ctx.strokeStyle = typeColor;
        ctx.lineWidth = 1.8;
        ctx.globalAlpha = 0.7;
        ctx.stroke();
        ctx.globalAlpha = 1;
      } else {
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(tx, ty);
        ctx.strokeStyle = theme === "dark"
          ? "rgba(148, 163, 184, 0.15)"
          : "rgba(100, 116, 139, 0.12)";
        ctx.lineWidth = getLinkWidth((link.strength as number) ?? 0.5);
        ctx.stroke();
      }
    },
    [theme, pathEdgePairs, neighborEdgePairs, filteredLinkPairs, getColor]
  );

  const buildCustomerNode = (node: NodeObject): CustomerNode => ({
    id: node.id,
    name: (node.name as string) ?? node.id,
    email: node.email as string | undefined,
    avatar: node.avatar as string | undefined,
    type: (node.type as "retail" | "commercial") ?? "retail",
    tags: node.tags as string[] | undefined,
    metadata: node.metadata as Record<string, string> | undefined,
  });

  const handleNodeClick = useCallback(
    (node: NodeObject) => {
      const customerNode = buildCustomerNode(node);

      // Detect click on expand/collapse/overflow badge
      const isExpanded = expandedNodeIds?.has(node.id) ?? false;
      const overflow = overflowCounts?.get(node.id);
      const hasOverflow = overflow != null && overflow > 0;
      if ((isExpanded || hasOverflow) && onBadgeClick) {
        const fg = graphRef.current as ForceGraphMethods | null;
        if (fg) {
          const graphCoords = fg.screen2GraphCoords(lastMouseX, lastMouseY);
          const size = getNodeSize(
            (node.__connectionCount as number) ?? 0,
            node.__isRoot as boolean
          );
          const bx = (node.x ?? 0) + size * 0.7;
          const by = (node.y ?? 0) + size * 0.7;
          const badgeR = Math.max(2.5, size * 0.22) + 3;
          const dx = graphCoords.x - bx;
          const dy = graphCoords.y - by;
          if (dx * dx + dy * dy <= badgeR * badgeR) {
            const centerId = node.id;
            if (centerTimeoutRef.current) clearTimeout(centerTimeoutRef.current);
            centerTimeoutRef.current = setTimeout(() => {
              const fgNow = graphRef.current;
              if (fgNow) {
                const p = positionsRef.current.get(centerId);
                if (p) fgNow.centerAt(p.x, p.y, 400);
              }
            }, 300);
            onBadgeClick(customerNode);
            return;
          }
        }
      }

      onNodeClick(customerNode);
    },
    [onNodeClick, onBadgeClick, expandedNodeIds, overflowCounts]
  );

  return (
    <ForceGraph2D
      graphData={graphData as never}
      nodeLabel=""
      backgroundColor={getBackgroundColor(theme)}
      nodeCanvasObject={paintNode}
      nodePointerAreaPaint={(node: NodeObject, color: string, ctx: CanvasRenderingContext2D) => {
        const size = getNodeSize(
          (node.__connectionCount as number) ?? 0,
          node.__isRoot as boolean
        );
        ctx.beginPath();
        ctx.arc(node.x ?? 0, node.y ?? 0, size + 2, 0, 2 * Math.PI);
        ctx.fillStyle = color;
        ctx.fill();
      }}
      linkCanvasObject={paintLink}
      linkWidth={getLinkWidth(0.5)}
      linkColor={() => "transparent"}
      linkDirectionalParticles={0}
      onNodeClick={handleNodeClick}
      onNodeHover={(node) => {
        if (!node) {
          onNodeHover(null, 0, 0);
          return;
        }
        const n = node as unknown as CustomerNode & { id: string };
        onNodeHover(
          {
            id: n.id,
            name: (n.name as string) ?? n.id,
            email: n.email,
            avatar: n.avatar,
            type: n.type ?? "retail",
            tags: n.tags,
            metadata: n.metadata,
          },
          lastMouseX,
          lastMouseY
        );
      }}
      onBackgroundClick={onBackgroundClick}
      cooldownTicks={100}
      d3AlphaDecay={0.06}
      d3VelocityDecay={0.5}
      enableNodeDrag={true}
      enableZoomInteraction={true}
      enablePanInteraction={true}
      minZoom={0.3}
      maxZoom={8}
      ref={graphRef}
    />
  );
}
