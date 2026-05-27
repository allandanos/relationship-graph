# Relationship Graph — Vite Demo

A React widget that renders customer relationship graphs with 2D and 3D views, built with Vite.

## Setup

```bash
pnpm install
pnpm dev
```

Open [http://localhost:5173](http://localhost:5173).

## Build

```bash
pnpm build
pnpm preview
```

## Features

- **2D / 3D toggle** — Canvas-based 2D and WebGL-based 3D views
- **Degree of separation filter** — Show relationships from 1st to 5th degree
- **Relationship type filter** — Filter by Personal Relationship, Authorized Representative, Authorized Signatory, Beneficial Owner
- **Light / dark theme** — Persisted to localStorage
- **Node selection** — Click a node to see shortest path from root and direct connections highlighted with relationship type colors
- **Avatar support** — Retail nodes show portraits, commercial nodes show logo-style initials
- **3D crystal balls** — Transparent spheres with avatars inside, always facing the camera
- **Search** — Find customers by name
- **Labels toggle** — Show/hide node names
- **Tooltip** — Hover to see relationship details

## Architecture

```
graphology (graph data model + BFS algorithms)
    │
    ▼
react-force-graph-2d / react-force-graph-3d (rendering)
    │
    ▼
React components (UI controls, detail panels, tooltips)
```

## Avatar Proxy

The Vite dev server proxies `/api/avatar?url=` requests to fetch external images with CORS headers. This is configured in `vite.config.ts`.

## Project Structure

```
src/
├── main.tsx                          # App entry point
├── index.css                         # Global styles
├── components/graph/
│   ├── RelationshipGraph.tsx         # Main orchestrator
│   ├── Graph2D.tsx                   # 2D force graph (Canvas)
│   ├── Graph3D.tsx                   # 3D force graph (WebGL)
│   ├── GraphControls.tsx             # Sidebar controls
│   └── NodeDetail.tsx                # Selected node detail panel
├── hooks/
│   ├── useGraphData.ts              # Load JSON → graphology instance
│   ├── useDegreeFilter.ts           # BFS degree-of-separation filter
│   ├── useGraphSearch.ts            # Fuzzy search across nodes
│   ├── useNodeSelection.ts          # Selection + neighbor highlighting
│   └── useTheme.ts                  # Light/dark theme with persistence
├── lib/
│   ├── graph-builder.ts             # graphology construction
│   ├── degree-traversal.ts          # BFS, shortest path, neighbor queries
│   └── graph-styles.ts              # Colors, sizes, theme-aware helpers
└── types/
    └── graph.ts                     # TypeScript interfaces
```
