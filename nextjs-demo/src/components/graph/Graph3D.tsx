"use client";

import { useCallback, useMemo, useRef, useEffect } from "react";
import ForceGraph3D from "react-force-graph-3d";
import * as THREE from "three";
import type { CustomerNode, ThemeMode } from "@/types/graph";
import {
  getNodeColor,
  getNodeSize,
  getBackgroundColor,
} from "@/lib/graph-styles";

interface Graph3DProps {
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
  expandableNodeIds?: Set<string>;
  onBadgeClick?: (node: CustomerNode) => void;
}

interface NodeObject3D {
  id: string;
  x?: number;
  y?: number;
  z?: number;
  [key: string]: unknown;
}

function edgePair(a: string, b: string): string {
  return a < b ? `${a}::${b}` : `${b}::${a}`;
}

const textureLoader = new THREE.TextureLoader();
const textureCache = new Map<string, THREE.Texture>();

function loadTexture(url: string): THREE.Texture | null {
  if (textureCache.has(url)) {
    return textureCache.get(url)!;
  }
  const texture = textureLoader.load(url, (tex) => {
    const canvas = document.createElement("canvas");
    const s = tex.image.width;
    canvas.width = s;
    canvas.height = s;
    const ctx = canvas.getContext("2d")!;
    ctx.beginPath();
    ctx.arc(s / 2, s / 2, s / 2, 0, Math.PI * 2);
    ctx.closePath();
    ctx.clip();
    ctx.drawImage(tex.image, 0, 0, s, s);
    (tex as unknown as { image: HTMLCanvasElement }).image = canvas;
    tex.needsUpdate = true;
  });
  texture.colorSpace = THREE.SRGBColorSpace;
  textureCache.set(url, texture);
  return texture;
}

let lastMouseX3D = 0;
let lastMouseY3D = 0;
if (typeof window !== "undefined") {
  window.addEventListener("mousemove", (e) => {
    lastMouseX3D = e.clientX;
    lastMouseY3D = e.clientY;
  });
}

const SIZE_SCALE = 1.8;

export default function Graph3D({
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
  expandableNodeIds,
  onBadgeClick,
}: Graph3DProps) {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const graphRef = useRef<any>(null);
  const hasZoomedRef = useRef(false);
  const lastClickTimeRef = useRef(0);
  const lastClickNodeRef = useRef<string | null>(null);

  useEffect(() => {
    hasZoomedRef.current = false;
  }, [nodes]);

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

  const graphData = useMemo(
    () => ({
      nodes: nodes.map((n) => ({
        ...n,
        __degree: degrees?.get(n.id) ?? -1,
        __isRoot: n.id === rootId,
        __isFocal: n.id === focalId,
        __connectionCount: connectionCounts.get(n.id) ?? 0,
      })),
      links: links.map((l) => ({ ...l })),
    }),
    [nodes, links, degrees, rootId, focalId, connectionCounts]
  );

  const searchIds = new Set(searchResults.map((r) => r.id));

  const nodeThreeObject = useCallback(
    (node: NodeObject3D) => {
      const degree = (node.__degree as number) ?? -1;
      const isRoot = node.__isRoot as boolean;
      const isFocal = node.__isFocal as boolean;
      const connectionCount = (node.__connectionCount as number) ?? 0;
      const nodeId = node.id;
      const avatarUrl = node.avatar as string | undefined;

      const isFilteredOut = filteredLinkPairs
        ? !filteredLinkPairs.nodeIds.has(nodeId) && !isRoot
        : false;

      const isSelected = nodeId === selectedNodeId;
      const isSearchMatch = searchIds.has(nodeId);

      const size = getNodeSize(connectionCount, isRoot) * SIZE_SCALE;
      const color = getNodeColor(degree, isRoot, theme);

      if (isFilteredOut) {
        const geometry = new THREE.SphereGeometry(1, 8, 8);
        const material = new THREE.MeshLambertMaterial({
          color: new THREE.Color("#64748b"),
          transparent: true,
          opacity: 0.1,
        });
        return new THREE.Mesh(geometry, material);
      }

      const group = new THREE.Group();

      if (avatarUrl) {
        const texture = loadTexture(avatarUrl);
        const avatarRadius = size * 0.32;
        const spriteMat = new THREE.SpriteMaterial({
          map: texture,
          transparent: true,
        });
        const sprite = new THREE.Sprite(spriteMat);
        sprite.scale.set(avatarRadius * 2, avatarRadius * 2, 1);
        group.add(sprite);
      }

      const crystalGeo = new THREE.SphereGeometry(size * 0.5, 24, 24);
      const crystalMat = new THREE.MeshPhongMaterial({
        color: new THREE.Color(color),
        transparent: true,
        opacity: avatarUrl ? 0.22 : 0.55,
        specular: new THREE.Color("#ffffff"),
        shininess: 200,
        depthWrite: false,
      });
      group.add(new THREE.Mesh(crystalGeo, crystalMat));

      const highlightGeo = new THREE.SphereGeometry(size * 0.09, 8, 8);
      const highlightMat = new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.5,
      });
      const highlight = new THREE.Mesh(highlightGeo, highlightMat);
      highlight.position.set(size * 0.22, size * 0.22, size * 0.35);
      group.add(highlight);

      if (isRoot) {
        const glowGeometry = new THREE.SphereGeometry(size * 0.7, 16, 16);
        const glowMaterial = new THREE.MeshBasicMaterial({
          color: new THREE.Color(color),
          transparent: true,
          opacity: 0.25,
        });
        group.add(new THREE.Mesh(glowGeometry, glowMaterial));
      }

      if (isFocal && !isRoot) {
        const glowGeometry = new THREE.SphereGeometry(size * 0.65, 16, 16);
        const glowMaterial = new THREE.MeshBasicMaterial({
          color: new THREE.Color(theme === "dark" ? "#34d399" : "#059669"),
          transparent: true,
          opacity: 0.2,
        });
        group.add(new THREE.Mesh(glowGeometry, glowMaterial));
      }

      if (isSelected) {
        const ring = new THREE.Mesh(
          new THREE.RingGeometry(size * 0.55, size * 0.7, 32),
          new THREE.MeshBasicMaterial({
            color: new THREE.Color(theme === "dark" ? "#f8fafc" : "#1e293b"),
            transparent: true,
            opacity: 0.9,
            side: THREE.DoubleSide,
          })
        );
        group.add(ring);
      }

      if (isSearchMatch) {
        const ring = new THREE.Mesh(
          new THREE.RingGeometry(size * 0.55, size * 0.75, 32),
          new THREE.MeshBasicMaterial({
            color: new THREE.Color(theme === "dark" ? "#fbbf24" : "#f59e0b"),
            transparent: true,
            opacity: 0.7,
            side: THREE.DoubleSide,
          })
        );
        group.add(ring);
      }

      // Expand/collapse indicator badge
      const isNodeExpanded = expandedNodeIds?.has(nodeId) ?? false;
      const isNodeExpandable = expandableNodeIds?.has(nodeId) ?? false;
      if (isNodeExpanded || isNodeExpandable) {
        const badgeGeo = new THREE.SphereGeometry(size * 0.12, 12, 12);
        const badgeMat = new THREE.MeshBasicMaterial({
          color: new THREE.Color(
            isNodeExpanded
              ? (theme === "dark" ? "#60a5fa" : "#3b82f6")
              : (theme === "dark" ? "#34d399" : "#059669")
          ),
          transparent: true,
          opacity: 0.9,
        });
        const badge = new THREE.Mesh(badgeGeo, badgeMat);
        badge.position.set(size * 0.4, -size * 0.4, size * 0.3);
        group.add(badge);

        // + or - line indicator
        const lineMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
        const hLine = new THREE.Mesh(
          new THREE.BoxGeometry(size * 0.1, size * 0.02, size * 0.02),
          lineMat
        );
        hLine.position.set(size * 0.4, -size * 0.4, size * 0.31);
        group.add(hLine);
        if (!isNodeExpanded) {
          const vLine = new THREE.Mesh(
            new THREE.BoxGeometry(size * 0.02, size * 0.1, size * 0.02),
            lineMat
          );
          vLine.position.set(size * 0.4, -size * 0.4, size * 0.31);
          group.add(vLine);
        }
      }

      return group;
    },
    [theme, selectedNodeId, highlightedNeighbors, searchIds, filteredLinkPairs, expandedNodeIds, expandableNodeIds]
  );

  const handleNodeClick = useCallback(
    (node: NodeObject3D) => {
      const customerNode: CustomerNode = {
        id: node.id,
        name: (node.name as string) ?? node.id,
        email: node.email as string | undefined,
        avatar: node.avatar as string | undefined,
        type: (node.type as "retail" | "commercial") ?? "retail",
        tags: node.tags as string[] | undefined,
        metadata: node.metadata as Record<string, string> | undefined,
      };

      const now = Date.now();
      if (
        onNodeDoubleClick &&
        lastClickNodeRef.current === node.id &&
        now - lastClickTimeRef.current < 350
      ) {
        lastClickTimeRef.current = 0;
        lastClickNodeRef.current = null;
        onNodeDoubleClick(customerNode);
      } else {
        lastClickTimeRef.current = now;
        lastClickNodeRef.current = node.id;
        onNodeClick(customerNode);
      }
    },
    [onNodeClick, onNodeDoubleClick]
  );

  return (
    <ForceGraph3D
      graphData={graphData}
      nodeLabel=""
      backgroundColor={getBackgroundColor(theme)}
      nodeThreeObject={nodeThreeObject}
      linkWidth={(link) => {
        const srcId =
          typeof (link.source as NodeObject3D).id === "string"
            ? (link.source as NodeObject3D).id
            : String(link.source);
        const tgtId =
          typeof (link.target as NodeObject3D).id === "string"
            ? (link.target as NodeObject3D).id
            : String(link.target);
        const pair = edgePair(srcId, tgtId);
        if (filteredLinkPairs && !filteredLinkPairs.linkPairs.has(pair)) return 0;
        if (pathEdgeKeys.has(pair)) return 2.5;
        if (neighborEdgeKeys.has(pair)) return 2;
        return ((link.strength as number) ?? 0.5) * 1.2;
      }}
      linkColor={(link) => {
        const srcId =
          typeof (link.source as NodeObject3D).id === "string"
            ? (link.source as NodeObject3D).id
            : String(link.source);
        const tgtId =
          typeof (link.target as NodeObject3D).id === "string"
            ? (link.target as NodeObject3D).id
            : String(link.target);
        const pair = edgePair(srcId, tgtId);
        if (filteredLinkPairs && !filteredLinkPairs.linkPairs.has(pair))
          return "transparent";
        const linkType = (link.type as string) ?? "";
        const typeColor = getColor(linkType, theme);
        if (pathEdgeKeys.has(pair))
          return typeColor;
        if (neighborEdgeKeys.has(pair))
          return typeColor;
        return theme === "dark"
          ? "rgba(148,163,184,0.15)"
          : "rgba(100,116,139,0.12)";
      }}
      linkOpacity={0.4}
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
          lastMouseX3D,
          lastMouseY3D
        );
      }}
      cooldownTicks={300}
      enableNodeDrag={true}
      showNavInfo={true}
      onBackgroundClick={onBackgroundClick}
      onEngineStop={() => {
        if (!hasZoomedRef.current) {
          hasZoomedRef.current = true;
          graphRef.current?.zoomToFit(500, 40);

          const controls = graphRef.current?.controls();
          if (controls) {
            controls.enablePan = true;
            controls.panSpeed = 0.8;
            controls.rotateSpeed = 0.5;
            controls.enableDamping = true;
            controls.dampingFactor = 0.1;
          }
        }
      }}
      ref={graphRef}
    />
  );
}
