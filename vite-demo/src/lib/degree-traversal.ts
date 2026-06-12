import Graph from "graphology";
import type { CustomerNode, RelationshipLink } from "@/types/graph";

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

export interface PaginatedResult {
  nodes: CustomerNode[];
  links: RelationshipLink[];
  degree1Total: number;
  degree1TotalPages: number;
  degree1Page: number;
  totalReachable: number;
}

const MAX_VISIBLE_NODES = 200;

export function filterPaginated(
  graph: Graph,
  focalId: string,
  maxDegree: number,
  degree1Page: number,
  degree1PageSize: number,
  degree2PageSize: number,
  pinnedNodeIds: Set<string> = new Set()
): PaginatedResult {
  const empty: PaginatedResult = {
    nodes: [],
    links: [],
    degree1Total: 0,
    degree1TotalPages: 0,
    degree1Page: 0,
    totalReachable: 0,
  };

  if (!graph.hasNode(focalId)) return empty;

  // BFS from focalId, tracking parent-child relationships
  const degrees = new Map<string, number>();
  const childrenOf = new Map<string, string[]>();
  const visited = new Set<string>([focalId]);
  const queue: Array<{ id: string; depth: number }> = [
    { id: focalId, depth: 0 },
  ];
  let queueIdx = 0;

  degrees.set(focalId, 0);

  while (queueIdx < queue.length) {
    const { id, depth } = queue[queueIdx++];
    if (depth >= maxDegree) continue;

    graph.forEachNeighbor(id, (neighbor) => {
      if (!visited.has(neighbor)) {
        visited.add(neighbor);
        const nextDepth = depth + 1;
        degrees.set(neighbor, nextDepth);
        if (!childrenOf.has(id)) childrenOf.set(id, []);
        childrenOf.get(id)!.push(neighbor);
        queue.push({ id: neighbor, depth: nextDepth });
      }
    });
  }

  const totalReachable = visited.size;
  const degree1Nodes = childrenOf.get(focalId) ?? [];
  const degree1Total = degree1Nodes.length;
  const degree1TotalPages = Math.max(1, Math.ceil(degree1Total / degree1PageSize));
  const clampedPage = Math.max(0, Math.min(degree1Page, degree1TotalPages - 1));

  // Select degree-1 nodes for current page
  const startIdx = clampedPage * degree1PageSize;
  const visibleDegree1 = degree1Nodes.slice(startIdx, startIdx + degree1PageSize);

  const visibleNodeIds = new Set<string>();

  // Pinned nodes always included
  for (const id of pinnedNodeIds) {
    if (graph.hasNode(id) && degrees.has(id)) visibleNodeIds.add(id);
  }

  // Focal node
  visibleNodeIds.add(focalId);

  // Degree-1: paginated
  for (const id of visibleDegree1) {
    visibleNodeIds.add(id);
  }

  // Degree-2+: per visible parent, include up to degree2PageSize children (capped)
  let budgetRemaining = MAX_VISIBLE_NODES - visibleNodeIds.size;
  for (let d = 2; d <= maxDegree && budgetRemaining > 0; d++) {
    const parents: string[] = [];
    for (const [nodeId, deg] of degrees) {
      if (deg === d - 1 && visibleNodeIds.has(nodeId)) {
        parents.push(nodeId);
      }
    }
    for (const parentId of parents) {
      if (budgetRemaining <= 0) break;
      const children = childrenOf.get(parentId) ?? [];
      for (const childId of children.slice(0, degree2PageSize)) {
        if (budgetRemaining <= 0) break;
        if (!visibleNodeIds.has(childId)) {
          visibleNodeIds.add(childId);
          budgetRemaining--;
        }
      }
    }
  }

  const result = extractSubgraph(graph, visibleNodeIds);

  return {
    ...result,
    degree1Total,
    degree1TotalPages,
    degree1Page: clampedPage,
    totalReachable,
  };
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

  return extractSubgraph(graph, visibleNodeIds);
}

export function filterToBudget(
  graph: Graph,
  focalId: string,
  maxDegree: number,
  budget: number,
  pinnedNodeIds: Set<string> = new Set()
): {
  nodes: CustomerNode[];
  links: RelationshipLink[];
  effectiveDegree: number;
  totalReachable: number;
  reachableCounts: Map<number, number>;
} {
  const empty = {
    nodes: [] as CustomerNode[],
    links: [] as RelationshipLink[],
    effectiveDegree: 0,
    totalReachable: 0,
    reachableCounts: new Map<number, number>(),
  };

  if (!graph.hasNode(focalId)) return empty;

  // BFS from focalId to maxDepth, tracking cumulative counts per degree
  const degrees = new Map<string, number>();
  const visited = new Set<string>();
  const queue: Array<{ id: string; depth: number }> = [
    { id: focalId, depth: 0 },
  ];
  const countAtDegree = new Map<number, number>();
  let queueIdx = 0;

  visited.add(focalId);
  degrees.set(focalId, 0);
  countAtDegree.set(0, 1);

  while (queueIdx < queue.length) {
    const { id, depth } = queue[queueIdx++];
    if (depth >= maxDegree) continue;

    graph.forEachNeighbor(id, (neighbor) => {
      if (!visited.has(neighbor)) {
        visited.add(neighbor);
        const nextDepth = depth + 1;
        degrees.set(neighbor, nextDepth);
        countAtDegree.set(nextDepth, (countAtDegree.get(nextDepth) ?? 0) + 1);
        queue.push({ id: neighbor, depth: nextDepth });
      }
    });
  }

  const totalReachable = visited.size;

  // Build cumulative counts
  const reachableCounts = new Map<number, number>();
  let cumulative = 0;
  for (let d = 0; d <= maxDegree; d++) {
    cumulative += countAtDegree.get(d) ?? 0;
    reachableCounts.set(d, cumulative);
  }

  // Group BFS-discovered nodes by degree for ordered filling
  const nodesByDegree = new Map<number, string[]>();
  for (const [nodeId, degree] of degrees) {
    if (!nodesByDegree.has(degree)) nodesByDegree.set(degree, []);
    nodesByDegree.get(degree)!.push(nodeId);
  }

  // Build visible set: fill from degree 0 outward, truncating outermost degree to budget
  // Pinned nodes are always included and don't count against budget
  const visibleNodeIds = new Set<string>();
  for (const id of pinnedNodeIds) {
    if (graph.hasNode(id)) visibleNodeIds.add(id);
  }

  let remaining = budget;
  let effectiveDegree = 0;

  for (let d = 0; d <= maxDegree && remaining > 0; d++) {
    const nodesAtDegree = nodesByDegree.get(d) ?? [];
    for (const nodeId of nodesAtDegree) {
      if (remaining <= 0) break;
      if (visibleNodeIds.has(nodeId)) continue;
      visibleNodeIds.add(nodeId);
      remaining--;
      effectiveDegree = d;
    }
  }

  const result = extractSubgraph(graph, visibleNodeIds);

  return {
    ...result,
    effectiveDegree,
    totalReachable,
    reachableCounts,
  };
}

function extractSubgraph(
  graph: Graph,
  visibleNodeIds: Set<string>
): { nodes: CustomerNode[]; links: RelationshipLink[] } {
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
        type: attributes.type ?? "",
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
  let queueIdx = 0;

  while (queueIdx < queue.length) {
    const current = queue[queueIdx++];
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
  parentEdgeType: Map<string, string>;
}

export function computeAllPaths(
  graph: Graph,
  rootId: string,
  maxDepth: number = 5
): AllPathsResult {
  const empty: AllPathsResult = { degrees: new Map(), parent: new Map(), parentEdgeType: new Map() };
  if (!graph.hasNode(rootId)) return empty;

  const degrees = new Map<string, number>();
  const parent = new Map<string, string>();
  const parentEdgeType = new Map<string, string>();
  const visited = new Set<string>();
  const queue: Array<{ id: string; depth: number }> = [
    { id: rootId, depth: 0 },
  ];
  let queueIdx = 0;

  visited.add(rootId);
  degrees.set(rootId, 0);

  while (queueIdx < queue.length) {
    const { id, depth } = queue[queueIdx++];
    if (depth >= maxDepth) continue;

    graph.forEachNeighbor(id, (neighbor) => {
      if (!visited.has(neighbor)) {
        visited.add(neighbor);
        const nextDepth = depth + 1;
        degrees.set(neighbor, nextDepth);
        parent.set(neighbor, id);

        let found = false;
        graph.forEachEdge(id, (_edge, attrs, src, tgt) => {
          if (found) return;
          if (
            (src === id && tgt === neighbor) ||
            (src === neighbor && tgt === id)
          ) {
            parentEdgeType.set(neighbor, (attrs.type as string) ?? "");
            found = true;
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
  edgeTypes: string[];
}

export function reconstructPath(
  nodeId: string,
  paths: AllPathsResult,
  graph: Graph,
  rootId: string
): PathInfo {
  const nodeIds: string[] = [nodeId];
  const edgeTypes: string[] = [];
  let current = nodeId;

  while (current !== rootId && paths.parent.has(current)) {
    const prev = paths.parent.get(current)!;
    edgeTypes.unshift(paths.parentEdgeType.get(current) ?? "");
    nodeIds.unshift(prev);
    current = prev;
  }

  const nodeNames = nodeIds.map((id) => {
    const attrs = graph.getNodeAttributes(id);
    return attrs.name ?? id;
  });

  return { nodeIds, nodeNames, edgeTypes };
}
