# Relationship Graph

A React widget that renders customer relationship graphs supporting tens to thousands of nodes, with 2D and 3D views, degree-of-separation filtering, and dual theme support.

## Demos

| Directory | Framework | Run |
|-----------|-----------|-----|
| [`nextjs-demo/`](./nextjs-demo/) | Next.js + TypeScript | `pnpm dev` |
| [`vite-demo/`](./vite-demo/) | Vite + React + TypeScript | `pnpm dev` |
| [`ibmace-demo/`](./ibmace-demo/) | IBM ACE 12.0 — HTTP passthrough | `docker compose up --build ace` |
| [`springboot-demo/`](./springboot-demo/) | Spring Boot 2.7 + Oracle + WAS 9.0.5 | `docker compose up` |

Frontend demos share the same core — graphology for graph algorithms, react-force-graph for rendering, and identical component logic. IBM ACE acts as an HTTP passthrough middleware between frontends and the Spring Boot backend. The backend serves graph data as SSE streams from Oracle, deployed to IBM WAS via JNDI DataSource.

## Features

- **2D / 3D views** — Canvas-based 2D and WebGL-based 3D with crystal ball nodes
- **Degree of separation** — Filter from 1st to 5th degree via BFS from root customer
- **Relationship type filter** — Personal Relationship, Authorized Representative, Authorized Signatory, Beneficial Owner
- **Light / dark theme** — Toggle with localStorage persistence
- **Path highlighting** — Click a node to see the shortest path from root and direct connections, colored by relationship type
- **Avatar support** — Portraits for retail nodes, logo-style initials for commercial nodes
- **Search** — Find customers by name across the graph
- **Labels toggle** — Show or hide node names
- **Tooltips** — Hover to see relationship details, filtered to visible connections

## JSON Payload Schema

### Nodes (Customers)

```json
{
  "id": "cust_001",
  "name": "Alexandra Chen",
  "email": "alex.chen@example.com",
  "avatar": "/api/avatar?url=...",
  "type": "retail",
  "tags": ["vip", "decision-maker"],
  "metadata": {
    "company": "Acme Corp",
    "title": "CTO",
    "location": "San Francisco",
    "joinedAt": "2024-01-15"
  }
}
```

**Customer types:** `retail` (individual) | `commercial` (corporate)

### Links (Relationships)

```json
{
  "source": "cust_001",
  "target": "cust_002",
  "type": "CPT_AUTHREP",
  "strength": 0.85
}
```

**Relationship types:**
- `CPT_PERSREL` — Between retail individuals
- `CPT_AUTHREP` — Commercial → retail
- `CPT_AUTHSIG` — Commercial → retail
- `CPT_BENOWNER` — Commercial → retail

### Top-level Envelope

```json
{
  "version": "1.0",
  "rootCustomer": "cust_001",
  "nodes": [],
  "links": [],
  "meta": {
    "totalNodes": 212,
    "totalLinks": 239,
    "maxDepth": 5,
    "degreeDistribution": { "1": 23, "2": 89, "3": 68, "4": 22, "5": 10 }
  }
}
```

## Graph Build & Interaction Logic

The graph builds up **incrementally** — it never loads the whole network at once. The first load fetches only the root's immediate (degree-1) neighbors for one relationship type; deeper levels and other types are pulled in as you interact. This logic is identical whether you run against the live backend (SSE/REST) or the standalone IndexedDB simulator.

### State that drives it

- **`activeTypes`** — the relationship types currently checked in the filter UI (the checkbox state).
- **`loadTypes`** — the types used for the *initial* load. It is always `{ CPT_PERSREL }` (reset on every root change) and never grows — additional types are layered in via expand merges, not by re-running the initial query.
- **`expandedNodeIds`** — the set of nodes the user has expanded (their children are fetched and visible).

### Initial load

- Query: `linkTypes={ CPT_PERSREL }`, `maxDegree=1`.
- Returns the root + its degree-1 Personal-Relationship neighbors. Each neighbor carries a `neighborCount` hint (how many more neighbors it has) so the UI can show a "+N" expand badge without pre-fetching deeper levels.

### Toggle a filter type ON (e.g. add *Beneficial Owner*)

- An incremental effect computes `addedTypes` = the types **newly** checked (the diff vs. the previous active set).
- It issues a degree-1 fetch for **only `addedTypes`** — once for the **root**, then once for **every currently-expanded node**:
  - `expandNode(root, addedTypes)`
  - `expandNode(expandedNode, addedTypes)` … for each expanded node
- Each result is **merged** into the existing graph (duplicate nodes/edges skipped). So yes — toggling a type on iterates a fetch over the root plus all expanded nodes, scoped to the newly-added type only.

### Toggle a filter type OFF

- **No fetch.** The incremental effect detects no newly-added types and returns early.
- Links of the unchecked type are **visually hidden** (rendered dim/transparent via `filteredLinkPairs`) — the underlying nodes/edges stay in the graph. This keeps the force simulation stable and makes re-toggling instant.

### Click a node's badge → Expand

- Fires `expandNode(node, activeTypes)` — i.e. `linkTypes` = the **full currently-active set** (all checked types), `maxDegree=1`.
- That node's degree-1 neighbors (for all active types) are fetched and merged in. A node is fetched at most once (a guard prevents duplicate fetches).
- **"+N" indicator behavior:**
  - *Before expand:* `+N` = the node's `neighborCount` hint minus its already-visible neighbors (signals "expandable").
  - *After expand:* `+N` = its fetched children count minus the 20-per-page cap (paging).
  - When all children are paged through (`+N` reaches 0), the next badge click **collapses** instead.

### Click "+N" → Show more

- Reveals the next 20 children (increments a page counter). **No fetch** — the children are already in the graph; only visibility changes.

### Click → Collapse

- Only available once a node's overflow is exhausted. Removes the node (and its descendants, and their page counters) from the expanded set.
- **No fetch, no data removal** — descendants simply become invisible. The graph data is retained so re-expanding is instant. The root can never be collapsed (only paged).

### Quick reference

| Action | `linkTypes` passed | Fetches? | Iterates over expanded nodes? |
|---|---|---|---|
| Initial load | `{ CPT_PERSREL }` | Yes (`maxDegree=1`) | — |
| Filter ON | `addedTypes` (diff only) | Yes, per node | Root + all expanded |
| Filter OFF | — | No (visual hide) | — |
| Expand node | full `activeTypes` | Yes (once per node) | — |
| Show more (+N) | — | No (page reveal) | — |
| Collapse | — | No (visibility only) | — |

> Clicking a node **body** (not the badge) only *selects* it — highlights the shortest path from root and its direct neighbors. It does not fetch or expand.

## Tech Stack

### Frontend

| Layer | Library |
|-------|---------|
| Graph data model | graphology |
| 2D renderer | react-force-graph-2d (Canvas) |
| 3D renderer | react-force-graph-3d (WebGL / Three.js) |
| Framework | Next.js or Vite |
| Styling | CSS custom properties |

### Backend (`springboot-demo/`)

| Layer | Technology |
|-------|-----------|
| Runtime | Spring Boot 2.7.18 (WAR on IBM WAS 9.0.5) |
| Database | Oracle 19c (Docker) |
| Connection pooling | WAS-managed JNDI DataSource (`jdbc/CustomCore`) |
| Schema migration | Liquibase |
| Streaming | Server-Sent Events (SSE) |
| Local dev | HikariCP via `application-local.yml` |

```bash
cd springboot-demo

# Local dev (direct Oracle connection, HikariCP)
./gradlew bootRun -Dspring.profiles.active=local

# Docker (WAS + Oracle, JNDI)
docker compose up
```

### Middleware (`ibmace-demo/`)

| Layer | Technology |
|-------|-----------|
| Runtime | IBM ACE 12.0 (App Connect Enterprise) |
| Message flow | HTTP passthrough: `/api/*` → WAS `:9080` |
| Packaging | BAR file built from `workspace/GraphProxy/` at Docker build time |

```bash
# Part of full-stack compose (root)
docker compose up --build ace
```

## Admin Management

### IBM WAS Admin Console

| | |
|---|---|
| **URL** | `https://localhost:9043/ibm/console` |
| **Username** | `wsadmin` |
| **Password** | `W5admin!` |

Use the admin console to view DataSources (`jdbc/CustomCore`), deployed applications, JVM logs, and server status.

The WAS container is configured via wsadmin scripts in offline mode (`-conntype NONE`):
- `configure_jndi.py` — creates JDBC Provider, JAAS auth alias, and DataSource
- `deploy_app.py` — installs or updates the WAR application

### IBM ACE

The ACE container runs as a runtime server only — the admin web console and REST management API (port 7600) are not exposed by default. The server name is `ACESERVER`.

To enable ACE admin access, expose port 7600 in `docker-compose.yml` and add `admin` configuration to `ibmace-demo/server.conf.yaml`.

## Visual Design

- **Root node** — Cyan (#019ED8) ring
- **Selected node** — White (dark mode) / dark slate (light mode) ring
- **Path + neighbor links** — Colored by relationship type (green, blue, orange, purple)
- **3D nodes** — Transparent crystal balls with avatar sprites inside, always facing camera
- **2D nodes** — Circles with clipped avatar images

## License

MIT
