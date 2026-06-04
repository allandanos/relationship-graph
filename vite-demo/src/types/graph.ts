export type CustomerType = "retail" | "commercial";

export type RelationshipType = string;

export interface RelationshipTypeConfig {
  id: string;
  label: string;
  colors: { light: string; dark: string };
  tooltip: {
    default: string;
    commercialToRetail?: string;
    retailToCommercial?: string;
  };
}

export interface RelationshipCategoryConfig {
  id: string;
  label: string;
  types: RelationshipTypeConfig[];
}

export interface RelationshipTypesConfig {
  categories: RelationshipCategoryConfig[];
}

export interface CustomerNode {
  id: string;
  name: string;
  email?: string;
  avatar?: string;
  type: CustomerType;
  tags?: string[];
  metadata?: Record<string, string>;
  degree?: number;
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
  totalReachable: number;
  degree1Total: number;
  degree1TotalPages: number;
  degree1CurrentPage: number;
  focalCustomer: string;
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
