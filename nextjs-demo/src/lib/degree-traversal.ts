import Graph from "graphology";
import type { CustomerNode, RelationshipLink, RelationshipType } from "@/types/graph";

export function buildGraphologyGraph(
  nodes: CustomerNode[],
  links: RelationshipLink[]
): Graph {
  const graph = new Graph({ multi: false, type: "undirected" });

  for (const node of nodes) {
    graph.addNode(node.id, { ...node });
  }

  for (const link of links) {
    const sourceId =
      typeof link.source === "string" ? link.source : link.source;
    const targetId =
      typeof link.target === "string" ? link.target : link.target;

    if (
      graph.hasNode(sourceId) &&
      graph.hasNode(targetId) &&
      !graph.hasEdge(sourceId, targetId)
    ) {
      graph.addUndirectedEdge(sourceId, targetId, { ...link });
    }
  }

  return graph;
}

export function computeDegrees(
  graph: Graph,
  rootId: string,
  maxDepth: number = 5
): Map<string, number> {
  const degrees = new Map<string, number>();
  const visited = new Set<string>();
  const queue: Array<{ id: string; depth: number }> = [
    { id: rootId, depth: 0 },
  ];

  visited.add(rootId);
  degrees.set(rootId, 0);

  while (queue.length > 0) {
    const { id, depth } = queue.shift()!;

    if (depth >= maxDepth) continue;

    graph.forEachNeighbor(id, (neighbor) => {
      if (!visited.has(neighbor)) {
        visited.add(neighbor);
        const nextDepth = depth + 1;
        degrees.set(neighbor, nextDepth);
        queue.push({ id: neighbor, depth: nextDepth });
      }
    });
  }

  return degrees;
}

export function filterToDegree(
  graph: Graph,
  rootId: string,
  maxDegree: number
): {
  nodes: CustomerNode[];
  links: RelationshipLink[];
} {
  const degrees = computeDegrees(graph, rootId, maxDegree);

  const visibleNodeIds = new Set<string>();
  for (const [nodeId, degree] of degrees) {
    if (degree <= maxDegree) {
      visibleNodeIds.add(nodeId);
    }
  }

  const nodes: CustomerNode[] = [];
  for (const nodeId of visibleNodeIds) {
    const attrs = graph.getNodeAttributes(nodeId);
    nodes.push({
      id: nodeId,
      name: attrs.name ?? nodeId,
      email: attrs.email,
      avatar: attrs.avatar,
      type: attrs.type ?? "retail",
      tags: attrs.tags,
      metadata: attrs.metadata,
    });
  }

  const links: RelationshipLink[] = [];
  graph.forEachEdge((_edge, attributes, source, target) => {
    if (visibleNodeIds.has(source) && visibleNodeIds.has(target)) {
      links.push({
        source,
        target,
        type: attributes.type ?? "personal-relationship",
        strength: attributes.strength ?? 0.5,
        since: attributes.since,
        metadata: attributes.metadata,
      });
    }
  });

  return { nodes, links };
}

function edgePair(a: string, b: string): string {
  return a < b ? `${a}::${b}` : `${b}::${a}`;
}

export function shortestPathEdgeKeys(
  graph: Graph,
  fromId: string,
  toId: string
): Set<string> {
  if (fromId === toId) return new Set();

  const visited = new Set<string>([fromId]);
  const parent = new Map<string, string>([]);
  const queue: string[] = [fromId];

  while (queue.length > 0) {
    const current = queue.shift()!;
    if (current === toId) break;

    graph.forEachNeighbor(current, (neighbor) => {
      if (!visited.has(neighbor)) {
        visited.add(neighbor);
        parent.set(neighbor, current);
        queue.push(neighbor);
      }
    });
  }

  const pairs = new Set<string>();
  let node: string | undefined = toId;
  while (node && parent.has(node)) {
    const prev: string = parent.get(node)!;
    pairs.add(edgePair(prev, node));
    node = prev;
  }

  return pairs;
}

export function getNeighborEdgeKeys(
  graph: Graph,
  nodeId: string
): Set<string> {
  const pairs = new Set<string>();
  graph.forEachEdge(nodeId, (_edge, _attrs, source, target) => {
    pairs.add(edgePair(source, target));
  });
  return pairs;
}

export function getNeighbors(graph: Graph, nodeId: string): string[] {
  const neighbors: string[] = [];
  graph.forEachNeighbor(nodeId, (neighbor) => {
    neighbors.push(neighbor);
  });
  return neighbors;
}

export function searchNodes(
  graph: Graph,
  query: string
): Array<{ id: string; name: string }> {
  if (!query.trim()) return [];

  const lower = query.toLowerCase();
  const results: Array<{ id: string; name: string }> = [];

  graph.forEachNode((node, attributes) => {
    const name = (attributes.name ?? "").toLowerCase();
    const email = (attributes.email ?? "").toLowerCase();
    const tags = (attributes.tags ?? []).map((t: string) =>
      t.toLowerCase()
    );

    if (
      name.includes(lower) ||
      email.includes(lower) ||
      tags.some((t: string) => t.includes(lower))
    ) {
      results.push({ id: node, name: attributes.name ?? node });
    }
  });

  return results;
}

export interface AllPathsResult {
  degrees: Map<string, number>;
  parent: Map<string, string>;
  parentEdgeType: Map<string, RelationshipType>;
}

export function computeAllPaths(
  graph: Graph,
  rootId: string,
  maxDepth: number = 5
): AllPathsResult {
  const degrees = new Map<string, number>();
  const parent = new Map<string, string>();
  const parentEdgeType = new Map<string, RelationshipType>();
  const visited = new Set<string>();
  const queue: Array<{ id: string; depth: number }> = [
    { id: rootId, depth: 0 },
  ];

  visited.add(rootId);
  degrees.set(rootId, 0);

  while (queue.length > 0) {
    const { id, depth } = queue.shift()!;

    if (depth >= maxDepth) continue;

    graph.forEachNeighbor(id, (neighbor) => {
      if (!visited.has(neighbor)) {
        visited.add(neighbor);
        const nextDepth = depth + 1;
        degrees.set(neighbor, nextDepth);
        parent.set(neighbor, id);

        graph.forEachEdge(id, (_edge, attrs, src, tgt) => {
          if (
            (src === id && tgt === neighbor) ||
            (src === neighbor && tgt === id)
          ) {
            parentEdgeType.set(
              neighbor,
              (attrs.type as RelationshipType) ?? "personal-relationship"
            );
          }
        });

        queue.push({ id: neighbor, depth: nextDepth });
      }
    });
  }

  return { degrees, parent, parentEdgeType };
}

export interface PathInfo {
  nodeIds: string[];
  nodeNames: string[];
  edgeTypes: RelationshipType[];
}

export function reconstructPath(
  nodeId: string,
  paths: AllPathsResult,
  graph: Graph,
  rootId: string
): PathInfo {
  const nodeIds: string[] = [nodeId];
  const edgeTypes: RelationshipType[] = [];
  let current = nodeId;

  while (current !== rootId && paths.parent.has(current)) {
    const prev = paths.parent.get(current)!;
    edgeTypes.unshift(paths.parentEdgeType.get(current) ?? "personal-relationship");
    nodeIds.unshift(prev);
    current = prev;
  }

  const nodeNames = nodeIds.map((id) => {
    const attrs = graph.getNodeAttributes(id);
    return attrs.name ?? id;
  });

  return { nodeIds, nodeNames, edgeTypes };
}
