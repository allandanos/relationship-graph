"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useTheme } from "@/hooks/useTheme";
import { useBreakpoint } from "@/hooks/useBreakpoint";

interface GraphNavProps {
  active: "graph" | "table";
}

export default function GraphNav({ active }: GraphNavProps) {
  const { theme } = useTheme();
  const { isMobile } = useBreakpoint();
  const searchParams = useSearchParams();
  const root = searchParams.get("root");
  const isDark = theme === "dark";

  const qs = root ? `?root=${encodeURIComponent(root)}` : "";
  const padding = isMobile ? "10px 16px" : "6px 14px";

  return (
    <div
      style={{
        position: "fixed",
        top: 16,
        right: 16,
        zIndex: 50,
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
        href={`/${qs}`}
        style={{
          padding,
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
        href={`/table${qs}`}
        style={{
          padding,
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
