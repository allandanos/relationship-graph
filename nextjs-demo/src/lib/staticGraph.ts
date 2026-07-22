"use client";

import Dexie, { type Table } from "dexie";
import type {
  GraphPayload,
  CustomerNode,
  RelationshipLink,
} from "@/types/graph";

// Standalone (no-backend) graph store backed by IndexedDB (via Dexie).
//
// The captured HUB_0500 snapshot is persisted once into IndexedDB, then *queried*
// the same way the Spring Boot backend does: BFS neighbor fetches (forward +
// reverse on indexed columns), boundary neighbor counts, node lookups, and link
// building with min::max::type dedup. Filter toggles and expand/collapse run as
// real database queries against this local store rather than slicing an
// in-memory graph or hitting the network.
//
// Devs/QAs can observe each query as the HTTP request/response the real backend
// would have exchanged. Toggle from the console:  window.rgDebug(true|false)

const DB_NAME = "relationship-graph-static";
const META_VERSION_KEY = "snapshot-version";
// Bump this when public/hub-0500-snapshot.json is regenerated (e.g. a new export
// depth) so the persisted store is repopulated instead of serving stale data.
const SNAPSHOT_VERSION = "hub-0500-degree2-v1";

// --- Simulated request/response logging (dev/QA observability) ---
// simulateGraph is only ever called in standalone mode, so logging here is
// inherently standalone-scoped. Default ON; silence with window.rgDebug(false).
const DEBUG_KEY = "rg-debug-graph";
let debugEnabled = readDebugFlag();
function readDebugFlag(): boolean {
  try {
    return typeof localStorage !== "undefined" ? localStorage.getItem(DEBUG_KEY) !== "0" : false;
  } catch {
    return false;
  }
}
export function setGraphDebug(on: boolean): void {
  debugEnabled = on;
  try {
    if (typeof localStorage !== "undefined") localStorage.setItem(DEBUG_KEY, on ? "1" : "0");
  } catch {
    // ignore storage failures
  }
  // eslint-disable-next-line no-console
  console.info(
    `%c[relationship-graph] simulated-request logging ${on ? "ON" : "OFF"} (standalone mode)`,
    "color:#0ea5e9;font-weight:600"
  );
}
if (typeof window !== "undefined") {
  (window as Window & { rgDebug?: (on: boolean) => void }).rgDebug = setGraphDebug;
}

export interface SimulateContext {
  /** Matches the real transport the app would use: SSE stream vs REST. */
  mode?: "stream" | "rest";
  /** "initial" = first load / root change; "expand" = expand-node / filter-on fetch. */
  operation?: "initial" | "expand";
}

interface NodeRecord {
  id: string;
  name: string;
  email?: string;
  type: CustomerNode["type"];
  tags?: string[];
  metadata?: Record<string, string>;
}
interface LinkRecord {
  source: string;
  target: string;
  type: string;
  strength: number;
  since?: string;
  metadata?: Record<string, string>;
}
interface MetaRecord {
  key: string;
  value: string;
}

class StaticGraphDB extends Dexie {
  nodes!: Table<NodeRecord, string>;
  links!: Table<LinkRecord, number>;
  meta!: Table<MetaRecord, string>;

  constructor() {
    super(DB_NAME);
    this.version(1).stores({
      nodes: "id",
      links: "++id, source, target",
      meta: "key",
    });
  }
}

let dbPromise: Promise<StaticGraphDB> | null = null;

function getDB(): Promise<StaticGraphDB> {
  if (!dbPromise) dbPromise = openDB();
  return dbPromise;
}

async function openDB(): Promise<StaticGraphDB> {
  const db = new StaticGraphDB();
  await db.open();
  const stamped = await db.meta.get(META_VERSION_KEY);
  if (stamped?.value !== SNAPSHOT_VERSION) {
    await populate(db);
  }
  return db;
}

async function populate(db: StaticGraphDB): Promise<void> {
  const res = await fetch("/hub-0500-snapshot.json");
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const data = (await res.json()) as GraphPayload;

  const nodeRecords: NodeRecord[] = data.nodes.map((n) => ({
    id: n.id,
    name: n.name,
    email: n.email,
    type: n.type,
    tags: n.tags,
    metadata: n.metadata,
  }));
  const linkRecords: LinkRecord[] = data.links.map((l) => ({
    source: typeof l.source === "string" ? l.source : (l.source as string),
    target: typeof l.target === "string" ? l.target : (l.target as string),
    type: l.type,
    strength: l.strength,
    since: l.since,
    metadata: l.metadata,
  }));

  await db.transaction("rw", db.nodes, db.links, db.meta, async () => {
    await db.nodes.clear();
    await db.links.clear();
    await db.nodes.bulkPut(nodeRecords);
    await db.links.bulkPut(linkRecords);
    await db.meta.put({ key: META_VERSION_KEY, value: SNAPSHOT_VERSION });
    await db.meta.put({ key: "rootCustomer", value: data.rootCustomer });
  });
}

// --- Type resolution (mirrors backend mapToFilterType + useRelationshipConfig.resolveFilterType) ---
const EXPLICIT_PARENT: Record<string, string> = {
  CPT_BENOWNER: "CPT_BENOWNER",
  CPT_AUTHREP: "CPT_AUTHREP",
  CPT_AUTHSIG: "CPT_AUTHSIG",
  CPT_PERSREL: "CPT_PERSREL",
  CPT_BIZREL: "CPT_BIZREL",
  CPT_DIRECTOR: "CPT_AUTHSIG",
  CPT_OFFICER: "CPT_AUTHSIG",
  JOINT_HOLDER: "JOINT_HOLDER",
  JOINT_HOLDER_OR: "JOINT_HOLDER",
  JOINT_HOLDER_AND: "JOINT_HOLDER",
};
function resolveFilterType(typeId: string): string {
  if (EXPLICIT_PARENT[typeId]) return EXPLICIT_PARENT[typeId];
  if (typeId.startsWith("RT-")) return "CPT_PERSREL";
  if (typeId.startsWith("BRT_")) return "CPT_BIZREL";
  return typeId;
}
function typeAllowed(typeId: string, linkTypes?: Set<string>): boolean {
  if (!linkTypes || linkTypes.size === 0) return true;
  return linkTypes.has(resolveFilterType(typeId));
}

// The exact request the live backend would have received for this query.
function buildWouldBeRequest(
  root: string,
  maxDegree: number,
  linkTypes: Set<string> | undefined,
  context: SimulateContext | undefined
): { method: string; url: string; transport: string } {
  const sp = new URLSearchParams();
  sp.set("rootCustomer", root);
  sp.set("maxDegree", String(maxDegree));
  if (linkTypes && linkTypes.size > 0) {
    sp.set("linkTypes", Array.from(linkTypes).sort().join(","));
  }
  const rest = context?.mode === "rest";
  const path = rest ? "/api/graph" : "/api/graph/stream";
  return {
    method: "GET",
    url: `${path}?${sp.toString()}`,
    transport: rest ? "REST (JSON)" : "SSE (text/event-stream)",
  };
}

// Forward (source IN ids) + reverse (target IN ids) neighbor fetch, like BfsService.fetchNeighbors.
async function fetchNeighbors(
  db: StaticGraphDB,
  ids: string[],
  linkTypes?: Set<string>
): Promise<string[]> {
  const [fwd, rev] = await Promise.all([
    db.links.where("source").anyOf(ids).toArray(),
    db.links.where("target").anyOf(ids).toArray(),
  ]);
  const neighbors = new Set<string>();
  for (const l of fwd) {
    if (typeAllowed(l.type, linkTypes)) neighbors.add(l.target);
  }
  for (const l of rev) {
    if (typeAllowed(l.type, linkTypes)) neighbors.add(l.source);
  }
  return [...neighbors];
}

// Distinct allowed neighbors per id (mirrors BfsService.countNeighbors).
async function countNeighbors(
  db: StaticGraphDB,
  ids: string[],
  linkTypes?: Set<string>
): Promise<Map<string, number>> {
  const [fwd, rev] = await Promise.all([
    db.links.where("source").anyOf(ids).toArray(),
    db.links.where("target").anyOf(ids).toArray(),
  ]);
  const perNode = new Map<string, Set<string>>();
  const bucket = (id: string): Set<string> => {
    let s = perNode.get(id);
    if (!s) {
      s = new Set();
      perNode.set(id, s);
    }
    return s;
  };
  for (const l of fwd) {
    if (typeAllowed(l.type, linkTypes)) bucket(l.source).add(l.target);
  }
  for (const l of rev) {
    if (typeAllowed(l.type, linkTypes)) bucket(l.target).add(l.source);
  }
  const counts = new Map<string, number>();
  for (const id of ids) counts.set(id, perNode.get(id)?.size ?? 0);
  return counts;
}

// Edges with both endpoints visited + type allowed, deduped (mirrors buildLinks).
async function fetchLinks(
  db: StaticGraphDB,
  visited: Set<string>,
  linkTypes?: Set<string>
): Promise<RelationshipLink[]> {
  const ids = [...visited];
  const [bySrc, byTgt] = await Promise.all([
    db.links.where("source").anyOf(ids).toArray(),
    db.links.where("target").anyOf(ids).toArray(),
  ]);
  const seen = new Set<string>();
  const links: RelationshipLink[] = [];
  for (const l of [...bySrc, ...byTgt]) {
    if (!visited.has(l.source) || !visited.has(l.target)) continue;
    if (!typeAllowed(l.type, linkTypes)) continue;
    const a = l.source < l.target ? l.source : l.target;
    const b = l.source < l.target ? l.target : l.source;
    const key = `${a}::${b}::${l.type}`;
    if (seen.has(key)) continue;
    seen.add(key);
    links.push({
      source: l.source,
      target: l.target,
      type: l.type as RelationshipLink["type"],
      strength: l.strength,
      since: l.since,
      metadata: l.metadata,
    });
  }
  return links;
}

export async function simulateGraph(
  root: string,
  maxDegree: number,
  linkTypes?: Set<string>,
  context?: SimulateContext
): Promise<GraphPayload> {
  const started = typeof performance !== "undefined" ? performance.now() : 0;
  const db = await getDB();

  const rootRec = await db.nodes.get(root);
  if (!rootRec) {
    const payload = wrapPayload(root, [minimalNode(root)], [], maxDegree);
    logSimulated(root, maxDegree, linkTypes, context, payload, started, "404 (root not in snapshot)");
    return payload;
  }

  // BFS up to maxDegree (mirrors BfsService.runDbBfs).
  const visited = new Set<string>([root]);
  const degreeMap = new Map<string, number>([[root, 0]]);
  let frontier: string[] = [root];
  for (let d = 0; d < maxDegree && frontier.length > 0; d++) {
    const neighbors = await fetchNeighbors(db, frontier, linkTypes);
    const next: string[] = [];
    for (const n of neighbors) {
      if (visited.has(n)) continue;
      visited.add(n);
      next.push(n);
      degreeMap.set(n, d + 1);
    }
    frontier = next;
  }

  // Boundary neighbor counts (mirrors countNeighbors on the last BFS level).
  const neighborCounts = new Map<string, number>();
  const boundary: string[] = [];
  for (const [id, deg] of degreeMap) if (deg === maxDegree) boundary.push(id);
  if (boundary.length > 0) {
    const counts = await countNeighbors(db, boundary, linkTypes);
    for (const [id, c] of counts) neighborCounts.set(id, c);
  }

  // Node records for visited (mirrors buildNodesWithDegree).
  const ids = [...visited];
  const recs = await db.nodes.bulkGet(ids);
  const nodes: CustomerNode[] = [];
  for (let i = 0; i < ids.length; i++) {
    const id = ids[i];
    const r = recs[i];
    const node: CustomerNode = r
      ? {
          id,
          name: r.name ?? id,
          email: r.email,
          avatar: undefined,
          type: r.type ?? "retail",
          tags: r.tags,
          metadata: r.metadata,
          degree: degreeMap.get(id) ?? -1,
        }
      : minimalNode(id);
    const nc = neighborCounts.get(id);
    if (nc != null) node.neighborCount = nc;
    nodes.push(node);
  }

  const links = await fetchLinks(db, visited, linkTypes);

  const degreeDistribution: Record<string, number> = {};
  for (let d = 1; d <= maxDegree; d++) {
    let c = 0;
    for (const deg of degreeMap.values()) if (deg === d) c++;
    if (c > 0) degreeDistribution[String(d)] = c;
  }

  const payload = wrapPayload(root, nodes, links, maxDegree, degreeDistribution);
  logSimulated(root, maxDegree, linkTypes, context, payload, started, "200 (simulated)");
  return payload;
}

// Logs the request/response the real backend would have exchanged for this query.
function logSimulated(
  root: string,
  maxDegree: number,
  linkTypes: Set<string> | undefined,
  context: SimulateContext | undefined,
  payload: GraphPayload,
  started: number,
  status: string
): void {
  if (!debugEnabled) return;
  const req = buildWouldBeRequest(root, maxDegree, linkTypes, context);
  const elapsed = started ? Math.round((performance.now() - started) * 10) / 10 : 0;
  const op = context?.operation ?? "query";
  const meta = payload.meta;
  // eslint-disable-next-line no-console
  console.groupCollapsed(
    `%c[relationship-graph] SIMULATED ${op}%c  ${req.method} ${req.url}  → ${status}  (${meta.totalNodes} nodes / ${meta.totalLinks} links / ${elapsed}ms)`,
    "color:#0ea5e9;font-weight:600",
    "color:#94a3b8"
  );
  // eslint-disable-next-line no-console
  console.log("transport   ", req.transport, "(served from IndexedDB, no network call)");
  // eslint-disable-next-line no-console
  console.log("request  → ", `${req.method} ${req.url}`);
  // eslint-disable-next-line no-console
  console.log("response ← ", {
    rootCustomer: payload.rootCustomer,
    totalNodes: meta.totalNodes,
    totalLinks: meta.totalLinks,
    maxDepth: meta.maxDepth,
    degreeDistribution: meta.degreeDistribution,
    totalReachable: meta.totalReachable,
  });
  // eslint-disable-next-line no-console
  console.log("full payload", payload);
  // eslint-disable-next-line no-console
  console.groupEnd();
}

function minimalNode(id: string): CustomerNode {
  return { id, name: id, type: "retail", metadata: {} };
}

function wrapPayload(
  root: string,
  nodes: CustomerNode[],
  links: RelationshipLink[],
  maxDegree: number,
  degreeDistribution: Record<string, number> = {}
): GraphPayload {
  return {
    version: "1.0",
    generatedAt: new Date().toISOString(),
    rootCustomer: root,
    nodes,
    links,
    meta: {
      totalNodes: nodes.length,
      totalLinks: links.length,
      maxDepth: maxDegree,
      degreeDistribution,
      totalReachable: nodes.length,
    },
  };
}
