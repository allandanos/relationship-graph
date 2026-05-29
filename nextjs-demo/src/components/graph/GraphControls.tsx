"use client";

import { useState } from "react";
import type { ThemeMode, ViewMode } from "@/types/graph";
import type { RelationshipConfig } from "@/hooks/useRelationshipConfig";
import { useBreakpoint } from "@/hooks/useBreakpoint";

interface GraphControlsProps {
  viewMode: ViewMode;
  onViewModeChange: (mode: ViewMode) => void;
  theme: ThemeMode;
  onThemeToggle: () => void;
  maxDegree: number;
  onDegreeChange: (degree: number) => void;
  showLabels: boolean;
  onShowLabelsChange: (show: boolean) => void;
  activeTypes: Set<string>;
  onActiveTypesChange: (types: Set<string>) => void;
  totalNodes: number;
  visibleNodes: number;
  visibleLinks: number;
  searchQuery: string;
  searchResults: Array<{ id: string; name: string }>;
  onSearch: (query: string) => void;
  onSearchClear: () => void;
  onSearchResultClick: (id: string) => void;
  config: RelationshipConfig;
}

export default function GraphControls({
  viewMode,
  onViewModeChange,
  theme,
  onThemeToggle,
  maxDegree,
  onDegreeChange,
  showLabels,
  onShowLabelsChange,
  activeTypes,
  onActiveTypesChange,
  totalNodes,
  visibleNodes,
  visibleLinks,
  searchQuery,
  searchResults,
  onSearch,
  onSearchClear,
  onSearchResultClick,
  config,
}: GraphControlsProps) {
  const isDark = theme === "dark";
  const { allTypes, categories, getColor, getLabel } = config;
  const { isMobile } = useBreakpoint();
  const [mobileExpanded, setMobileExpanded] = useState(false);

  const panelContent = (
    <>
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
                padding: isMobile ? "10px 18px" : "6px 16px",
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

        {!isMobile && (
          <>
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

            <button
              onClick={() => onShowLabelsChange(!showLabels)}
              title={showLabels ? "Hide labels" : "Show labels"}
              style={{
                width: 36,
                height: 36,
                borderRadius: 8,
                border: `1px solid ${
                  showLabels
                    ? isDark
                      ? "rgba(96,165,250,0.4)"
                      : "rgba(59,130,246,0.3)"
                    : isDark
                      ? "rgba(148,163,184,0.2)"
                      : "rgba(0,0,0,0.1)"
                }`,
                background: showLabels
                  ? isDark
                    ? "rgba(96,165,250,0.15)"
                    : "rgba(59,130,246,0.1)"
                  : isDark
                    ? "rgba(30,41,59,0.9)"
                    : "rgba(255,255,255,0.9)",
                color: showLabels
                  ? isDark
                    ? "#60a5fa"
                    : "#3b82f6"
                  : isDark
                    ? "#94a3b8"
                    : "#64748b",
                cursor: "pointer",
                fontSize: 15,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontWeight: 700,
                fontFamily: "Inter, system-ui, sans-serif",
              }}
            >
              Aa
            </button>
          </>
        )}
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
            padding: isMobile ? "12px 12px" : "8px 12px",
            borderRadius: 8,
            border: `1px solid ${isDark ? "rgba(148,163,184,0.2)" : "rgba(0,0,0,0.1)"}`,
            background: isDark
              ? "rgba(30,41,59,0.9)"
              : "rgba(255,255,255,0.9)",
            color: isDark ? "#e2e8f0" : "#1e293b",
            fontSize: isMobile ? 16 : 13,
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
                onClick={() => {
                  onSearchResultClick(result.id);
                  if (isMobile) setMobileExpanded(false);
                }}
                style={{
                  display: "block",
                  width: "100%",
                  padding: isMobile ? "12px 12px" : "8px 12px",
                  textAlign: "left",
                  background: "none",
                  border: "none",
                  borderBottom: `1px solid ${isDark ? "rgba(148,163,184,0.08)" : "rgba(0,0,0,0.04)"}`,
                  color: isDark ? "#e2e8f0" : "#1e293b",
                  fontSize: isMobile ? 15 : 13,
                  cursor: "pointer",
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
          padding: isMobile ? "14px 16px" : "12px 14px",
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
              color: "#019ED8",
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

      {/* Relationship type filter */}
      <div
        style={{
          padding: isMobile ? "12px 16px" : "10px 14px",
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
              const allSelected = activeTypes.size === allTypes.length;
              onActiveTypesChange(
                allSelected ? new Set() : new Set(allTypes)
              );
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
            {activeTypes.size === allTypes.length
              ? "Clear all"
              : "Select all"}
          </button>
        </div>

        {categories.map((group, gi) => {
          const groupTypeIds = group.types.map((t) => t.id);
          const allGroupActive = groupTypeIds.every((t) =>
            activeTypes.has(t)
          );
          const someGroupActive = groupTypeIds.some((t) =>
            activeTypes.has(t)
          );

          return (
            <div key={group.id} style={gi > 0 ? { marginTop: 8 } : {}}>
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  marginBottom: 4,
                  paddingTop: gi > 0 ? 6 : 0,
                  borderTop:
                    gi > 0
                      ? `1px solid ${isDark ? "rgba(148,163,184,0.1)" : "rgba(0,0,0,0.06)"}`
                      : "none",
                }}
              >
                <span
                  style={{
                    fontSize: 10,
                    fontWeight: 600,
                    color: isDark ? "#64748b" : "#94a3b8",
                    textTransform: "uppercase",
                    letterSpacing: "0.8px",
                  }}
                >
                  {group.label}
                </span>
                <button
                  onClick={() => {
                    const next = new Set(activeTypes);
                    if (allGroupActive) {
                      groupTypeIds.forEach((t) => next.delete(t));
                    } else {
                      groupTypeIds.forEach((t) => next.add(t));
                    }
                    onActiveTypesChange(next);
                  }}
                  style={{
                    fontSize: 10,
                    fontWeight: 500,
                    color: isDark ? "#60a5fa" : "#3b82f6",
                    background: "none",
                    border: "none",
                    cursor: "pointer",
                    padding: 0,
                  }}
                >
                  {allGroupActive
                    ? "Clear"
                    : someGroupActive
                      ? "Clear"
                      : "Select"}
                </button>
              </div>
              <div
                style={{
                  display: "flex",
                  flexWrap: "wrap",
                  gap: 4,
                }}
              >
                {group.types.map((typeConfig) => {
                  const type = typeConfig.id;
                  const isActive = activeTypes.has(type);
                  return (
                    <button
                      key={type}
                      onClick={() => {
                        const next = new Set(activeTypes);
                        if (next.has(type)) {
                          next.delete(type);
                        } else {
                          next.add(type);
                        }
                        onActiveTypesChange(next);
                      }}
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: 5,
                        padding: isMobile ? "6px 10px" : "4px 8px",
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
                          background: isActive
                            ? getColor(type, theme)
                            : "transparent",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          flexShrink: 0,
                        }}
                      >
                        {isActive && (
                          <svg
                            width="8"
                            height="8"
                            viewBox="0 0 12 12"
                            fill="none"
                          >
                            <path
                              d="M2 6L5 9L10 3"
                              stroke="white"
                              strokeWidth="2"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                            />
                          </svg>
                        )}
                      </div>
                      <span
                        style={{
                          fontSize: isMobile ? 12 : 11,
                          color: isActive
                            ? isDark
                              ? "#e2e8f0"
                              : "#1e293b"
                            : isDark
                              ? "#64748b"
                              : "#94a3b8",
                          fontWeight: isActive ? 500 : 400,
                        }}
                      >
                        {getLabel(type)}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </>
  );

  if (isMobile) {
    return (
      <>
        {mobileExpanded && (
          <div
            onClick={() => setMobileExpanded(false)}
            style={{
              position: "fixed",
              inset: 0,
              background: "rgba(0,0,0,0.4)",
              zIndex: 9,
            }}
          />
        )}

        {mobileExpanded && (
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
                Controls
              </span>
              <button
                onClick={() => setMobileExpanded(false)}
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
            {panelContent}
          </div>
        )}

        <div
          style={{
            position: "absolute",
            top: 16,
            left: 16,
            zIndex: 10,
            display: "flex",
            gap: 8,
          }}
        >
          <button
            onClick={() => setMobileExpanded(!mobileExpanded)}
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
            {mobileExpanded ? "×" : "☰"}
          </button>
          <button
            onClick={onThemeToggle}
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
    );
  }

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
      {panelContent}
    </div>
  );
}
