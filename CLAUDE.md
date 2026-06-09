# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

Two standalone frontend demos of the same relationship graph widget, plus a Spring Boot backend serving graph data from Oracle.

```
nextjs-demo/       # Next.js 16 + React 19 + Tailwind 4
vite-demo/         # Vite + React 19 + plain CSS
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
| `docker-compose.yml` | Oracle + WAS containers |

## Conventions

- **`@/*` path alias** maps to `./src/*` in both demos (configured in tsconfig.json / vite.config.ts)
- **`"use client"`** is on all component/hook files (required by Next.js, inert in Vite)
- **No `node_modules` import references** — `react-force-graph-2d` and `react-force-graph-3d` are imported directly, not via the umbrella `react-force-graph` package
- **Inline styles** — all UI components use React inline `style` objects, not CSS classes (except `globals.css` for body/reset/range inputs)
- **Theme-aware colors** — dual-theme color values are always parameterized through `graph-styles.ts` helpers, never hardcoded inline (except root node cyan `#019ED8` which is constant across themes)

## Sample Data

`public/sample-data.json` — 212 nodes, 239 links, 5 degrees of separation. Retail nodes use `randomuser.me` portraits via `/api/avatar?url=` proxy. Commercial nodes use `ui-avatars.com` for logo-style initials, also proxied.

Relationship types are directional: `CPT_PERSREL` connects retail↔retail; `CPT_AUTHREP`, `CPT_AUTHSIG`, `CPT_BENOWNER` connect commercial↔retail.
