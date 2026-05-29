"use client";

import type { CustomerNode, ThemeMode } from "@/types/graph";
import { useBreakpoint } from "@/hooks/useBreakpoint";

interface CustomerCardProps {
  node: CustomerNode;
  neighborCount: number;
  degree: number;
  theme: ThemeMode;
  onClose: () => void;
}

export default function CustomerCard({
  node,
  neighborCount,
  degree,
  theme,
  onClose,
}: CustomerCardProps) {
  const isDark = theme === "dark";
  const { isMobile } = useBreakpoint();

  if (isMobile) {
    return (
      <>
        <div
          onClick={onClose}
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(0,0,0,0.4)",
            zIndex: 49,
          }}
        />
        <div
          style={{
            position: "fixed",
            bottom: 0,
            left: 0,
            right: 0,
            width: "100%",
            maxHeight: "70vh",
            overflowY: "auto",
            borderRadius: "16px 16px 0 0",
            background: isDark ? "#1e293b" : "#ffffff",
            boxShadow: isDark
              ? "0 -4px 24px rgba(0,0,0,0.4)"
              : "0 -4px 24px rgba(0,0,0,0.1)",
            zIndex: 50,
            display: "flex",
            flexDirection: "column",
            fontFamily: "Inter, system-ui, sans-serif",
          }}
        >
          {/* Drag handle */}
          <div
            style={{
              display: "flex",
              justifyContent: "center",
              padding: "8px 0 4px",
            }}
          >
            <div
              style={{
                width: 36,
                height: 4,
                borderRadius: 2,
                background: isDark
                  ? "rgba(148,163,184,0.3)"
                  : "rgba(0,0,0,0.15)",
              }}
            />
          </div>

          {/* Header */}
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              padding: "8px 16px 12px",
              borderBottom: `1px solid ${isDark ? "rgba(148,163,184,0.15)" : "rgba(0,0,0,0.06)"}`,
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
              Customer Detail
            </span>
            <button
              onClick={onClose}
              style={{
                background: isDark
                  ? "rgba(148,163,184,0.1)"
                  : "rgba(0,0,0,0.05)",
                border: "none",
                color: isDark ? "#94a3b8" : "#64748b",
                cursor: "pointer",
                fontSize: 16,
                lineHeight: 1,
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

          <div style={{ padding: "16px" }}>
            {/* Avatar */}
            <div
              style={{
                display: "flex",
                justifyContent: "center",
                marginBottom: 16,
              }}
            >
              {node.avatar ? (
                <img
                  src={node.avatar}
                  alt={node.name}
                  style={{
                    width: 80,
                    height: 80,
                    borderRadius: "50%",
                    objectFit: "cover",
                    border: `2px solid ${isDark ? "rgba(148,163,184,0.2)" : "rgba(0,0,0,0.08)"}`,
                  }}
                />
              ) : (
                <div
                  style={{
                    width: 80,
                    height: 80,
                    borderRadius: "50%",
                    background: "linear-gradient(135deg, #019ED8, #60a5fa)",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    fontSize: 28,
                    fontWeight: 700,
                    color: "#ffffff",
                  }}
                >
                  {node.name.slice(0, 2).toUpperCase()}
                </div>
              )}
            </div>

            {/* Name and email */}
            <div style={{ textAlign: "center", marginBottom: 16 }}>
              <div
                style={{
                  fontSize: 16,
                  fontWeight: 600,
                  color: isDark ? "#f1f5f9" : "#0f172a",
                  marginBottom: 4,
                }}
              >
                {node.name}
              </div>
              {node.email && (
                <div
                  style={{
                    fontSize: 13,
                    color: isDark ? "#94a3b8" : "#64748b",
                  }}
                >
                  {node.email}
                </div>
              )}
              <div
                style={{
                  display: "inline-block",
                  marginTop: 6,
                  padding: "2px 8px",
                  borderRadius: 4,
                  fontSize: 11,
                  fontWeight: 500,
                  textTransform: "uppercase",
                  letterSpacing: "0.5px",
                  background:
                    node.type === "commercial"
                      ? isDark
                        ? "rgba(96,165,250,0.15)"
                        : "rgba(59,130,246,0.1)"
                      : isDark
                        ? "rgba(52,211,153,0.15)"
                        : "rgba(5,150,105,0.1)",
                  color:
                    node.type === "commercial"
                      ? isDark
                        ? "#60a5fa"
                        : "#2563eb"
                      : isDark
                        ? "#34d399"
                        : "#059669",
                }}
              >
                {node.type}
              </div>
            </div>

            {/* Stats */}
            <div style={{ display: "flex", gap: 12, marginBottom: 16 }}>
              <div
                style={{
                  flex: 1,
                  padding: "10px 12px",
                  borderRadius: 8,
                  background: isDark
                    ? "rgba(148,163,184,0.08)"
                    : "rgba(0,0,0,0.03)",
                  textAlign: "center",
                }}
              >
                <div
                  style={{
                    fontSize: 20,
                    fontWeight: 700,
                    color: isDark ? "#f1f5f9" : "#0f172a",
                  }}
                >
                  {neighborCount}
                </div>
                <div
                  style={{
                    fontSize: 11,
                    color: isDark ? "#64748b" : "#94a3b8",
                    marginTop: 2,
                  }}
                >
                  Connections
                </div>
              </div>
              <div
                style={{
                  flex: 1,
                  padding: "10px 12px",
                  borderRadius: 8,
                  background: isDark
                    ? "rgba(148,163,184,0.08)"
                    : "rgba(0,0,0,0.03)",
                  textAlign: "center",
                }}
              >
                <div
                  style={{
                    fontSize: 20,
                    fontWeight: 700,
                    color: "#019ED8",
                  }}
                >
                  {degree}
                </div>
                <div
                  style={{
                    fontSize: 11,
                    color: isDark ? "#64748b" : "#94a3b8",
                    marginTop: 2,
                  }}
                >
                  Degree
                </div>
              </div>
            </div>

            {/* Metadata */}
            {node.metadata && Object.keys(node.metadata).length > 0 && (
              <div style={{ marginBottom: 16 }}>
                {Object.entries(node.metadata).map(([key, value]) => (
                  <div
                    key={key}
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      padding: "6px 0",
                      borderBottom: `1px solid ${isDark ? "rgba(148,163,184,0.08)" : "rgba(0,0,0,0.04)"}`,
                    }}
                  >
                    <span
                      style={{
                        fontSize: 12,
                        color: isDark ? "#64748b" : "#94a3b8",
                        textTransform: "capitalize",
                      }}
                    >
                      {key.replace(/([A-Z])/g, " $1").trim()}
                    </span>
                    <span
                      style={{
                        fontSize: 12,
                        color: isDark ? "#cbd5e1" : "#334155",
                        fontWeight: 500,
                      }}
                    >
                      {value}
                    </span>
                  </div>
                ))}
              </div>
            )}

            {/* Tags */}
            {node.tags && node.tags.length > 0 && (
              <div style={{ display: "flex", flexWrap: "wrap", gap: 4 }}>
                {node.tags.map((tag) => (
                  <span
                    key={tag}
                    style={{
                      fontSize: 11,
                      padding: "3px 8px",
                      borderRadius: 4,
                      background: isDark
                        ? "rgba(148,163,184,0.1)"
                        : "rgba(0,0,0,0.04)",
                      color: isDark ? "#94a3b8" : "#64748b",
                      fontWeight: 500,
                    }}
                  >
                    {tag}
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>
      </>
    );
  }

  return (
    <div
      style={{
        position: "fixed",
        top: 0,
        right: 0,
        height: "100vh",
        width: 340,
        background: isDark ? "#1e293b" : "#ffffff",
        borderLeft: `1px solid ${isDark ? "rgba(148,163,184,0.2)" : "rgba(0,0,0,0.1)"}`,
        boxShadow: isDark
          ? "-8px 0 32px rgba(0,0,0,0.4)"
          : "-8px 0 32px rgba(0,0,0,0.08)",
        zIndex: 50,
        display: "flex",
        flexDirection: "column",
        fontFamily: "Inter, system-ui, sans-serif",
        overflowY: "auto",
      }}
    >
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          padding: "16px 20px",
          borderBottom: `1px solid ${isDark ? "rgba(148,163,184,0.15)" : "rgba(0,0,0,0.06)"}`,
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
          Customer Detail
        </span>
        <button
          onClick={onClose}
          style={{
            background: "none",
            border: "none",
            color: isDark ? "#94a3b8" : "#64748b",
            cursor: "pointer",
            fontSize: 18,
            lineHeight: 1,
          }}
        >
          ×
        </button>
      </div>

      <div style={{ padding: "20px" }}>
        <div
          style={{
            display: "flex",
            justifyContent: "center",
            marginBottom: 16,
          }}
        >
          {node.avatar ? (
            <img
              src={node.avatar}
              alt={node.name}
              style={{
                width: 80,
                height: 80,
                borderRadius: "50%",
                objectFit: "cover",
                border: `2px solid ${isDark ? "rgba(148,163,184,0.2)" : "rgba(0,0,0,0.08)"}`,
              }}
            />
          ) : (
            <div
              style={{
                width: 80,
                height: 80,
                borderRadius: "50%",
                background: "linear-gradient(135deg, #019ED8, #60a5fa)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: 28,
                fontWeight: 700,
                color: "#ffffff",
              }}
            >
              {node.name.slice(0, 2).toUpperCase()}
            </div>
          )}
        </div>

        <div style={{ textAlign: "center", marginBottom: 16 }}>
          <div
            style={{
              fontSize: 16,
              fontWeight: 600,
              color: isDark ? "#f1f5f9" : "#0f172a",
              marginBottom: 4,
            }}
          >
            {node.name}
          </div>
          {node.email && (
            <div
              style={{
                fontSize: 13,
                color: isDark ? "#94a3b8" : "#64748b",
              }}
            >
              {node.email}
            </div>
          )}
          <div
            style={{
              display: "inline-block",
              marginTop: 6,
              padding: "2px 8px",
              borderRadius: 4,
              fontSize: 11,
              fontWeight: 500,
              textTransform: "uppercase",
              letterSpacing: "0.5px",
              background:
                node.type === "commercial"
                  ? isDark
                    ? "rgba(96,165,250,0.15)"
                    : "rgba(59,130,246,0.1)"
                  : isDark
                    ? "rgba(52,211,153,0.15)"
                    : "rgba(5,150,105,0.1)",
              color:
                node.type === "commercial"
                  ? isDark
                    ? "#60a5fa"
                    : "#2563eb"
                  : isDark
                    ? "#34d399"
                    : "#059669",
            }}
          >
            {node.type}
          </div>
        </div>

        <div style={{ display: "flex", gap: 12, marginBottom: 16 }}>
          <div
            style={{
              flex: 1,
              padding: "10px 12px",
              borderRadius: 8,
              background: isDark
                ? "rgba(148,163,184,0.08)"
                : "rgba(0,0,0,0.03)",
              textAlign: "center",
            }}
          >
            <div
              style={{
                fontSize: 20,
                fontWeight: 700,
                color: isDark ? "#f1f5f9" : "#0f172a",
              }}
            >
              {neighborCount}
            </div>
            <div
              style={{
                fontSize: 11,
                color: isDark ? "#64748b" : "#94a3b8",
                marginTop: 2,
              }}
            >
              Connections
            </div>
          </div>
          <div
            style={{
              flex: 1,
              padding: "10px 12px",
              borderRadius: 8,
              background: isDark
                ? "rgba(148,163,184,0.08)"
                : "rgba(0,0,0,0.03)",
              textAlign: "center",
            }}
          >
            <div
              style={{
                fontSize: 20,
                fontWeight: 700,
                color: "#019ED8",
              }}
            >
              {degree}
            </div>
            <div
              style={{
                fontSize: 11,
                color: isDark ? "#64748b" : "#94a3b8",
                marginTop: 2,
              }}
            >
              Degree
            </div>
          </div>
        </div>

        {node.metadata && Object.keys(node.metadata).length > 0 && (
          <div style={{ marginBottom: 16 }}>
            {Object.entries(node.metadata).map(([key, value]) => (
              <div
                key={key}
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  padding: "6px 0",
                  borderBottom: `1px solid ${isDark ? "rgba(148,163,184,0.08)" : "rgba(0,0,0,0.04)"}`,
                }}
              >
                <span
                  style={{
                    fontSize: 12,
                    color: isDark ? "#64748b" : "#94a3b8",
                    textTransform: "capitalize",
                  }}
                >
                  {key.replace(/([A-Z])/g, " $1").trim()}
                </span>
                <span
                  style={{
                    fontSize: 12,
                    color: isDark ? "#cbd5e1" : "#334155",
                    fontWeight: 500,
                  }}
                >
                  {value}
                </span>
              </div>
            ))}
          </div>
        )}

        {node.tags && node.tags.length > 0 && (
          <div style={{ display: "flex", flexWrap: "wrap", gap: 4 }}>
            {node.tags.map((tag) => (
              <span
                key={tag}
                style={{
                  fontSize: 11,
                  padding: "3px 8px",
                  borderRadius: 4,
                  background: isDark
                    ? "rgba(148,163,184,0.1)"
                    : "rgba(0,0,0,0.04)",
                  color: isDark ? "#94a3b8" : "#64748b",
                  fontWeight: 500,
                }}
              >
                {tag}
              </span>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
