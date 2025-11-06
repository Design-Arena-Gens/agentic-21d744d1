export type KnowledgeNodeKind =
  | "character"
  | "concept"
  | "dialogue"
  | "location"
  | "artifact"
  | "theme"
  | "myth"
  | "event";

export interface KnowledgeNode {
  id: string;
  name: string;
  kind: KnowledgeNodeKind;
  summary: string;
  motifs: string[];
  createdAt: string;
  resonance: number;
}

export interface KnowledgeLink {
  id: string;
  source: string;
  target: string;
  relationship: string;
  significance: number;
}

export interface SwarmAgent {
  id: string;
  codename: string;
  focus: string;
  domain: string;
  method: string;
  cryptoKey: string;
}

export interface OrchestratorResponse {
  orchestrator: {
    codename: string;
    cryptoKey: string;
  };
  selectedAgents: SwarmAgent[];
  highlightedNodes: KnowledgeNode[];
  summary: string;
  nextSteps: string[];
}
