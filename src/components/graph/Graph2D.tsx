"use client";

import { useCallback, useMemo } from "react";
import ForceGraph2D from "react-force-graph-2d";
import type { CustomerNode, ThemeMode, RelationshipType } from "@/types/graph";
import {
  getNodeColor,
  getNodeSize,
  getLinkWidth,
  getLinkOpacity,
  getBackgroundColor,
} from "@/lib/graph-styles";

interface Graph2DProps {
  nodes: CustomerNode[];
  links: Array<{
    source: string;
    target: string;
    type: RelationshipType;
    strength: number;
  }>;
  rootId: string;
  degrees: Map<string, number> | null;
  theme: ThemeMode;
  selectedNodeId: string | null;
  highlightedNeighbors: Set<string>;
  searchResults: Array<{ id: string }>;
  onNodeClick: (node: CustomerNode) => void;
  onBackgroundClick: () => void;
}

interface NodeObject {
  id: string;
  x?: number;
  y?: number;
  [key: string]: unknown;
}

export default function Graph2D({
  nodes,
  links,
  rootId,
  degrees,
  theme,
  selectedNodeId,
  highlightedNeighbors,
  searchResults,
  onNodeClick,
  onBackgroundClick,
}: Graph2DProps) {
  const graphData = useMemo(
    () => ({
      nodes: nodes.map((n) => ({
        ...n,
        __degree: degrees?.get(n.id) ?? -1,
        __isRoot: n.id === rootId,
        __connectionCount: links.filter(
          (l) =>
            (typeof l.source === "string" ? l.source : (l.source as NodeObject).id) === n.id ||
            (typeof l.target === "string" ? l.target : (l.target as NodeObject).id) === n.id
        ).length,
      })),
      links: links.map((l) => ({ ...l })),
    }),
    [nodes, links, degrees, rootId]
  );

  type LinkObject = { source: NodeObject; target: NodeObject; [key: string]: unknown };

  const searchIds = new Set(searchResults.map((r) => r.id));

  const paintNode = useCallback(
    (node: NodeObject, ctx: CanvasRenderingContext2D, globalScale: number) => {
      const degree = (node.__degree as number) ?? -1;
      const isRoot = node.__isRoot as boolean;
      const connectionCount = (node.__connectionCount as number) ?? 0;
      const nodeId = node.id;

      const isSelected = nodeId === selectedNodeId;
      const isNeighbor = highlightedNeighbors.has(nodeId);
      const isSearchMatch = searchIds.has(nodeId);

      const size = getNodeSize(connectionCount, isRoot);
      const color = getNodeColor(degree, isRoot, theme);

      ctx.beginPath();
      ctx.arc(node.x ?? 0, node.y ?? 0, size, 0, 2 * Math.PI);
      ctx.fillStyle = color;
      ctx.fill();

      if (isRoot) {
        ctx.strokeStyle = theme === "dark" ? "#fbbf24" : "#d97706";
        ctx.lineWidth = 2;
        ctx.stroke();
      }

      if (isSelected) {
        ctx.strokeStyle = theme === "dark" ? "#f8fafc" : "#0f172a";
        ctx.lineWidth = 2.5;
        ctx.stroke();
      } else if (isNeighbor) {
        ctx.strokeStyle = theme === "dark" ? "#60a5fa" : "#3b82f6";
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }

      if (isSearchMatch) {
        ctx.beginPath();
        ctx.arc(node.x ?? 0, node.y ?? 0, size + 4, 0, 2 * Math.PI);
        ctx.strokeStyle = theme === "dark" ? "#fbbf24" : "#f59e0b";
        ctx.lineWidth = 2;
        ctx.setLineDash([3, 3]);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      if (globalScale > 1.2) {
        const label = (node.name as string) ?? node.id;
        const fontSize = Math.max(8, 11 / globalScale);
        ctx.font = `${fontSize}px Inter, system-ui, sans-serif`;
        ctx.textAlign = "center";
        ctx.textBaseline = "top";
        ctx.fillStyle = theme === "dark" ? "#cbd5e1" : "#334155";
        ctx.fillText(label, node.x ?? 0, (node.y ?? 0) + size + 2);
      }
    },
    [theme, selectedNodeId, highlightedNeighbors, searchIds]
  );

  return (
    <ForceGraph2D
      graphData={graphData}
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
      linkWidth={(link) =>
        getLinkWidth((link.strength as number) ?? 0.5)
      }
      linkColor={() =>
        theme === "dark"
          ? "rgba(148, 163, 184, 0.25)"
          : "rgba(100, 116, 139, 0.2)"
      }
      linkDirectionalParticles={0}
      onNodeClick={(node) => {
        const n = node as unknown as CustomerNode & { id: string };
        onNodeClick({
          id: n.id,
          name: (n.name as string) ?? n.id,
          email: n.email,
          avatar: n.avatar,
          type: n.type ?? "individual",
          tags: n.tags,
          metadata: n.metadata,
        });
      }}
      onBackgroundClick={onBackgroundClick}
      cooldownTicks={200}
      enableNodeDrag={true}
      enableZoomInteraction={true}
      enablePanInteraction={true}
      minZoom={0.3}
      maxZoom={8}
    />
  );
}
