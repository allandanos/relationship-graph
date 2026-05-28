"use client";

import Link from "next/link";
import { useTheme } from "@/hooks/useTheme";

interface GraphNavProps {
  active: "graph" | "table";
}

export default function GraphNav({ active }: GraphNavProps) {
  const { theme } = useTheme();
  const isDark = theme === "dark";

  return (
    <div
      style={{
        position: "absolute",
        top: 16,
        right: 16,
        zIndex: 20,
        display: "flex",
        borderRadius: 8,
        overflow: "hidden",
        border: `1px solid ${isDark ? "rgba(148,163,184,0.2)" : "rgba(0,0,0,0.1)"}`,
        background: isDark
          ? "rgba(30,41,59,0.9)"
          : "rgba(255,255,255,0.9)",
        backdropFilter: "blur(8px)",
      }}
    >
      <Link
        href="/"
        style={{
          padding: "6px 14px",
          fontSize: 12,
          fontWeight: active === "graph" ? 600 : 400,
          background:
            active === "graph"
              ? isDark
                ? "rgba(1,158,216,0.15)"
                : "rgba(1,158,216,0.1)"
              : "transparent",
          color: active === "graph" ? "#019ED8" : isDark ? "#94a3b8" : "#64748b",
          textDecoration: "none",
          transition: "all 0.15s ease",
        }}
      >
        Graph
      </Link>
      <Link
        href="/table"
        style={{
          padding: "6px 14px",
          fontSize: 12,
          fontWeight: active === "table" ? 600 : 400,
          background:
            active === "table"
              ? isDark
                ? "rgba(1,158,216,0.15)"
                : "rgba(1,158,216,0.1)"
              : "transparent",
          color: active === "table" ? "#019ED8" : isDark ? "#94a3b8" : "#64748b",
          textDecoration: "none",
          borderLeft: `1px solid ${isDark ? "rgba(148,163,184,0.15)" : "rgba(0,0,0,0.06)"}`,
          transition: "all 0.15s ease",
        }}
      >
        Table
      </Link>
    </div>
  );
}
