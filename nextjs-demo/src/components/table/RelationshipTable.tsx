"use client";

import { useState, useMemo, useCallback } from "react";
import Link from "next/link";
import type {
  CustomerNode,
  CustomerType,
  ThemeMode,
} from "@/types/graph";
import { useGraphDataContext } from "@/context/GraphDataContext";
import { useTheme } from "@/hooks/useTheme";
import { useRelationshipConfig } from "@/hooks/useRelationshipConfig";
import { useBreakpoint } from "@/hooks/useBreakpoint";
import { useIsTouchDevice } from "@/hooks/useIsTouchDevice";
import {
  computeAllPaths,
  reconstructPath,
  getNeighbors,
} from "@/lib/degree-traversal";
import CustomerCard from "./CustomerCard";
import GraphNav from "../graph/GraphNav";

const PAGE_SIZES = [25, 50, 100];

type SortKey = "degree" | "name" | "type";
type SortDir = "asc" | "desc";

interface TableRow {
  nodeId: string;
  name: string;
  type: CustomerType;
  degree: number;
  pathNames: string[];
  pathTypes: string[];
  node: CustomerNode;
}

export default function RelationshipTable() {
  const { rootCustomer, payload, graph, degrees, getNodeDegree, loading, error } =
    useGraphDataContext();
  const { theme, toggleTheme } = useTheme();
  const config = useRelationshipConfig();
  const { isMobile } = useBreakpoint();
  const isTouch = useIsTouchDevice();

  const { allTypes, getColor, getLabel, resolveFilterType } = config;

  const [viewDegree, setViewDegree] = useState(99);
  const [activeTypes, setActiveTypes] = useState<Set<string>>(() => new Set());
  const [searchQuery, setSearchQuery] = useState("");
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(25);
  const [sortKey, setSortKey] = useState<SortKey>("degree");
  const [sortDir, setSortDir] = useState<SortDir>("asc");
  const [selectedNode, setSelectedNode] = useState<CustomerNode | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);

  const initialized = useMemo(() => {
    if (allTypes.length > 0 && activeTypes.size === 0) {
      return new Set(allTypes);
    }
    return activeTypes;
  }, [allTypes, activeTypes]);

  const isDark = theme === "dark";

  const allPaths = useMemo(() => {
    if (!graph || !payload || !graph.hasNode(payload.rootCustomer)) return null;
    return computeAllPaths(graph, payload.rootCustomer, 99);
  }, [graph, payload]);

  const maxLoadedDegree = useMemo(() => {
    if (!allPaths) return 1;
    let max = 1;
    for (const [, d] of allPaths.degrees) {
      if (d > max) max = d;
    }
    return max;
  }, [allPaths]);

  const rows: TableRow[] = useMemo(() => {
    if (!graph || !payload || !allPaths) return [];

    const rootId = payload.rootCustomer;
    const result: TableRow[] = [];

    for (const [nodeId, degree] of allPaths.degrees) {
      if (degree === 0) continue;
      if (degree > viewDegree) continue;

      const path = reconstructPath(nodeId, allPaths, graph, rootId);
      const lastEdgeType = path.edgeTypes[path.edgeTypes.length - 1];
      if (lastEdgeType && !initialized.has(resolveFilterType(lastEdgeType))) continue;

      const attrs = graph.getNodeAttributes(nodeId);
      const node: CustomerNode = {
        id: nodeId,
        name: attrs.name ?? nodeId,
        email: attrs.email,
        avatar: attrs.avatar,
        type: attrs.type ?? "retail",
        tags: attrs.tags,
        metadata: attrs.metadata,
      };

      result.push({
        nodeId,
        name: node.name,
        type: node.type,
        degree,
        pathNames: path.nodeNames,
        pathTypes: path.edgeTypes,
        node,
      });
    }

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      return result.filter(
        (r) =>
          r.name.toLowerCase().includes(q) ||
          r.nodeId.toLowerCase().includes(q)
      );
    }

    return result;
  }, [graph, payload, allPaths, viewDegree, initialized, searchQuery]);

  const sortedRows = useMemo(() => {
    const sorted = [...rows];
    sorted.sort((a, b) => {
      let cmp = 0;
      if (sortKey === "degree") cmp = a.degree - b.degree;
      else if (sortKey === "name") cmp = a.name.localeCompare(b.name);
      else if (sortKey === "type") cmp = a.type.localeCompare(b.type);
      return sortDir === "asc" ? cmp : -cmp;
    });
    return sorted;
  }, [rows, sortKey, sortDir]);

  const totalPages = Math.ceil(sortedRows.length / pageSize);
  const pageRows = sortedRows.slice(page * pageSize, (page + 1) * pageSize);

  const handleSort = useCallback(
    (key: SortKey) => {
      if (sortKey === key) {
        setSortDir((d) => (d === "asc" ? "desc" : "asc"));
      } else {
        setSortKey(key);
        setSortDir("asc");
      }
      setPage(0);
    },
    [sortKey]
  );

  const handleRowClick = useCallback((row: TableRow) => {
    setSelectedNode(row.node);
  }, []);

  const rootName = useMemo(() => {
    if (!graph || !payload || !graph.hasNode(payload.rootCustomer)) return "";
    const attrs = graph.getNodeAttributes(payload.rootCustomer);
    return attrs.name ?? payload.rootCustomer;
  }, [graph, payload]);

  if (loading) {
    return (
      <div
        style={{
          width: "100%",
          height: "100vh",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: isDark ? "#0f172a" : "#faf9f6",
          color: isDark ? "#e2e8f0" : "#1e293b",
          fontFamily: "Inter, system-ui, sans-serif",
        }}
      >
        Loading table data...
      </div>
    );
  }

  if (error) {
    return (
      <div
        style={{
          width: "100%",
          height: "100vh",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: isDark ? "#0f172a" : "#faf9f6",
          color: isDark ? "#f87171" : "#dc2626",
          fontFamily: "Inter, system-ui, sans-serif",
        }}
      >
        Failed to load data: {error}
      </div>
    );
  }

  return (
    <div
      style={{
        minHeight: "100vh",
        background: isDark ? "#0f172a" : "#faf9f6",
        fontFamily: "Inter, system-ui, sans-serif",
        color: isDark ? "#e2e8f0" : "#1e293b",
        display: "flex",
        flexDirection: "column",
      }}
    >
      {/* Floating nav — top right */}
      <GraphNav active="table" />

      {/* Mobile: burger + theme buttons + left drawer */}
      {isMobile && (
        <>
          {drawerOpen && (
            <div
              onClick={() => setDrawerOpen(false)}
              style={{
                position: "fixed",
                inset: 0,
                background: "rgba(0,0,0,0.4)",
                zIndex: 9,
              }}
            />
          )}
          {drawerOpen && (
            <div
              style={{
                position: "fixed",
                top: 0,
                left: 0,
                bottom: 0,
                width: "85%",
                maxWidth: 320,
                zIndex: 10,
                display: "flex",
                flexDirection: "column",
                gap: 12,
                padding: 16,
                overflowY: "auto",
                background: isDark
                  ? "rgba(15,23,42,0.97)"
                  : "rgba(255,255,255,0.97)",
                backdropFilter: "blur(12px)",
                borderRight: `1px solid ${isDark ? "rgba(148,163,184,0.2)" : "rgba(0,0,0,0.1)"}`,
              }}
            >
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  marginBottom: 4,
                }}
              >
                <span
                  style={{
                    fontSize: 14,
                    fontWeight: 600,
                    color: isDark ? "#f1f5f9" : "#0f172a",
                  }}
                >
                  Filters
                </span>
                <button
                  onClick={() => setDrawerOpen(false)}
                  style={{
                    background: isDark
                      ? "rgba(148,163,184,0.1)"
                      : "rgba(0,0,0,0.05)",
                    border: "none",
                    color: isDark ? "#94a3b8" : "#64748b",
                    cursor: "pointer",
                    fontSize: 16,
                    width: 36,
                    height: 36,
                    borderRadius: 8,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  ×
                </button>
              </div>

              {/* Search */}
              <input
                type="text"
                placeholder="Search customers..."
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setPage(0);
                }}
                style={{
                  width: "100%",
                  padding: "12px 12px",
                  borderRadius: 8,
                  border: `1px solid ${isDark ? "rgba(148,163,184,0.2)" : "rgba(0,0,0,0.1)"}`,
                  background: isDark
                    ? "rgba(30,41,59,0.9)"
                    : "rgba(255,255,255,0.9)",
                  color: isDark ? "#e2e8f0" : "#1e293b",
                  fontSize: 16,
                  outline: "none",
                  backdropFilter: "blur(8px)",
                }}
              />

              {/* Degree slider */}
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 8,
                  padding: "10px 14px",
                  borderRadius: 8,
                  border: `1px solid ${isDark ? "rgba(148,163,184,0.2)" : "rgba(0,0,0,0.1)"}`,
                  background: isDark
                    ? "rgba(30,41,59,0.9)"
                    : "rgba(255,255,255,0.9)",
                }}
              >
                <span
                  style={{
                    fontSize: 12,
                    fontWeight: 600,
                    color: isDark ? "#94a3b8" : "#64748b",
                    textTransform: "uppercase",
                    letterSpacing: "0.5px",
                    whiteSpace: "nowrap",
                  }}
                >
                  Degree
                </span>
                <input
                  type="range"
                  min={1}
                  max={maxLoadedDegree}
                  value={Math.min(viewDegree, maxLoadedDegree)}
                  onChange={(e) => {
                    setViewDegree(Number(e.target.value));
                    setPage(0);
                  }}
                  style={{ width: 80, accentColor: "#019ED8" }}
                />
                <span
                  style={{
                    fontSize: 16,
                    fontWeight: 700,
                    color: "#019ED8",
                    minWidth: 16,
                    textAlign: "center",
                  }}
                >
                  {Math.min(viewDegree, maxLoadedDegree)}
                </span>
              </div>

              {/* Type filter */}
              <div
                style={{
                  padding: "10px 14px",
                  borderRadius: 8,
                  border: `1px solid ${isDark ? "rgba(148,163,184,0.2)" : "rgba(0,0,0,0.1)"}`,
                  background: isDark
                    ? "rgba(30,41,59,0.9)"
                    : "rgba(255,255,255,0.9)",
                }}
              >
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    marginBottom: 8,
                  }}
                >
                  <span
                    style={{
                      fontSize: 11,
                      fontWeight: 600,
                      color: isDark ? "#94a3b8" : "#64748b",
                      textTransform: "uppercase",
                      letterSpacing: "0.5px",
                    }}
                  >
                    Relationship Types
                  </span>
                  <button
                    onClick={() => {
                      const allSelected = initialized.size === allTypes.length;
                      setActiveTypes(allSelected ? new Set() : new Set(allTypes));
                      setPage(0);
                    }}
                    style={{
                      fontSize: 11,
                      fontWeight: 500,
                      color: isDark ? "#60a5fa" : "#3b82f6",
                      background: "none",
                      border: "none",
                      cursor: "pointer",
                      padding: 0,
                    }}
                  >
                    {initialized.size === allTypes.length ? "Clear all" : "Select all"}
                  </button>
                </div>
                <div
                  style={{
                    display: "flex",
                    flexWrap: "wrap",
                    gap: 4,
                  }}
                >
                  {allTypes.map((type) => {
                    const isActive = initialized.has(type);
                    return (
                      <button
                        key={type}
                        onClick={() => {
                          const next = new Set(initialized);
                          if (next.has(type)) next.delete(type);
                          else next.add(type);
                          setActiveTypes(next);
                          setPage(0);
                        }}
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: 5,
                          padding: "6px 10px",
                          borderRadius: 6,
                          border: `1px solid ${
                            isActive
                              ? getColor(type, theme)
                              : isDark
                                ? "rgba(148,163,184,0.15)"
                                : "rgba(0,0,0,0.08)"
                          }`,
                          background: isActive
                            ? isDark
                              ? `${getColor(type, theme)}22`
                              : `${getColor(type, theme)}18`
                            : "transparent",
                          cursor: "pointer",
                          fontWeight: isActive ? 500 : 400,
                          color: isActive
                            ? isDark
                              ? "#e2e8f0"
                              : "#1e293b"
                            : isDark
                              ? "#64748b"
                              : "#94a3b8",
                          transition: "all 0.15s ease",
                        }}
                      >
                        <div
                          style={{
                            width: 12,
                            height: 12,
                            borderRadius: 3,
                            border: isActive
                              ? "none"
                              : `1.5px solid ${isDark ? "rgba(148,163,184,0.3)" : "rgba(0,0,0,0.15)"}`,
                            background: isActive ? getColor(type, theme) : "transparent",
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                            flexShrink: 0,
                          }}
                        >
                          {isActive && (
                            <svg width="8" height="8" viewBox="0 0 12 12" fill="none">
                              <path d="M2 6L5 9L10 3" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                            </svg>
                          )}
                        </div>
                        <span style={{ fontSize: 12 }}>
                          {getLabel(type)}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div
                style={{
                  fontSize: 11,
                  color: isDark ? "#64748b" : "#94a3b8",
                  paddingLeft: 4,
                }}
              >
                {sortedRows.length} customers
              </div>
            </div>
          )}

          {/* Mobile floating buttons — top left */}
          <div
            style={{
              position: "fixed",
              top: 16,
              left: 16,
              zIndex: 10,
              display: "flex",
              gap: 8,
            }}
          >
            <button
              onClick={() => setDrawerOpen(!drawerOpen)}
              style={{
                width: 44,
                height: 44,
                borderRadius: 10,
                border: `1px solid ${isDark ? "rgba(148,163,184,0.2)" : "rgba(0,0,0,0.1)"}`,
                background: isDark
                  ? "rgba(30,41,59,0.9)"
                  : "rgba(255,255,255,0.9)",
                backdropFilter: "blur(8px)",
                color: isDark ? "#e2e8f0" : "#1e293b",
                cursor: "pointer",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: 20,
              }}
            >
              {drawerOpen ? "×" : "☰"}
            </button>
            <button
              onClick={toggleTheme}
              style={{
                width: 44,
                height: 44,
                borderRadius: 10,
                border: `1px solid ${isDark ? "rgba(148,163,184,0.2)" : "rgba(0,0,0,0.1)"}`,
                background: isDark
                  ? "rgba(30,41,59,0.9)"
                  : "rgba(255,255,255,0.9)",
                backdropFilter: "blur(8px)",
                color: isDark ? "#fbbf24" : "#1e293b",
                cursor: "pointer",
                fontSize: 18,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
              title={`Switch to ${isDark ? "light" : "dark"} mode`}
            >
              {isDark ? "☀" : "☽"}
            </button>
          </div>
        </>
      )}

      {/* Desktop: flat horizontal toolbar */}
      {!isMobile && (
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 16,
            padding: "12px 24px",
            borderBottom: `1px solid ${isDark ? "rgba(148,163,184,0.1)" : "rgba(0,0,0,0.06)"}`,
            background: isDark
              ? "rgba(15,23,42,0.6)"
              : "rgba(255,255,255,0.6)",
            flexWrap: "wrap",
          }}
        >

          {/* Theme toggle */}
          <button
            onClick={toggleTheme}
            style={{
              width: 36,
              height: 36,
              borderRadius: 8,
              border: `1px solid ${isDark ? "rgba(148,163,184,0.2)" : "rgba(0,0,0,0.1)"}`,
              background: isDark
                ? "rgba(30,41,59,0.9)"
                : "rgba(255,255,255,0.9)",
              color: isDark ? "#fbbf24" : "#1e293b",
              cursor: "pointer",
              fontSize: 16,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              flexShrink: 0,
            }}
            title={`Switch to ${isDark ? "light" : "dark"} mode`}
          >
            {isDark ? "☀" : "☽"}
          </button>
          
          {/* Search */}
          <input
            type="text"
            placeholder="Search customers..."
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setPage(0);
            }}
            style={{
              padding: "7px 12px",
              borderRadius: 6,
              border: `1px solid ${isDark ? "rgba(148,163,184,0.2)" : "rgba(0,0,0,0.1)"}`,
              background: isDark
                ? "rgba(30,41,59,0.9)"
                : "rgba(255,255,255,0.9)",
              color: isDark ? "#e2e8f0" : "#1e293b",
              fontSize: 13,
              outline: "none",
              width: 220,
            }}
          />

          {/* Degree slider */}
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <span
              style={{
                fontSize: 11,
                fontWeight: 600,
                color: isDark ? "#94a3b8" : "#64748b",
                textTransform: "uppercase",
                letterSpacing: "0.5px",
                whiteSpace: "nowrap",
              }}
            >
              Degree
            </span>
            <input
              type="range"
              min={1}
              max={maxLoadedDegree}
              value={Math.min(viewDegree, maxLoadedDegree)}
              onChange={(e) => {
                setViewDegree(Number(e.target.value));
                setPage(0);
              }}
              style={{ width: 100, accentColor: "#019ED8" }}
            />
            <span
              style={{
                fontSize: 14,
                fontWeight: 700,
                color: "#019ED8",
                minWidth: 14,
                textAlign: "center",
              }}
            >
              {Math.min(viewDegree, maxLoadedDegree)}
            </span>
          </div>

          {/* Type filter pills */}
          <div style={{ display: "flex", alignItems: "center", gap: 4, flexWrap: "wrap" }}>
            {allTypes.map((type) => {
              const isActive = initialized.has(type);
              return (
                <button
                  key={type}
                  onClick={() => {
                    const next = new Set(initialized);
                    if (next.has(type)) next.delete(type);
                    else next.add(type);
                    setActiveTypes(next);
                    setPage(0);
                  }}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 4,
                    padding: "3px 7px",
                    borderRadius: 5,
                    fontSize: 10,
                    border: `1px solid ${
                      isActive
                        ? getColor(type, theme)
                        : isDark
                          ? "rgba(148,163,184,0.15)"
                          : "rgba(0,0,0,0.08)"
                    }`,
                    background: isActive
                      ? isDark
                        ? `${getColor(type, theme)}22`
                        : `${getColor(type, theme)}18`
                      : "transparent",
                    cursor: "pointer",
                    fontWeight: isActive ? 500 : 400,
                    color: isActive
                      ? isDark
                        ? "#e2e8f0"
                        : "#1e293b"
                      : isDark
                        ? "#64748b"
                        : "#94a3b8",
                    transition: "all 0.15s ease",
                  }}
                >
                  <div
                    style={{
                      width: 8,
                      height: 8,
                      borderRadius: 2,
                      background: isActive ? getColor(type, theme) : "transparent",
                      border: isActive
                        ? "none"
                        : `1px solid ${isDark ? "rgba(148,163,184,0.3)" : "rgba(0,0,0,0.15)"}`,
                    }}
                  />
                  {getLabel(type)}
                </button>
              );
            })}
          </div>

          {/* Stats */}
          <span
            style={{
              fontSize: 12,
              color: isDark ? "#64748b" : "#94a3b8",
              marginLeft: "auto",
            }}
          >
            {sortedRows.length} customers
          </span>
        </div>
      )}

      {/* Spacer for mobile floating buttons */}
      {isMobile && <div style={{ height: 76, flexShrink: 0 }} />}

      {/* Table */}
      <div style={{ flex: 1, overflow: "auto" }}>
        <table
          style={{
            width: "100%",
            borderCollapse: "collapse",
            fontSize: 13,
          }}
        >
          <thead>
            <tr
              style={{
                position: "sticky",
                top: 0,
                background: isDark ? "#1e293b" : "#ffffff",
                borderBottom: `2px solid ${isDark ? "rgba(148,163,184,0.15)" : "rgba(0,0,0,0.08)"}`,
              }}
            >
              <Th
                isDark={isDark}
                width={70}
                sortable
                sorted={sortKey === "degree"}
                sortDir={sortDir}
                onSort={() => handleSort("degree")}
              >
                Degree
              </Th>
              <Th
                isDark={isDark}
                width={200}
                sortable
                sorted={sortKey === "name"}
                sortDir={sortDir}
                onSort={() => handleSort("name")}
              >
                Customer
              </Th>
              <Th
                isDark={isDark}
                width={100}
                sortable
                sorted={sortKey === "type"}
                sortDir={sortDir}
                onSort={() => handleSort("type")}
              >
                Type
              </Th>
              <Th isDark={isDark}>Path</Th>
              <Th isDark={isDark} width={280}>
                Relationship
              </Th>
            </tr>
          </thead>
          <tbody>
            {/* Root row (degree 0) */}
            {(() => {
              if (!graph || !payload || !graph.hasNode(payload.rootCustomer)) return null;
              const attrs = graph.getNodeAttributes(payload.rootCustomer);
              const rootNode: CustomerNode = {
                id: payload.rootCustomer,
                name: attrs.name ?? payload.rootCustomer,
                email: attrs.email,
                avatar: attrs.avatar,
                type: attrs.type ?? "retail",
                tags: attrs.tags,
                metadata: attrs.metadata,
              };
              return (
                <tr
                  onClick={() => setSelectedNode(rootNode)}
                  style={{
                    cursor: "pointer",
                    borderBottom: `1px solid ${isDark ? "rgba(148,163,184,0.06)" : "rgba(0,0,0,0.04)"}`,
                    background: selectedNode?.id === payload.rootCustomer
                      ? isDark
                        ? "rgba(1,158,216,0.08)"
                        : "rgba(1,158,216,0.05)"
                      : isDark
                        ? "rgba(1,158,216,0.03)"
                        : "rgba(1,158,216,0.02)",
                    transition: "background 0.1s ease",
                  }}
                  {...(!isTouch ? {
                    onMouseEnter: (e: React.MouseEvent<HTMLTableRowElement>) => {
                      if (selectedNode?.id !== payload.rootCustomer) {
                        e.currentTarget.style.background = isDark
                          ? "rgba(148,163,184,0.04)"
                          : "rgba(0,0,0,0.02)";
                      }
                    },
                    onMouseLeave: (e: React.MouseEvent<HTMLTableRowElement>) => {
                      if (selectedNode?.id !== payload.rootCustomer) {
                        e.currentTarget.style.background = isDark
                          ? "rgba(1,158,216,0.03)"
                          : "rgba(1,158,216,0.02)";
                      }
                    },
                  } : {})}
                >
                  <Td isDark={isDark} center>
                    <span
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        justifyContent: "center",
                        width: 28,
                        height: 28,
                        borderRadius: 6,
                        background: isDark
                          ? "rgba(1,158,216,0.2)"
                          : "rgba(1,158,216,0.12)",
                        color: "#019ED8",
                        fontWeight: 700,
                        fontSize: 13,
                      }}
                    >
                      0
                    </span>
                  </Td>
                  <Td isDark={isDark}>
                    <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                      {rootNode.avatar ? (
                        <img
                          src={rootNode.avatar}
                          alt=""
                          style={{
                            width: 28,
                            height: 28,
                            borderRadius: "50%",
                            objectFit: "cover",
                            border: `2px solid #019ED8`,
                          }}
                        />
                      ) : (
                        <div
                          style={{
                            width: 28,
                            height: 28,
                            borderRadius: "50%",
                            background: "linear-gradient(135deg, #019ED8, #60a5fa)",
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                            fontSize: 10,
                            fontWeight: 700,
                            color: "#fff",
                            flexShrink: 0,
                            border: "2px solid #019ED8",
                          }}
                        >
                          {rootNode.name.slice(0, 2).toUpperCase()}
                        </div>
                      )}
                      <span style={{ fontWeight: 600, color: "#019ED8" }}>{rootNode.name}</span>
                    </div>
                  </Td>
                  <Td isDark={isDark}>
                    <span
                      style={{
                        fontSize: 11,
                        padding: "2px 6px",
                        borderRadius: 4,
                        fontWeight: 500,
                        textTransform: "uppercase",
                        letterSpacing: "0.3px",
                        background:
                          rootNode.type === "commercial"
                            ? isDark ? "rgba(96,165,250,0.12)" : "rgba(59,130,246,0.08)"
                            : isDark ? "rgba(52,211,153,0.12)" : "rgba(5,150,105,0.08)",
                        color:
                          rootNode.type === "commercial"
                            ? isDark ? "#60a5fa" : "#2563eb"
                            : isDark ? "#34d399" : "#059669",
                      }}
                    >
                      {rootNode.type}
                    </span>
                  </Td>
                  <Td isDark={isDark} monospace>
                    <span style={{ color: isDark ? "#64748b" : "#94a3b8", fontStyle: "italic" }}>
                      root
                    </span>
                  </Td>
                  <Td isDark={isDark}>
                    <span style={{ color: isDark ? "#64748b" : "#94a3b8", fontStyle: "italic" }}>
                      —
                    </span>
                  </Td>
                </tr>
              );
            })()}
            {pageRows.map((row) => (
              <tr
                key={row.nodeId}
                onClick={() => handleRowClick(row)}
                style={{
                  cursor: "pointer",
                  borderBottom: `1px solid ${isDark ? "rgba(148,163,184,0.06)" : "rgba(0,0,0,0.04)"}`,
                  background:
                    selectedNode?.id === row.nodeId
                      ? isDark
                        ? "rgba(1,158,216,0.08)"
                        : "rgba(1,158,216,0.05)"
                      : "transparent",
                  transition: "background 0.1s ease",
                }}
                {...(!isTouch ? {
                  onMouseEnter: (e: React.MouseEvent<HTMLTableRowElement>) => {
                    if (selectedNode?.id !== row.nodeId) {
                      e.currentTarget.style.background = isDark
                        ? "rgba(148,163,184,0.04)"
                        : "rgba(0,0,0,0.02)";
                    }
                  },
                  onMouseLeave: (e: React.MouseEvent<HTMLTableRowElement>) => {
                    if (selectedNode?.id !== row.nodeId) {
                      e.currentTarget.style.background = "transparent";
                    }
                  },
                } : {})}
              >
                <Td isDark={isDark} center>
                  <span
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      justifyContent: "center",
                      width: 28,
                      height: 28,
                      borderRadius: 6,
                      background: isDark
                        ? "rgba(1,158,216,0.12)"
                        : "rgba(1,158,216,0.08)",
                      color: "#019ED8",
                      fontWeight: 700,
                      fontSize: 13,
                    }}
                  >
                    {row.degree}
                  </span>
                </Td>
                <Td isDark={isDark}>
                  <div
                    style={{ display: "flex", alignItems: "center", gap: 8 }}
                  >
                    {row.node.avatar ? (
                      <img
                        src={row.node.avatar}
                        alt=""
                        style={{
                          width: 28,
                          height: 28,
                          borderRadius: "50%",
                          objectFit: "cover",
                          border: `1px solid ${isDark ? "rgba(148,163,184,0.15)" : "rgba(0,0,0,0.08)"}`,
                        }}
                      />
                    ) : (
                      <div
                        style={{
                          width: 28,
                          height: 28,
                          borderRadius: "50%",
                          background:
                            "linear-gradient(135deg, #019ED8, #60a5fa)",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          fontSize: 10,
                          fontWeight: 700,
                          color: "#fff",
                          flexShrink: 0,
                        }}
                      >
                        {row.name.slice(0, 2).toUpperCase()}
                      </div>
                    )}
                    <span style={{ fontWeight: 500 }}>{row.name}</span>
                  </div>
                </Td>
                <Td isDark={isDark}>
                  <span
                    style={{
                      fontSize: 11,
                      padding: "2px 6px",
                      borderRadius: 4,
                      fontWeight: 500,
                      textTransform: "uppercase",
                      letterSpacing: "0.3px",
                      background:
                        row.type === "commercial"
                          ? isDark
                            ? "rgba(96,165,250,0.12)"
                            : "rgba(59,130,246,0.08)"
                          : isDark
                            ? "rgba(52,211,153,0.12)"
                            : "rgba(5,150,105,0.08)",
                      color:
                        row.type === "commercial"
                          ? isDark
                            ? "#60a5fa"
                            : "#2563eb"
                          : isDark
                            ? "#34d399"
                            : "#059669",
                    }}
                  >
                    {row.type}
                  </span>
                </Td>
                <Td isDark={isDark} monospace>
                  <PathDisplay pathNames={["root", ...row.pathNames.slice(1)]} isDark={isDark} />
                </Td>
                <Td isDark={isDark}>
                  <div style={{ display: "flex", gap: 3, flexWrap: "wrap" }}>
                    {row.pathTypes.map((t, i) => (
                      <span
                        key={i}
                        style={{
                          fontSize: 10,
                          padding: "2px 6px",
                          borderRadius: 3,
                          background: `${getColor(t, theme)}20`,
                          color: getColor(t, theme),
                          fontWeight: 500,
                          whiteSpace: "nowrap",
                        }}
                      >
                        {getLabel(t)}
                      </span>
                    ))}
                  </div>
                </Td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Pagination */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          padding: isMobile ? "10px 16px" : "10px 24px",
          borderTop: `1px solid ${isDark ? "rgba(148,163,184,0.15)" : "rgba(0,0,0,0.08)"}`,
          background: isDark
            ? "rgba(15,23,42,0.95)"
            : "rgba(255,255,255,0.95)",
          fontSize: 12,
          color: isDark ? "#94a3b8" : "#64748b",
        }}
      >
        {!isMobile && (
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <span>Rows per page:</span>
            <select
              value={pageSize}
              onChange={(e) => {
                setPageSize(Number(e.target.value));
                setPage(0);
              }}
              style={{
                padding: "3px 6px",
                borderRadius: 4,
                border: `1px solid ${isDark ? "rgba(148,163,184,0.2)" : "rgba(0,0,0,0.1)"}`,
                background: isDark ? "#1e293b" : "#fff",
                color: isDark ? "#e2e8f0" : "#1e293b",
                fontSize: 12,
              }}
            >
              {PAGE_SIZES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>
        )}

        <span>
          {sortedRows.length === 0
            ? "No results"
            : `${page * pageSize + 1}–${Math.min((page + 1) * pageSize, sortedRows.length)} of ${sortedRows.length}`}
        </span>

        <div style={{ display: "flex", gap: 4 }}>
          <button
            disabled={page === 0}
            onClick={() => setPage(page - 1)}
            style={{
              padding: isMobile ? "8px 14px" : "4px 10px",
              borderRadius: 4,
              border: `1px solid ${isDark ? "rgba(148,163,184,0.2)" : "rgba(0,0,0,0.1)"}`,
              background: isDark ? "#1e293b" : "#fff",
              color: isDark ? "#e2e8f0" : "#1e293b",
              cursor: page === 0 ? "not-allowed" : "pointer",
              opacity: page === 0 ? 0.4 : 1,
              fontSize: 12,
            }}
          >
            Prev
          </button>
          {!isMobile && Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
            let pageNum: number;
            if (totalPages <= 5) {
              pageNum = i;
            } else if (page < 3) {
              pageNum = i;
            } else if (page > totalPages - 4) {
              pageNum = totalPages - 5 + i;
            } else {
              pageNum = page - 2 + i;
            }
            return (
              <button
                key={pageNum}
                onClick={() => setPage(pageNum)}
                style={{
                  padding: "4px 8px",
                  borderRadius: 4,
                  border: `1px solid ${
                    page === pageNum
                      ? "#019ED8"
                      : isDark
                        ? "rgba(148,163,184,0.2)"
                        : "rgba(0,0,0,0.1)"
                  }`,
                  background:
                    page === pageNum
                      ? isDark
                        ? "rgba(1,158,216,0.15)"
                        : "rgba(1,158,216,0.1)"
                      : isDark
                        ? "#1e293b"
                        : "#fff",
                  color:
                    page === pageNum
                      ? "#019ED8"
                      : isDark
                        ? "#e2e8f0"
                        : "#1e293b",
                  cursor: "pointer",
                  fontWeight: page === pageNum ? 700 : 400,
                  fontSize: 12,
                  minWidth: 32,
                }}
              >
                {pageNum + 1}
              </button>
            );
          })}
          <button
            disabled={page >= totalPages - 1}
            onClick={() => setPage(page + 1)}
            style={{
              padding: isMobile ? "8px 14px" : "4px 10px",
              borderRadius: 4,
              border: `1px solid ${isDark ? "rgba(148,163,184,0.2)" : "rgba(0,0,0,0.1)"}`,
              background: isDark ? "#1e293b" : "#fff",
              color: isDark ? "#e2e8f0" : "#1e293b",
              cursor: page >= totalPages - 1 ? "not-allowed" : "pointer",
              opacity: page >= totalPages - 1 ? 0.4 : 1,
              fontSize: 12,
            }}
          >
            Next
          </button>
        </div>
      </div>

      {/* Customer detail card */}
      {selectedNode && graph && (
        <CustomerCard
          node={selectedNode}
          neighborCount={getNeighbors(graph, selectedNode.id).length}
          degree={getNodeDegree(selectedNode.id)}
          theme={theme}
          onClose={() => setSelectedNode(null)}
        />
      )}
    </div>
  );
}

function Th({
  isDark,
  children,
  width,
  sortable,
  sorted,
  sortDir,
  onSort,
}: {
  isDark: boolean;
  children: React.ReactNode;
  width?: number;
  sortable?: boolean;
  sorted?: boolean;
  sortDir?: string;
  onSort?: () => void;
}) {
  return (
    <th
      onClick={sortable ? onSort : undefined}
      style={{
        padding: "10px 12px",
        textAlign: "left",
        fontSize: 11,
        fontWeight: 600,
        color: isDark ? "#94a3b8" : "#64748b",
        textTransform: "uppercase",
        letterSpacing: "0.5px",
        cursor: sortable ? "pointer" : "default",
        userSelect: "none",
        width,
        whiteSpace: "nowrap",
      }}
    >
      {children}
      {sorted && (
        <span style={{ marginLeft: 4, fontSize: 10 }}>
          {sortDir === "asc" ? "↑" : "↓"}
        </span>
      )}
    </th>
  );
}

function Td({
  isDark,
  children,
  monospace,
  center,
}: {
  isDark: boolean;
  children: React.ReactNode;
  monospace?: boolean;
  center?: boolean;
}) {
  return (
    <td
      style={{
        padding: "8px 12px",
        color: isDark ? "#cbd5e1" : "#334155",
        fontFamily: monospace ? "ui-monospace, monospace" : undefined,
        fontSize: monospace ? 12 : undefined,
        textAlign: center ? "center" : undefined,
        verticalAlign: "middle",
      }}
    >
      {children}
    </td>
  );
}

function PathDisplay({
  pathNames,
  isDark,
}: {
  pathNames: string[];
  isDark: boolean;
}) {
  return (
    <span style={{ display: "inline-flex", alignItems: "center", gap: 3 }}>
      {pathNames.map((name, i) => (
        <span
          key={i}
          style={{ display: "inline-flex", alignItems: "center", gap: 3 }}
        >
          {i > 0 && (
            <span
              style={{
                color: isDark ? "#475569" : "#cbd5e1",
                fontSize: 10,
              }}
            >
              →
            </span>
          )}
          <span
            style={{
              fontSize: 11,
              color:
                i === pathNames.length - 1
                  ? isDark
                    ? "#e2e8f0"
                    : "#1e293b"
                  : isDark
                    ? "#64748b"
                    : "#94a3b8",
              fontWeight: i === pathNames.length - 1 ? 600 : 400,
            }}
          >
            {name}
          </span>
        </span>
      ))}
    </span>
  );
}
