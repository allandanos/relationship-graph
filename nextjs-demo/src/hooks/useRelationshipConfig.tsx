"use client";

import { useState, useEffect, useMemo, type ReactNode } from "react";
import type {
  CustomerType,
  ThemeMode,
  RelationshipTypeConfig,
  RelationshipCategoryConfig,
  RelationshipTypesConfig,
} from "@/types/graph";

export interface RelationshipConfig {
  categories: RelationshipCategoryConfig[];
  allTypes: string[];
  getColor: (typeId: string, theme: ThemeMode) => string;
  getLabel: (typeId: string) => string;
  getCategoryForType: (typeId: string) => RelationshipCategoryConfig | undefined;
  formatTooltip: (
    typeId: string,
    hoveredType: CustomerType,
    neighborName: string,
    neighborType: CustomerType,
    hoveredName: string,
    isDark: boolean
  ) => ReactNode;
}

const DEFAULT_COLOR = "#94a3b8";

const EMPTY_CONFIG: RelationshipConfig = {
  categories: [],
  allTypes: [],
  getColor: () => DEFAULT_COLOR,
  getLabel: (typeId: string) => typeId,
  getCategoryForType: () => undefined,
  formatTooltip: (_typeId, _hType, neighborName) => neighborName,
};

function buildConfig(data: RelationshipTypesConfig): RelationshipConfig {
  const typeMap = new Map<string, RelationshipTypeConfig>();
  const categoryForType = new Map<string, RelationshipCategoryConfig>();
  const allTypes: string[] = [];

  for (const cat of data.categories) {
    for (const t of cat.types) {
      typeMap.set(t.id, t);
      categoryForType.set(t.id, cat);
      allTypes.push(t.id);
    }
  }

  const getColor = (typeId: string, theme: ThemeMode): string => {
    const tc = typeMap.get(typeId);
    if (!tc) return DEFAULT_COLOR;
    return theme === "dark" ? tc.colors.dark : tc.colors.light;
  };

  const getLabel = (typeId: string): string => {
    const tc = typeMap.get(typeId);
    return tc?.label ?? typeId;
  };

  const getCategoryForType = (
    typeId: string
  ): RelationshipCategoryConfig | undefined => {
    return categoryForType.get(typeId);
  };

  const formatTooltip = (
    typeId: string,
    hoveredType: CustomerType,
    neighborName: string,
    neighborType: CustomerType,
    hoveredName: string,
    isDark: boolean
  ): ReactNode => {
    const tc = typeMap.get(typeId);
    if (!tc) return neighborName;

    let template = tc.tooltip.default;

    if (
      hoveredType === "commercial" &&
      neighborType === "retail" &&
      tc.tooltip.commercialToRetail
    ) {
      template = tc.tooltip.commercialToRetail;
    } else if (
      hoveredType === "retail" &&
      neighborType === "commercial" &&
      tc.tooltip.retailToCommercial
    ) {
      template = tc.tooltip.retailToCommercial;
    }

    const emphColor = isDark ? "#cbd5e1" : "#475569";

    return parseTemplate(
      template,
      { label: tc.label, neighbor: neighborName, hoveredName },
      emphColor
    );
  };

  return {
    categories: data.categories,
    allTypes,
    getColor,
    getLabel,
    getCategoryForType,
    formatTooltip,
  };
}

function parseTemplate(
  template: string,
  vars: { label: string; neighbor: string; hoveredName: string },
  emphColor: string
): ReactNode {
  const parts: ReactNode[] = [];
  const regex = /(\{label\}|\{neighbor\}|\{hoveredName\}|\*([^*]+)\*)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let key = 0;

  while ((match = regex.exec(template)) !== null) {
    if (match.index > lastIndex) {
      parts.push(template.slice(lastIndex, match.index));
    }
    const full = match[0];
    if (full === "{label}") {
      parts.push(
        <span key={key++} style={{ color: emphColor }}>
          {vars.label}
        </span>
      );
    } else if (full === "{neighbor}") {
      parts.push(vars.neighbor);
    } else if (full === "{hoveredName}") {
      parts.push(vars.hoveredName);
    } else if (full.startsWith("*") && full.endsWith("*")) {
      parts.push(
        <span key={key++} style={{ color: emphColor }}>
          {match[2]}
        </span>
      );
    }
    lastIndex = match.index + full.length;
  }

  if (lastIndex < template.length) {
    parts.push(template.slice(lastIndex));
  }

  return <>{parts}</>;
}

const API_URL = process.env.NEXT_PUBLIC_API_URL || "";

export function useRelationshipConfig(): RelationshipConfig {
  const [data, setData] = useState<RelationshipTypesConfig | null>(null);

  useEffect(() => {
    const url = API_URL
      ? `${API_URL}/relationship-types`
      : "/relationship-types.json";

    fetch(url)
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json();
      })
      .then((json: RelationshipTypesConfig) => setData(json))
      .catch(() => setData(null));
  }, []);

  return useMemo(() => {
    if (!data) return EMPTY_CONFIG;
    return buildConfig(data);
  }, [data]);
}
