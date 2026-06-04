"use client";

import type { CustomerNode, ThemeMode } from "@/types/graph";
import { useBreakpoint } from "@/hooks/useBreakpoint";

interface NodeDetailProps {
  node: CustomerNode | null;
  neighborCount: number;
  degree: number;
  theme: ThemeMode;
  onClose: () => void;
}

const RETAIL_FIELDS: Record<string, string> = {
  mobileNumber: "Mobile",
  tinId: "TIN",
  birthDate: "Birth Date",
  nationality: "Nationality",
  sex: "Sex",
  civilStatus: "Civil Status",
  jobTitle: "Job Title",
  employer: "Employer",
  address: "Address",
  customerStatus: "Status",
  joinedAt: "Member Since",
};

const COMMERCIAL_FIELDS: Record<string, string> = {
  tin: "TIN",
  registeredDate: "Registered",
  countryRegistered: "Country",
  secRegistration: "SEC Registration",
  natureBusiness: "Nature of Business",
  businessSize: "Business Size",
  customerStatus: "Status",
  joinedAt: "Member Since",
};

const FIELD_ORDER: Record<string, string[]> = {
  retail: [
    "mobileNumber", "tinId", "birthDate", "nationality", "sex",
    "civilStatus", "jobTitle", "employer", "address",
    "customerStatus", "joinedAt",
  ],
  commercial: [
    "tin", "registeredDate", "countryRegistered", "secRegistration",
    "natureBusiness", "businessSize", "customerStatus", "joinedAt",
  ],
};

function DetailField({
  label,
  value,
  isDark,
}: {
  label: string;
  value: string;
  isDark: boolean;
}) {
  return (
    <div
      style={{
        display: "flex",
        justifyContent: "space-between",
        alignItems: "flex-start",
        padding: "5px 0",
        gap: 8,
      }}
    >
      <span
        style={{
          fontSize: 11,
          color: isDark ? "#64748b" : "#94a3b8",
          minWidth: 80,
          flexShrink: 0,
        }}
      >
        {label}
      </span>
      <span
        style={{
          fontSize: 12,
          color: isDark ? "#e2e8f0" : "#1e293b",
          fontWeight: 500,
          textAlign: "right",
          wordBreak: "break-word",
        }}
      >
        {value}
      </span>
    </div>
  );
}

export default function NodeDetail({
  node,
  neighborCount,
  degree,
  theme,
  onClose,
}: NodeDetailProps) {
  const { isMobile } = useBreakpoint();

  if (!node) return null;

  const isDark = theme === "dark";

  const initials = node.name
    .split(" ")
    .map((n) => n[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);

  const fields =
    node.type === "commercial" ? COMMERCIAL_FIELDS : RETAIL_FIELDS;
  const orderedKeys = FIELD_ORDER[node.type] || FIELD_ORDER.retail;

  const details = orderedKeys.filter(
    (key) => node.metadata?.[key] && node.metadata[key] !== ""
  );

  const mobilePanelStyle: React.CSSProperties = {
    position: "fixed",
    bottom: 0,
    left: 0,
    right: 0,
    width: "100%",
    maxHeight: "60vh",
    overflowY: "auto",
    borderRadius: "12px 12px 0 0",
    border: `1px solid ${isDark ? "rgba(148,163,184,0.2)" : "rgba(0,0,0,0.1)"}`,
    background: isDark
      ? "rgba(30,41,59,0.97)"
      : "rgba(255,255,255,0.97)",
    backdropFilter: "blur(12px)",
    zIndex: 15,
  };

  const desktopPanelStyle: React.CSSProperties = {
    position: "absolute",
    top: 16,
    right: 16,
    width: 280,
    borderRadius: 12,
    border: `1px solid ${isDark ? "rgba(148,163,184,0.2)" : "rgba(0,0,0,0.1)"}`,
    background: isDark
      ? "rgba(30,41,59,0.95)"
      : "rgba(255,255,255,0.95)",
    backdropFilter: "blur(12px)",
    zIndex: 10,
    overflow: "hidden",
  };

  const panelStyle = isMobile ? mobilePanelStyle : desktopPanelStyle;

  return (
    <div style={panelStyle}>
      {isMobile && (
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
      )}

      {/* Header */}
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          padding: "12px 16px",
          borderBottom: `1px solid ${isDark ? "rgba(148,163,184,0.1)" : "rgba(0,0,0,0.05)"}`,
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
          Customer Detail
        </span>
        <button
          onClick={onClose}
          style={{
            background: isMobile
              ? isDark
                ? "rgba(148,163,184,0.1)"
                : "rgba(0,0,0,0.05)"
              : "none",
            border: "none",
            color: isDark ? "#94a3b8" : "#64748b",
            cursor: "pointer",
            fontSize: 16,
            lineHeight: 1,
            padding: isMobile ? 8 : 0,
            borderRadius: isMobile ? 6 : 0,
            minWidth: isMobile ? 36 : undefined,
            minHeight: isMobile ? 36 : undefined,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          ×
        </button>
      </div>

      {/* Avatar + Name + ID */}
      <div
        style={{
          padding: "16px",
          display: "flex",
          alignItems: "center",
          gap: 12,
        }}
      >
        {node.avatar ? (
          <img
            src={node.avatar}
            alt={node.name}
            style={{
              width: 48,
              height: 48,
              borderRadius: 12,
              objectFit: "cover",
            }}
          />
        ) : (
          <div
            style={{
              width: 48,
              height: 48,
              borderRadius: 12,
              background: isDark
                ? "linear-gradient(135deg, #3b82f6, #8b5cf6)"
                : "linear-gradient(135deg, #2563eb, #7c3aed)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              color: "#fff",
              fontWeight: 700,
              fontSize: 16,
            }}
          >
            {initials}
          </div>
        )}
        <div style={{ flex: 1, minWidth: 0 }}>
          <div
            style={{
              fontWeight: 600,
              fontSize: 15,
              color: isDark ? "#f1f5f9" : "#0f172a",
              overflow: "hidden",
              textOverflow: "ellipsis",
              whiteSpace: "nowrap",
            }}
          >
            {node.name}
          </div>
          {node.email && (
            <div
              style={{
                fontSize: 12,
                color: isDark ? "#94a3b8" : "#64748b",
                marginTop: 2,
                overflow: "hidden",
                textOverflow: "ellipsis",
                whiteSpace: "nowrap",
              }}
            >
              {node.email}
            </div>
          )}
          <div
            style={{
              fontSize: 11,
              color: isDark ? "#475569" : "#94a3b8",
              marginTop: 2,
              fontFamily: "monospace",
            }}
          >
            {node.id}
          </div>
        </div>
      </div>

      {/* Stats row */}
      <div
        style={{
          display: "flex",
          gap: 1,
          margin: "0 16px",
          borderRadius: 8,
          overflow: "hidden",
        }}
      >
        <div
          style={{
            flex: 1,
            padding: "10px 0",
            textAlign: "center",
            background: isDark
              ? "rgba(51,65,85,0.5)"
              : "rgba(241,245,249,1)",
          }}
        >
          <div
            style={{
              fontSize: 18,
              fontWeight: 700,
              color: isDark ? "#60a5fa" : "#3b82f6",
            }}
          >
            {neighborCount}
          </div>
          <div
            style={{
              fontSize: 10,
              color: isDark ? "#94a3b8" : "#64748b",
              textTransform: "uppercase",
              letterSpacing: "0.3px",
            }}
          >
            Connections
          </div>
        </div>
        <div
          style={{
            flex: 1,
            padding: "10px 0",
            textAlign: "center",
            background: isDark
              ? "rgba(51,65,85,0.5)"
              : "rgba(241,245,249,1)",
          }}
        >
          <div
            style={{
              fontSize: 18,
              fontWeight: 700,
              color: "#019ED8",
            }}
          >
            {degree}
          </div>
          <div
            style={{
              fontSize: 10,
              color: isDark ? "#94a3b8" : "#64748b",
              textTransform: "uppercase",
              letterSpacing: "0.3px",
            }}
          >
            Degree
          </div>
        </div>
      </div>

      {/* Type-specific details */}
      {details.length > 0 && (
        <div style={{ padding: "12px 16px" }}>
          <div
            style={{
              fontSize: 10,
              fontWeight: 600,
              color: isDark ? "#475569" : "#94a3b8",
              textTransform: "uppercase",
              letterSpacing: "0.5px",
              marginBottom: 6,
            }}
          >
            {node.type === "commercial" ? "Business Info" : "Personal Info"}
          </div>
          {details.map((key) => (
            <DetailField
              key={key}
              label={fields[key]}
              value={node.metadata![key]}
              isDark={isDark}
            />
          ))}
        </div>
      )}

      {/* Tags */}
      {node.tags && node.tags.length > 0 && (
        <div
          style={{
            padding: "0 16px 16px",
            display: "flex",
            gap: 6,
            flexWrap: "wrap",
          }}
        >
          {node.tags.map((tag) => (
            <span
              key={tag}
              style={{
                padding: "3px 10px",
                borderRadius: 99,
                fontSize: 11,
                fontWeight: 500,
                background: isDark
                  ? "rgba(96,165,250,0.15)"
                  : "rgba(59,130,246,0.1)",
                color: isDark ? "#60a5fa" : "#2563eb",
              }}
            >
              {tag}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
