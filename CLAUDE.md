# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

Two standalone frontend demos of the same relationship graph widget, an IBM ACE middleware layer, and a Spring Boot backend serving graph data from Oracle.

```
nextjs-demo/       # Next.js 16 + React 19 + Tailwind 4
vite-demo/         # Vite + React 19 + plain CSS
ibmace-demo/       # IBM ACE 11.0.0.12 — JavaCompute HTTP proxy (BAR: /api/* → WAS:9080)
springboot-demo/   # Spring Boot 2.7.18 → WAR on IBM WAS 9.0.5 + Oracle 19c
```

Frontend demos are **code copies**, not a shared package. Changes to one must be manually replicated to the other.

**Next.js 16 has breaking changes.** Before editing `nextjs-demo/`, read the guides in `node_modules/next/dist/docs/`.

## Build Commands

**nextjs-demo:**
```bash
cd nextjs-demo && pnpm dev      # dev server
cd nextjs-demo && pnpm build    # production build (tsc + next build)
cd nextjs-demo && npm run lint  # eslint with next/core-web-vitals
```

**vite-demo:**
```bash
cd vite-demo && pnpm dev        # dev server (port 5173)
cd vite-demo && pnpm build      # tsc -b && vite build
cd vite-demo && pnpm preview    # preview production build
```

No test framework is configured in either demo.

**springboot-demo:**
```bash
cd springboot-demo && ./gradlew bootRun -Dspring.profiles.active=local   # local dev (HikariCP → Oracle)
cd springboot-demo && ./gradlew bootWar -x test                           # build WAR
cd springboot-demo && docker compose up                                    # WAS 9.0.5 + Oracle (JNDI)
```

**Full-stack Docker Compose (root):**
```bash
docker compose up --build                   # all services: Oracle + WAS + ACE + frontends
docker compose up --build oracle was ace    # backend + middleware only
docker compose up --build vite-demo ace     # Vite frontend through ACE
docker compose up --build nextjs-demo ace   # Next.js frontend through ACE
```

Frontend services are commented out in `docker-compose.yml` by default — uncomment to enable.

## Architecture

The rendering pipeline spans these layers:

```
sample-data.json
    │
    ▼  useGraphData (fetch + buildGraphologyGraph + computeDegrees)
graphology Graph (single source of truth)
    │
    ▼  useDegreeFilter (filterToDegree → BFS subgraph extraction)
filtered { nodes, links }
    │
    ▼  RelationshipGraph (filteredLinkPairs useMemo → type filter)
    │       │
    │       ▼  useNodeSelection (shortestPathEdgeKeys + getNeighborEdgeKeys)
    │       highlight sets: pathEdgeKeys, neighborEdgeKeys, highlightedNeighbors
    │
    ▼  Graph2D / Graph3D (render from props, never mutate graphData)
```

### Key abstractions

- **graphology `Graph`** — constructed once in `useGraphData`, used by every hook and algorithm (degree computation, subgraph filtering, neighbor traversal, shortest path, search). All graph queries go through graphology's API (`forEachNeighbor`, `forEachEdge`, `getNodeAttributes`).
- **Canonical edge pairs** — edges are identified as `"minId::maxId"` strings via `edgePair()` in `degree-traversal.ts`. Used throughout for highlighting without depending on edge object identity.
- **Visual hiding, not data removal** — relationship type filtering keeps all nodes/links in `graphData` (preventing force simulation restarts) and passes `filteredLinkPairs` to renderers for transparent/dim rendering.
- **`getRelationshipColor(type, theme)`** — single source of truth for relationship type colors. Used by link rendering, filter checkboxes, and tooltips.

### Graph build & interaction state machine

The graph builds incrementally (never the whole network at once). Three pieces of state in `GraphDataContext` drive it, and they are deliberately **not** the same thing:

- **`loadTypes`** → passed to `useGraphData` as `linkTypes` for the *initial* load. Hardcoded to `{ CPT_PERSREL }`, reset on every `rootCustomer` change, and **never mutated otherwise**. So the initial query is always Personal-Relationship, degree-1.
- **`activeTypes`** → the filter checkbox set (`null` = all). This is what the user mutates; `RelationshipGraph` derives `initialized = activeTypes ?? allTypes` from it for rendering/expand.
- **`expandedNodeIds`** → nodes the user has expanded (children fetched + visible).

Interaction → fetch behavior (`RelationshipGraph.tsx` + `useGraphData.ts`):

| Action | Handler | `linkTypes` sent | Fetch? |
|---|---|---|---|
| Initial load / root change | `useGraphData` effect on `[rootCustomer, linkTypesKey, mode]` | `loadTypes` = `{ CPT_PERSREL }` | Yes, `maxDegree=1` |
| Filter **ON** | incremental effect — diffs `initialized` vs `prevInitializedRef` → `addedTypes` | `addedTypes` (the new type only) | Yes — `expandNode(root, addedTypes)` **plus** `expandNode(eachExpandedNode, addedTypes)` (iterates root + all expanded nodes) |
| Filter **OFF** | same effect, `addedTypes` empty → early return | — | **No** — `filteredLinkPairs` recomputes and dims the type's links; data stays in the graph |
| Expand node (badge) | `handleBadgeClick` not-expanded branch | full `initialized` set | Yes, `maxDegree=1`; `fetchedNodeIdsRef` guard fetches a node **once** |
| Show more (+N) | `handleBadgeClick` overflow branch | — | **No** — `nodeSiblingPages++` reveals next `MAX_SIBLINGS` (20) |
| Collapse | `handleBadgeClick` no-overflow branch | — | **No** — removes node + descendants from `expandedNodeIds`; data retained, visibility only |

**"+N" indicator** (`overflowCounts` memo): unexpanded visible node → `neighborCount` attr (backend/snapshot hint) minus visible neighbors; expanded/root node → fetched `childrenOf` count minus `pages × 20`. Badge click expands → then pages → then collapses (root only ever pages).

**Expand = merge, never replace.** `useGraphData.expandNode` calls the live backend (or `simulateGraph` in standalone) with the node as root, `maxDegree=1`, and **merges** the result into the existing graphology graph: `addNode`/`addUndirectedEdge` skip duplicates, and an existing node gets its `neighborCount` overwritten via `mergeNodeAttributes` to reflect the latest query's scope (the full active set on expand, or just the added type(s) on filter-on). Collapse/filter-off never mutate the graph — only `expandedNodeIds`, `nodeSiblingPages`, and `filteredLinkPairs` (a Set of allowed `"min::max"` pairs) change, which is why the force simulation never restarts on those interactions.

**Standalone parity:** when `API_URL` is empty, `simulateGraph` (`src/lib/staticGraph.ts`) replaces the network — the HUB_0500 snapshot is persisted in IndexedDB (Dexie) and the same BFS/neighbor-count/link-build queries run against it. Every standalone query logs the would-be backend request/response as a collapsed `[SIMULATED …]` console group (toggle with `window.rgDebug(bool)`).

### Framework-specific differences

| | Next.js | Vite |
|---|---|---|
| Lazy loading | `next/dynamic({ ssr: false })` | `React.lazy` + `Suspense` |
| Avatar proxy | API route `src/app/api/avatar/route.ts` | Inline bypass in `vite.config.ts` |
| Entry | App Router (`src/app/page.tsx`) | `src/main.tsx` with `createRoot` |
| Styling | Tailwind 4 (`globals.css`) | Plain CSS (`index.css`) |

### springboot-demo Architecture

```
Oracle 19c (Docker)
    │
    ▼  WAS 9.0.5 JNDI DataSource (jdbc/CustomCore)
    │     implementationClass: oracle.jdbc.pool.OracleConnectionPoolDataSource
    │     propertySet: URL, user, password (WAS-managed pool)
    │
    ▼  JndiDataSourceConfig (@Profile("!local"), direct JndiTemplate lookup)
    │
    ▼  Spring Boot 2.7.18 (WAR deployed to WAS)
    │     Liquibase migrations, JPA repositories
    │
    ▼  GraphController → GraphService → SSE streaming
          /api/graph/stream?rootCustomer=cust_001&maxDegree=1
```

### ibmace-demo Architecture

IBM ACE (App Connect Enterprise) 11.0.0.12 acts as an HTTP proxy between frontends and WAS. A JavaCompute node in the message flow forwards `/api/*` requests to `http://was:9080` using Java's `HttpURLConnection`. The ACE 11 dev image only provides WSInput/WSReply (SOAP) nodes and JavaCompute — HTTPInput/HTTPReply/HTTPRequest nodes are not available.

```
Browser → nginx (vite-demo :3000)  ──→ ACE (:7800) ──→ WAS (:9080) ──→ Oracle (:1521)
         node (nextjs-demo :3001) ─┘   WSInput → JavaCompute → WSReply
```

**Message flow:** `WSInput` (listens on `/api/*`) → `JavaCompute` (reads `X-Original-HTTP-Command` and `X-Query-String` from `HTTPInputHeader`, makes outbound HTTP to `was:9080`) → `WSReply` (sends response body as BLOB).

**Known limitation:** WSReply returns `Content-Type: text/xml` instead of `text/event-stream`. The nginx proxy overrides this to `text/event-stream` for EventSource compatibility. The full SSE stream is buffered before responding (not true streaming), but data arrives in ~100ms for typical queries.

BAR file is built at Docker build time using ACE 11's embedded JDK (`/opt/ibm/ace-11/common/jdk/bin/javac`) for compilation. The compiled class is packaged both in the project structure (`GraphProxy_JavaCompute/classes/`) and as a JAR at the application root for classloader visibility. ACE image requires `--platform=linux/amd64` on ARM Macs.

```
ibmace-demo/
  Dockerfile              # Multi-stage: compile Java + package BAR → ACE server
  server.conf.yaml        # Port 7800
  workspace/GraphProxy/
    .project              # Eclipse natures: applicationNature, messageBrokerProjectNature
    application.descriptor
    GraphProxy.msgflow    # WSInput → JavaCompute → WSReply
    GraphProxy_JavaCompute.java  # Java HttpURLConnection proxy to was:9080
```

#### Frontend Docker builds

| Frontend | Builder | Runtime | API proxy target |
|----------|---------|---------|-----------------|
| vite-demo | `node:22-alpine` | `nginx:alpine` | nginx `proxy_pass` → `ace:7800` |
| nextjs-demo | `node:22-alpine` | `node:22-alpine` (standalone) | `next.config.ts` rewrites → `BACKEND_URL` env var |

Both require `--config.allow-build=esbuild` (vite-demo) or `--config.allow-build=esbuild,sharp` (nextjs-demo) for pnpm 11.

#### DataSource profiles

| Profile | Config | Pool |
|---------|--------|------|
| Default (WAS) | `application.yml` → `jndi-name: jdbc/CustomCore` | WAS-managed |
| `local` | `application-local.yml` → `url`/`username`/`password` | HikariCP |

`JndiDataSourceConfig` uses `@Profile("!local")` + `JndiTemplate` for direct JNDI lookup (no `java:comp/env/` prefix, no web.xml). Local profile excludes `JndiDataSourceAutoConfiguration`.

#### WAS deployment pipeline

```
Dockerfile.was (multi-stage)
  Stage 1: gradle:8.5-jdk8 → bootWar + extract ojdbc8.jar
  Stage 2: websphere-traditional:9.0.5.24-ubi8
    → configure_jndi.py (wsadmin offline: JDBC Provider + JAAS + DataSource)
    → deploy_app.py (wsadmin offline: install WAR)
    → start_server.sh
```

`configure_jndi.py` reads `WAS_DB_URL`, `WAS_DB_USER`, `WAS_DB_PASSWORD` from environment. Creates `J2EEResourcePropertySet` explicitly (required in offline wsadmin mode to avoid DataSourceBinder NPE).

#### Admin Management

**IBM WAS Admin Console:**
- URL: `https://localhost:9043/ibm/console`
- Username: `wsadmin` (image default)
- Password: `W5admin!` (set in `Dockerfile.was` via `/tmp/PASSWORD`)
- Used for: viewing DataSources, deployed applications, JVM logs, server status

**IBM ACE:**
- Runtime server only — admin web console and REST API (port 7600) are not exposed
- Server name: `ACESERVER` (set via `ACE_SERVER_NAME` env var)
- To enable admin, expose port 7600 and add `admin` configuration to `server.conf.yaml`

#### Key files

| File | Purpose |
|------|---------|
| `config/JndiDataSourceConfig.java` | WAS-only JNDI lookup (no web.xml) |
| `application.yml` | Default: JNDI `jdbc/CustomCore` |
| `application-local.yml` | Local dev: direct Oracle connection |
| `configure_jndi.py` | wsadmin: create WAS DataSource |
| `deploy_app.py` | wsadmin: install WAR |
| `was-entrypoint.sh` | Runs JNDI config → deploy → start server |
| `Dockerfile.was` | Multi-stage build (WAR + ojdbc8) |
| `springboot-demo/docker-compose.yml` | Backend only: Oracle + WAS |
| `docker-compose.yml` (root) | Full stack: Oracle + WAS + ACE + frontends |

## Conventions

- **`@/*` path alias** maps to `./src/*` in both demos (configured in tsconfig.json / vite.config.ts)
- **`"use client"`** is on all component/hook files (required by Next.js, inert in Vite)
- **No `node_modules` import references** — `react-force-graph-2d` and `react-force-graph-3d` are imported directly, not via the umbrella `react-force-graph` package
- **Inline styles** — all UI components use React inline `style` objects, not CSS classes (except `globals.css` for body/reset/range inputs)
- **Theme-aware colors** — dual-theme color values are always parameterized through `graph-styles.ts` helpers, never hardcoded inline (except root node cyan `#019ED8` which is constant across themes)

## Sample Data

`public/sample-data.json` — 212 nodes, 239 links, 5 degrees of separation. Retail nodes use `randomuser.me` portraits via `/api/avatar?url=` proxy. Commercial nodes use `ui-avatars.com` for logo-style initials, also proxied.

Relationship types are directional: `CPT_PERSREL` connects retail↔retail; `CPT_AUTHREP`, `CPT_AUTHSIG`, `CPT_BENOWNER` connect commercial↔retail.
