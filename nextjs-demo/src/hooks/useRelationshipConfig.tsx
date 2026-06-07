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
  getDirectionalLabel: (typeId: string, isHoveredSource: boolean) => string;
  formatTooltip: (
    typeId: string,
    hoveredType: CustomerType,
    neighborName: string,
    neighborType: CustomerType,
    hoveredName: string,
    isDark: boolean,
    isHoveredSource?: boolean
  ) => ReactNode;
}

const DEFAULT_COLOR = "#94a3b8";

const SUBTYPE_TO_PARENT: Record<string, string> = {
  "CPT_BENOWNER": "CPT_BENOWNER",
  "CPT_AUTHREP": "CPT_AUTHREP",
  "CPT_AUTHSIG": "CPT_AUTHSIG",
  "CPT_PERSREL": "CPT_PERSREL",
  "RT-SPOUSE": "CPT_PERSREL",
  "RT-RELATIVE": "CPT_PERSREL",
  "RT-CHILD": "CPT_PERSREL",
  "RT-PARENT": "CPT_PERSREL",
  "RT-GUARDIAN": "CPT_PERSREL",
  "RT-WARD": "CPT_PERSREL",
  "RT-PARTNER": "CPT_PERSREL",
  "RT-PER": "CPT_PERSREL",
  "CPT_BIZREL": "CPT_BIZREL",
  "BRT_C": "CPT_BIZREL",
  "BRT_S": "CPT_BIZREL",
  "BRT_JV": "CPT_BIZREL",
  "RT-BUSASSOC": "CPT_BIZREL",
  "RT-ATTORNEY": "CPT_BIZREL",
  "JOINT_HOLDER": "JOINT_HOLDER",
  "JOINT_HOLDER_OR": "JOINT_HOLDER",
  "JOINT_HOLDER_AND": "JOINT_HOLDER",
};

const SUBTYPE_LABELS: Record<string, string> = {
  "CPT_BENOWNER": "Beneficial Owner",
  "CPT_AUTHREP": "Authorized Representative",
  "CPT_AUTHSIG": "Authorized Signatory",
  "CPT_PERSREL": "Personal Relationship",
  "CPT_BIZREL": "Business Relationship",
  "JOINT_HOLDER_OR": "Joint Holder (OR)",
  "JOINT_HOLDER_AND": "Joint Holder (AND)",
  "RT-SPOUSE": "Spouse",
  "RT-RELATIVE": "Relative",
  "RT-CHILD": "Child",
  "RT-PARENT": "Parent",
  "RT-GUARDIAN": "Guardian",
  "RT-WARD": "Ward",
  "RT-PARTNER": "Common Law Partner",
  "RT-BUSASSOC": "Business Associate",
  "RT-ATTORNEY": "Attorney in-Fact",
  "RT-PER": "Personal Equity and Retirement Account (PERA)",
  "BRT_C": "Customer",
  "BRT_S": "Supplier",
  "BRT_JV": "Joint Venture",
};

// When hovered node is the TARGET (not the original source), use reverse labels
// These are used as standalone phrases: "{reverseLabel} of {neighbor}" is NOT used
const REVERSE_LABELS: Record<string, string> = {
  "RT-CHILD": "Parent of",
  "RT-PARENT": "Child of",
  "RT-GUARDIAN": "Ward of",
  "RT-WARD": "Guardian of",
  "RT-BUSASSOC": "Business associate of",
  "RT-ATTORNEY": "Represented by",
  "CPT_BENOWNER": "Beneficial owner of",
  "CPT_AUTHREP": "Representative of",
  "CPT_AUTHSIG": "Signatory of",
  "BRT_C": "Customer of",
  "BRT_S": "Supplier of",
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
  getDirectionalLabel: (typeId: string) => typeId,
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

  const getDirectionalLabel = (typeId: string, isHoveredSource: boolean): string => {
    if (isHoveredSource) {
      return SUBTYPE_LABELS[typeId] ?? getLabel(typeId);
    }
    return REVERSE_LABELS[typeId] ?? SUBTYPE_LABELS[typeId] ?? getLabel(typeId);
  };

  const formatTooltip = (
    typeId: string,
    hoveredType: CustomerType,
    neighborName: string,
    neighborType: CustomerType,
    hoveredName: string,
    isDark: boolean,
    isHoveredSource?: boolean
  ): ReactNode => {
    let tc = typeMap.get(typeId);
    if (!tc) {
      const parent = resolveParentType(typeId);
      if (parent) tc = typeMap.get(parent);
    }
    if (!tc) return neighborName;

    const isSource = isHoveredSource !== false;
    const reverseLabel = !isSource ? REVERSE_LABELS[typeId] : undefined;

    // When a reverse label exists, render directly without template to avoid
    // broken grammar like "Owned by of Miguel Lim"
    if (reverseLabel) {
      const emphColor = isDark ? "#cbd5e1" : "#475569";
      return <>
        <span style={{ color: emphColor }}>{reverseLabel}</span>{" "}
        {neighborName}
      </>;
    }

    const label = getDirectionalLabel(typeId, isSource);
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
    getDirectionalLabel,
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
