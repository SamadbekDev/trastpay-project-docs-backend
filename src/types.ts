export type ServiceStatus = 'stable' | 'beta' | 'deprecated';

export interface DocPage {
  id: string;
  slug: string;
  title: string;
  category: string;
  content: string;
  updatedAt: string;
  author: string;
}

export interface ChangelogEntry {
  version: string;
  date: string;
  type: 'major' | 'minor' | 'patch';
  changes: string[];
}

export interface ApiSpecEntry {
  id: string;
  name: string;
  version: string;
  yaml: string;
  updatedAt: string;
}

export interface DiagramEntry {
  id: string;
  name: string;
  description?: string;
  mermaidCode: string;
  nodePositions: Record<string, { x: number; y: number; width?: number; height?: number }>;
  nodeMetadata: Record<string, { note?: string; color?: string }>;
  edgeMetadata: Record<string, { note?: string; color?: string; label?: string }>;
  createdAt: string;
  updatedAt: string;
}

export interface Microservice {
  id: string;
  slug: string;
  name: string;
  description: string;
  version: string;
  status: ServiceStatus;
  techStack: string[];
  baseUrl: string;
  ownerTeam: string;
  docs: DocPage[];
  openApiYaml: string;
  openApiSpecs?: ApiSpecEntry[];
  diagrams?: DiagramEntry[];
  changelog: ChangelogEntry[];
}

export interface Project {
  id: string;
  slug: string;
  name: string;
  description: string;
  accentColor: string;
  badge: string;
  version: string;
  repoUrl?: string;
  microservices: Microservice[];
}

export interface DatabaseSchema {
  projects: Project[];
  updatedAt: string;
}
