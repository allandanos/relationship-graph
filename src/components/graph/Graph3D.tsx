"use client";

import { useCallback, useMemo } from "react";
import ForceGraph3D from "react-force-graph-3d";
import * as THREE from "three";
import type { CustomerNode, ThemeMode, RelationshipType } from "@/types/graph";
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

interface NodeObject3D {
  id: string;
  x?: number;
  y?: number;
  z?: number;
  avatar?: string;
  [key: string]: unknown;
}

const textureLoader = new THREE.TextureLoader();
textureLoader.setCrossOrigin("anonymous");

const textureCache = new Map<string, THREE.Texture>();

function loadTexture(url: string): THREE.Texture {
  if (textureCache.has(url)) {
    return textureCache.get(url)!;
  }
  const texture = textureLoader.load(url);
  texture.colorSpace = THREE.SRGBColorSpace;
  textureCache.set(url, texture);
  return texture;
}

export default function Graph3D({
  nodes,
  links,
  rootId,
  degrees,
  theme,
  selectedNodeId,
  highlightedNeighbors,
  searchResults,
  onNodeClick,
}: Graph3DProps) {
  const graphData = useMemo(
    () => ({
      nodes: nodes.map((n) => ({
        ...n,
        __degree: degrees?.get(n.id) ?? -1,
        __isRoot: n.id === rootId,
        __connectionCount: links.filter(
          (l) =>
            (typeof l.source === "string" ? l.source : String(l.source)) ===
              n.id ||
            (typeof l.target === "string" ? l.target : String(l.target)) === n.id
        ).length,
      })),
      links: links.map((l) => ({ ...l })),
    }),
    [nodes, links, degrees, rootId]
  );

  const searchIds = new Set(searchResults.map((r) => r.id));

  const nodeThreeObject = useCallback(
    (node: NodeObject3D) => {
      const degree = (node.__degree as number) ?? -1;
      const isRoot = node.__isRoot as boolean;
      const connectionCount = (node.__connectionCount as number) ?? 0;
      const nodeId = node.id;
      const avatarUrl = node.avatar as string | undefined;

      const isSelected = nodeId === selectedNodeId;
      const isNeighbor = highlightedNeighbors.has(nodeId);
      const isSearchMatch = searchIds.has(nodeId);

      const size = getNodeSize(connectionCount, isRoot);
      const color = getNodeColor(degree, isRoot, theme);
      const geometry = new THREE.SphereGeometry(size * 0.5, 20, 20);

      let material: THREE.Material;

      if (avatarUrl) {
        const texture = loadTexture(avatarUrl);
        material = new THREE.MeshBasicMaterial({
          map: texture,
          transparent: true,
          opacity: isSelected || isNeighbor ? 1 : 0.9,
        });
      } else {
        material = new THREE.MeshLambertMaterial({
          color: new THREE.Color(color),
          transparent: true,
          opacity: isSelected || isNeighbor ? 1 : 0.85,
        });
      }

      const mesh = new THREE.Mesh(geometry, material);

      if (isRoot) {
        const glowGeometry = new THREE.SphereGeometry(size * 0.7, 16, 16);
        const glowMaterial = new THREE.MeshBasicMaterial({
          color: new THREE.Color(color),
          transparent: true,
          opacity: 0.25,
        });
        mesh.add(new THREE.Mesh(glowGeometry, glowMaterial));
      }

      if (isSelected) {
        const ring = new THREE.Mesh(
          new THREE.RingGeometry(size * 0.55, size * 0.7, 32),
          new THREE.MeshBasicMaterial({
            color: new THREE.Color(theme === "dark" ? "#f8fafc" : "#0f172a"),
            transparent: true,
            opacity: 0.8,
            side: THREE.DoubleSide,
          })
        );
        mesh.add(ring);
      } else if (isNeighbor) {
        const ring = new THREE.Mesh(
          new THREE.RingGeometry(size * 0.55, size * 0.7, 32),
          new THREE.MeshBasicMaterial({
            color: new THREE.Color(theme === "dark" ? "#60a5fa" : "#3b82f6"),
            transparent: true,
            opacity: 0.6,
            side: THREE.DoubleSide,
          })
        );
        mesh.add(ring);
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
        mesh.add(ring);
      }

      return mesh;
    },
    [theme, selectedNodeId, highlightedNeighbors, searchIds]
  );

  return (
    <ForceGraph3D
      graphData={graphData}
      backgroundColor={getBackgroundColor(theme)}
      nodeThreeObject={nodeThreeObject}
      linkWidth={(link) =>
        ((link.strength as number) ?? 0.5) * 1.5
      }
      linkColor={() =>
        theme === "dark"
          ? "rgba(148,163,184,0.15)"
          : "rgba(100,116,139,0.12)"
      }
      linkOpacity={0.4}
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
      cooldownTicks={300}
      enableNodeDrag={true}
      showNavInfo={false}
    />
  );
}
