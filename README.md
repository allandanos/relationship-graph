# Relationship Graph

A React widget that renders customer relationship graphs supporting tens to thousands of nodes, with 2D and 3D views, degree-of-separation filtering, and dual theme support.

## Demos

| Directory | Framework | Run |
|-----------|-----------|-----|
| [`nextjs-demo/`](./nextjs-demo/) | Next.js + TypeScript | `pnpm dev` |
| [`vite-demo/`](./vite-demo/) | Vite + React + TypeScript | `pnpm dev` |

Both demos share the same core — graphology for graph algorithms, react-force-graph for rendering, and identical component logic.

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
  "type": "authorized-representative",
  "strength": 0.85
}
```

**Relationship types:**
- `personal-relationship` — Between retail individuals
- `authorized-representative` — Commercial → retail
- `authorized-signatory` — Commercial → retail
- `beneficial-owner` — Commercial → retail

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

## Tech Stack

| Layer | Library |
|-------|---------|
| Graph data model | graphology |
| 2D renderer | react-force-graph-2d (Canvas) |
| 3D renderer | react-force-graph-3d (WebGL / Three.js) |
| Framework | Next.js or Vite |
| Styling | CSS custom properties |

## Visual Design

- **Root node** — Cyan (#019ED8) ring
- **Selected node** — White (dark mode) / dark slate (light mode) ring
- **Path + neighbor links** — Colored by relationship type (green, blue, orange, purple)
- **3D nodes** — Transparent crystal balls with avatar sprites inside, always facing camera
- **2D nodes** — Circles with clipped avatar images

## License

MIT
