"use client";

import { useState, useEffect, useMemo, type ReactNode } from "react";
import type {
  CustomerType,
  ThemeMode,
  RelationshipTypeConfig,
  RelationshipTypesConfig,
} from "@/types/graph";

export interface RelationshipConfig {
  types: RelationshipTypeConfig[];
  allTypes: string[];
  getColor: (typeId: string, theme: ThemeMode) => string;
  getLabel: (typeId: string) => string;
  resolveFilterType: (typeId: string) => string;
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

const SUBTYPE_TO_PARENT: Record<string, string> = {
  "beneficial-owner": "CPT_BENOWNER",
  "authorized-representative": "CPT_AUTHREP",
  "authorized-signatory": "CPT_AUTHSIG",
  "personal-relationship": "CPT_PERSREL",
  "business-relationship": "CPT_BIZREL",
  "business-client": "CPT_BIZREL",
  "business-vendor": "CPT_BIZREL",
  "business-partner": "CPT_BIZREL",
  "business-employer": "CPT_BIZREL",
  "business-colleague": "CPT_BIZREL",
  "joint-holder-or": "JOINT_HOLDER",
  "joint-holder-and": "JOINT_HOLDER",
};

const SUBTYPE_LABELS: Record<string, string> = {
  "beneficial-owner": "Beneficial Owner",
  "authorized-representative": "Authorized Representative",
  "authorized-signatory": "Authorized Signatory",
  "personal-relationship": "Personal Relationship",
  "business-relationship": "Business Relationship",
  "joint-holder-or": "Joint Holder (OR)",
  "joint-holder-and": "Joint Holder (AND)",
  "RT-SPOUSE": "Spouse",
  "RT-RELATIVE": "Relative",
  "RT-CHILD": "Child",
  "RT-PARENT": "Parent",
  "RT-GUARDIAN": "Guardian",
  "RT-WARD": "Ward",
  "RT-PARTNER": "Common Law Partner",
  "RT-BUSASSOC": "Business Associate",
  "RT-ATTORNEY": "Attorney in-Fact",
  "RT-PER": "PERA",
  "BRT_C": "Customer",
  "BRT_S": "Supplier",
  "BRT_JV": "Joint Venture",
};

function resolveParentType(typeId: string): string | undefined {
  if (SUBTYPE_TO_PARENT[typeId]) return SUBTYPE_TO_PARENT[typeId];
  if (typeId.startsWith("RT-")) return "CPT_PERSREL";
  if (typeId.startsWith("BRT_")) return "CPT_BIZREL";
  if (typeId.startsWith("business-")) return "CPT_BIZREL";
  return undefined;
}

function resolveFilterType(typeId: string): string {
  return resolveParentType(typeId) ?? typeId;
}

const EMPTY_CONFIG: RelationshipConfig = {
  types: [],
  allTypes: [],
  getColor: () => DEFAULT_COLOR,
  getLabel: (typeId: string) => typeId,
  resolveFilterType,
  formatTooltip: (_typeId, _hType, neighborName) => neighborName,
};

function buildConfig(data: RelationshipTypesConfig): RelationshipConfig {
  const typeMap = new Map<string, RelationshipTypeConfig>();
  const allTypes: string[] = [];

  for (const t of data.types) {
    typeMap.set(t.id, t);
    allTypes.push(t.id);
  }

  const getColor = (typeId: string, theme: ThemeMode): string => {
    const tc = typeMap.get(typeId);
    if (tc) return theme === "dark" ? tc.colors.dark : tc.colors.light;
    const parent = resolveParentType(typeId);
    if (parent) {
      const pc = typeMap.get(parent);
      if (pc) return theme === "dark" ? pc.colors.dark : pc.colors.light;
    }
    return DEFAULT_COLOR;
  };

  const getLabel = (typeId: string): string => {
    const tc = typeMap.get(typeId);
    if (tc) return tc.label;
    return SUBTYPE_LABELS[typeId] ?? typeId;
  };

  const formatTooltip = (
    typeId: string,
    hoveredType: CustomerType,
    neighborName: string,
    neighborType: CustomerType,
    hoveredName: string,
    isDark: boolean
  ): ReactNode => {
    let tc = typeMap.get(typeId);
    if (!tc) {
      const parent = resolveParentType(typeId);
      if (parent) tc = typeMap.get(parent);
    }
    if (!tc) return neighborName;

    const label = SUBTYPE_LABELS[typeId] ?? tc.label;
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
      { label, neighbor: neighborName, hoveredName },
      emphColor
    );
  };

  return {
    types: data.types,
    allTypes,
    getColor,
    getLabel,
    resolveFilterType,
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
