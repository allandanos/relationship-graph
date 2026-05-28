export type CustomerType = "retail" | "commercial";

export type RelationshipCategory =
  | "related-party"
  | "joint-holder"
  | "business-external"
  | "business-internal";

export type RelationshipType =
  // Related Parties
  | "personal-relationship"
  | "authorized-representative"
  | "authorized-signatory"
  | "beneficial-owner"
  // Joint Holders
  | "joint-holder-or"
  | "joint-holder-and"
  // Business — External
  | "business-client"
  | "business-vendor"
  | "business-partner"
  // Business — Internal
  | "business-employer"
  | "business-colleague";

export const RELATIONSHIP_CATEGORY: Record<RelationshipType, RelationshipCategory> = {
  "personal-relationship": "related-party",
  "authorized-representative": "related-party",
  "authorized-signatory": "related-party",
  "beneficial-owner": "related-party",
  "joint-holder-or": "joint-holder",
  "joint-holder-and": "joint-holder",
  "business-client": "business-external",
  "business-vendor": "business-external",
  "business-partner": "business-external",
  "business-employer": "business-internal",
  "business-colleague": "business-internal",
};

export const RELATIONSHIP_LABELS: Record<RelationshipType, string> = {
  "personal-relationship": "Personal Relationship",
  "authorized-representative": "Authorized Representative",
  "authorized-signatory": "Authorized Signatory",
  "beneficial-owner": "Beneficial Owner",
  "joint-holder-or": "Joint Holder (OR)",
  "joint-holder-and": "Joint Holder (AND)",
  "business-client": "Client / Customer",
  "business-vendor": "Vendor / Supplier",
  "business-partner": "B2B Partner",
  "business-employer": "Employer / Employee",
  "business-colleague": "Colleague / Peer",
};

export const CATEGORY_GROUPS: Array<{
  category: RelationshipCategory;
  label: string;
  types: RelationshipType[];
}> = [
  {
    category: "related-party",
    label: "Related Parties",
    types: [
      "personal-relationship",
      "authorized-representative",
      "authorized-signatory",
      "beneficial-owner",
    ],
  },
  {
    category: "joint-holder",
    label: "Joint Holders",
    types: ["joint-holder-or", "joint-holder-and"],
  },
  {
    category: "business-external",
    label: "Business — External",
    types: ["business-client", "business-vendor", "business-partner"],
  },
  {
    category: "business-internal",
    label: "Business — Internal",
    types: ["business-employer", "business-colleague"],
  },
];

export interface CustomerNode {
  id: string;
  name: string;
  email?: string;
  avatar?: string;
  type: CustomerType;
  tags?: string[];
  metadata?: Record<string, string>;
}

export interface RelationshipLink {
  source: string;
  target: string;
  type: RelationshipType;
  strength: number;
  since?: string;
  metadata?: Record<string, string>;
}

export interface GraphMeta {
  totalNodes: number;
  totalLinks: number;
  maxDepth: number;
  degreeDistribution: Record<string, number>;
}

export interface GraphPayload {
  version: string;
  generatedAt: string;
  rootCustomer: string;
  nodes: CustomerNode[];
  links: RelationshipLink[];
  meta: GraphMeta;
}

export interface GraphNodeRender extends CustomerNode {
  degree: number;
  connectionCount: number;
  val: number;
  color: string;
}

export interface GraphLinkRender extends RelationshipLink {
  color: string;
  width: number;
  opacity: number;
}

export type ViewMode = "2d" | "3d";
export type ThemeMode = "light" | "dark";
