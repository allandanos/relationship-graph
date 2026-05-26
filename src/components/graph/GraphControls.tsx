"use client";

import type { ThemeMode, ViewMode, RelationshipType } from "@/types/graph";
import { getRelationshipColor } from "@/lib/graph-styles";

const RELATIONSHIP_TYPES: RelationshipType[] = [
  "colleague",
  "friend",
  "family",
  "advisor",
  "investor",
  "client",
  "vendor",
  "partner",
  "mentor",
  "alumni",
];

interface GraphControlsProps {
  viewMode: ViewMode;
  onViewModeChange: (mode: ViewMode) => void;
  theme: ThemeMode;
  onThemeToggle: () => void;
  maxDegree: number;
  onDegreeChange: (degree: number) => void;
  totalNodes: number;
  visibleNodes: number;
  visibleLinks: number;
  searchQuery: string;
  searchResults: Array<{ id: string; name: string }>;
  onSearch: (query: string) => void;
  onSearchClear: () => void;
  onSearchResultClick: (id: string) => void;
}

export default function GraphControls({
  viewMode,
  onViewModeChange,
  theme,
  onThemeToggle,
  maxDegree,
  onDegreeChange,
  totalNodes,
  visibleNodes,
  visibleLinks,
  searchQuery,
  searchResults,
  onSearch,
  onSearchClear,
  onSearchResultClick,
}: GraphControlsProps) {
  const isDark = theme === "dark";

  return (
    <div
      style={{
        position: "absolute",
        top: 16,
        left: 16,
        zIndex: 10,
        display: "flex",
        flexDirection: "column",
        gap: 12,
        maxWidth: 280,
      }}
    >
      {/* View mode + theme toggle */}
      <div
        style={{
          display: "flex",
          gap: 8,
          alignItems: "center",
        }}
      >
        <div
          style={{
            display: "flex",
            borderRadius: 8,
            overflow: "hidden",
            border: `1px solid ${isDark ? "rgba(148,163,184,0.2)" : "rgba(0,0,0,0.1)"}`,
          }}
        >
          {(["2d", "3d"] as ViewMode[]).map((mode) => (
            <button
              key={mode}
              onClick={() => onViewModeChange(mode)}
              style={{
                padding: "6px 16px",
                fontSize: 13,
                fontWeight: viewMode === mode ? 600 : 400,
                background:
                  viewMode === mode
                    ? isDark
                      ? "rgba(96,165,250,0.2)"
                      : "rgba(59,130,246,0.12)"
                    : "transparent",
                color: isDark ? "#e2e8f0" : "#1e293b",
                border: "none",
                cursor: "pointer",
                textTransform: "uppercase",
                letterSpacing: "0.5px",
              }}
            >
              {mode}
            </button>
          ))}
        </div>

        <button
          onClick={onThemeToggle}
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
          }}
          title={`Switch to ${isDark ? "light" : "dark"} mode`}
        >
          {isDark ? "☀" : "☽"}
        </button>
      </div>

      {/* Search */}
      <div style={{ position: "relative" }}>
        <input
          type="text"
          placeholder="Search customers..."
          value={searchQuery}
          onChange={(e) => onSearch(e.target.value)}
          style={{
            width: "100%",
            padding: "8px 12px",
            borderRadius: 8,
            border: `1px solid ${isDark ? "rgba(148,163,184,0.2)" : "rgba(0,0,0,0.1)"}`,
            background: isDark
              ? "rgba(30,41,59,0.9)"
              : "rgba(255,255,255,0.9)",
            color: isDark ? "#e2e8f0" : "#1e293b",
            fontSize: 13,
            outline: "none",
            backdropFilter: "blur(8px)",
          }}
        />
        {searchQuery && (
          <button
            onClick={onSearchClear}
            style={{
              position: "absolute",
              right: 8,
              top: "50%",
              transform: "translateY(-50%)",
              background: "none",
              border: "none",
              color: isDark ? "#94a3b8" : "#64748b",
              cursor: "pointer",
              fontSize: 14,
            }}
          >
            ×
          </button>
        )}
        {searchResults.length > 0 && (
          <div
            style={{
              position: "absolute",
              top: "100%",
              left: 0,
              right: 0,
              marginTop: 4,
              borderRadius: 8,
              border: `1px solid ${isDark ? "rgba(148,163,184,0.2)" : "rgba(0,0,0,0.1)"}`,
              background: isDark
                ? "rgba(30,41,59,0.95)"
                : "rgba(255,255,255,0.95)",
              backdropFilter: "blur(8px)",
              maxHeight: 200,
              overflowY: "auto",
            }}
          >
            {searchResults.slice(0, 10).map((result) => (
              <button
                key={result.id}
                onClick={() => onSearchResultClick(result.id)}
                style={{
                  display: "block",
                  width: "100%",
                  padding: "8px 12px",
                  textAlign: "left",
                  background: "none",
                  border: "none",
                  color: isDark ? "#e2e8f0" : "#1e293b",
                  fontSize: 13,
                  cursor: "pointer",
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.background = isDark
                    ? "rgba(96,165,250,0.1)"
                    : "rgba(59,130,246,0.08)";
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.background = "none";
                }}
              >
                {result.name}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Degree slider */}
      <div
        style={{
          padding: "12px 14px",
          borderRadius: 10,
          border: `1px solid ${isDark ? "rgba(148,163,184,0.2)" : "rgba(0,0,0,0.1)"}`,
          background: isDark
            ? "rgba(30,41,59,0.9)"
            : "rgba(255,255,255,0.9)",
          backdropFilter: "blur(8px)",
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
              fontSize: 12,
              fontWeight: 600,
              color: isDark ? "#94a3b8" : "#64748b",
              textTransform: "uppercase",
              letterSpacing: "0.5px",
            }}
          >
            Degree of Separation
          </span>
          <span
            style={{
              fontSize: 18,
              fontWeight: 700,
              color: isDark ? "#fbbf24" : "#d97706",
            }}
          >
            {maxDegree}
          </span>
        </div>
        <input
          type="range"
          min={1}
          max={5}
          value={maxDegree}
          onChange={(e) => onDegreeChange(Number(e.target.value))}
          style={{
            width: "100%",
            accentColor: isDark ? "#60a5fa" : "#3b82f6",
          }}
        />
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            marginTop: 4,
            fontSize: 11,
            color: isDark ? "#64748b" : "#94a3b8",
          }}
        >
          <span>1st</span>
          <span>5th</span>
        </div>
      </div>

      {/* Stats */}
      <div
        style={{
          display: "flex",
          gap: 8,
          fontSize: 11,
          color: isDark ? "#64748b" : "#94a3b8",
        }}
      >
        <span>
          {visibleNodes} / {totalNodes} nodes
        </span>
        <span style={{ opacity: 0.4 }}>|</span>
        <span>{visibleLinks} links</span>
      </div>

      {/* Relationship type legend */}
      <div
        style={{
          padding: "10px 14px",
          borderRadius: 10,
          border: `1px solid ${isDark ? "rgba(148,163,184,0.2)" : "rgba(0,0,0,0.1)"}`,
          background: isDark
            ? "rgba(30,41,59,0.9)"
            : "rgba(255,255,255,0.9)",
          backdropFilter: "blur(8px)",
        }}
      >
        <div
          style={{
            fontSize: 11,
            fontWeight: 600,
            color: isDark ? "#94a3b8" : "#64748b",
            textTransform: "uppercase",
            letterSpacing: "0.5px",
            marginBottom: 8,
          }}
        >
          Relationship Types
        </div>
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            gap: 6,
          }}
        >
          {RELATIONSHIP_TYPES.map((type) => (
            <div
              key={type}
              style={{
                display: "flex",
                alignItems: "center",
                gap: 4,
              }}
            >
              <div
                style={{
                  width: 8,
                  height: 8,
                  borderRadius: "50%",
                  background: getRelationshipColor(type, theme),
                }}
              />
              <span
                style={{
                  fontSize: 11,
                  color: isDark ? "#cbd5e1" : "#475569",
                  textTransform: "capitalize",
                }}
              >
                {type}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
