"use client";

import Link from "next/link";
import { useSearchParams, usePathname } from "next/navigation";
import { useTheme } from "@/hooks/useTheme";
import { useBreakpoint } from "@/hooks/useBreakpoint";
import type { CSSProperties } from "react";

interface GraphNavProps {
  active: "graph" | "table";
}

export default function GraphNav({ active }: GraphNavProps) {
  const { theme } = useTheme();
  const { isMobile } = useBreakpoint();
  const searchParams = useSearchParams();
  const pathname = usePathname();
  const root = searchParams.get("root");
  const isDark = theme === "dark";

  const isRest = pathname?.startsWith("/rest") ?? false;
  const base = isRest ? "/rest" : "";

  const qs = root ? `?root=${encodeURIComponent(root)}` : "";
  const padding = isMobile ? "10px 16px" : "6px 14px";

  const navLinkStyle = (isActive: boolean, extra?: CSSProperties): CSSProperties => ({
    padding,
    fontSize: 12,
    fontWeight: isActive ? 600 : 400,
    background: isActive
      ? isDark
        ? "rgba(1,158,216,0.15)"
        : "rgba(1,158,216,0.1)"
      : "transparent",
    color: isActive ? "#019ED8" : isDark ? "#94a3b8" : "#64748b",
    textDecoration: "none",
    borderLeft: `1px solid ${isDark ? "rgba(148,163,184,0.15)" : "rgba(0,0,0,0.06)"}`,
    transition: "all 0.15s ease",
    ...extra,
  });

  return (
    <div
      style={{
        position: "fixed",
        top: 16,
        right: 16,
        zIndex: 50,
        display: "flex",
        alignItems: "center",
        borderRadius: 8,
        overflow: "hidden",
        border: `1px solid ${isDark ? "rgba(148,163,184,0.2)" : "rgba(0,0,0,0.1)"}`,
        background: isDark ? "rgba(30,41,59,0.9)" : "rgba(255,255,255,0.9)",
        backdropFilter: "blur(8px)",
      }}
    >
      <span style={{ padding, fontSize: 11, fontWeight: 500, color: isDark ? "#64748b" : "#94a3b8" }}>
        {isRest ? "REST" : "SSE"}
      </span>
      <Link href={`${base}/${qs}`} style={navLinkStyle(active === "graph", { borderLeft: `1px solid ${isDark ? "rgba(148,163,184,0.15)" : "rgba(0,0,0,0.06)"}` })}>
        Graph
      </Link>
      <Link href={`${base}/table${qs}`} style={navLinkStyle(active === "table")}>
        Table
      </Link>
      <Link
        href={isRest ? `/${qs}` : `/rest${qs}`}
        style={{
          padding,
          fontSize: 11,
          fontWeight: 500,
          color: isRest ? "#f59e0b" : "#10b981",
          textDecoration: "none",
          borderLeft: `1px solid ${isDark ? "rgba(148,163,184,0.15)" : "rgba(0,0,0,0.06)"}`,
          transition: "all 0.15s ease",
        }}
      >
        {isRest ? "→ SSE" : "→ REST"}
      </Link>
    </div>
  );
}
