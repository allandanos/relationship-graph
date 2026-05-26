import type { RelationshipType, ThemeMode } from "@/types/graph";

const relationshipColors: Record<ThemeMode, Record<RelationshipType, string>> = {
  light: {
    colleague: "#2563eb",
    friend: "#059669",
    family: "#dc2626",
    advisor: "#7c3aed",
    investor: "#ea580c",
    client: "#0891b2",
    vendor: "#65a30d",
    partner: "#be185d",
    mentor: "#9333ea",
    alumni: "#475569",
  },
  dark: {
    colleague: "#60a5fa",
    friend: "#34d399",
    family: "#f87171",
    advisor: "#a78bfa",
    investor: "#fb923c",
    client: "#22d3ee",
    vendor: "#a3e635",
    partner: "#f472b6",
    mentor: "#c084fc",
    alumni: "#94a3b8",
  },
};

export function getRelationshipColor(
  type: RelationshipType,
  theme: ThemeMode
): string {
  return relationshipColors[theme][type] ?? "#94a3b8";
}

export function getNodeColor(
  degree: number,
  isRoot: boolean,
  theme: ThemeMode
): string {
  if (isRoot) return theme === "dark" ? "#fbbf24" : "#d97706";

  const degreeColors: Record<ThemeMode, Record<number, string>> = {
    light: {
      1: "#3b82f6",
      2: "#6366f1",
      3: "#8b5cf6",
      4: "#a78bfa",
      5: "#c4b5fd",
    },
    dark: {
      1: "#60a5fa",
      2: "#818cf8",
      3: "#a78bfa",
      4: "#c4b5fd",
      5: "#ddd6fe",
    },
  };

  return degreeColors[theme][degree] ?? "#94a3b8";
}

export function getNodeSize(connectionCount: number, isRoot: boolean): number {
  if (isRoot) return 12;
  return Math.max(3, Math.min(10, 3 + Math.log2(connectionCount + 1) * 1.5));
}

export function getLinkWidth(strength: number): number {
  return Math.max(0.5, strength * 3);
}

export function getLinkOpacity(degree: number): number {
  return Math.max(0.15, 1 - degree * 0.18);
}

export function getBackgroundColor(theme: ThemeMode): string {
  return theme === "dark" ? "#0f172a" : "#faf9f6";
}

export function getTextColor(theme: ThemeMode): string {
  return theme === "dark" ? "#e2e8f0" : "#1e293b";
}

export function getPanelBackground(theme: ThemeMode): string {
  return theme === "dark"
    ? "rgba(30, 41, 59, 0.95)"
    : "rgba(255, 255, 255, 0.95)";
}

export function getBorderColor(theme: ThemeMode): string {
  return theme === "dark" ? "rgba(148, 163, 184, 0.2)" : "rgba(0, 0, 0, 0.1)";
}
