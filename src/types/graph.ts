export type NodeStatus = "locked" | "ready" | "completed" | "blocked";

export type RiskLevel = "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";

export interface GraphPosition {
  x: number;
  y: number;
}

/**
 * Shared Node Contract (Priority 1 Foundation Lock)
 * Used across Member 1 (React Flow UI), Member 2 (Gemini APIs), and Member 3 (Supabase & Unlock Engine).
 */
/**
 * A cheaper / easier way to get the same step done (online instead of in person,
 * free official portal instead of an agent, etc.). Optional on every node.
 */
export interface StepAlternative {
  title: string;
  details: string;
  /** e.g. "Saves about ₹500 in agent fees" */
  savings: string;
  /** e.g. "No office visit needed" */
  effort: string;
}

export interface GraphNode {
  id: string;
  label: string;
  description: string;
  category: string; // e.g., "Hospital Desk", "Insurance TPA", "Karnataka Govt", "BBMP / Seva Sindhu", "Recovery Path"
  status: NodeStatus;
  requiredDocs: string[];
  estDays: number;
  draftedTemplate: string;
  position: GraphPosition;
  isRecoveryNode?: boolean;
  blockerReason?: string;
  alternative?: StepAlternative;
}

/**
 * Shared Directed Edge Contract
 */
export interface GraphEdge {
  id: string;
  source: string;
  target: string;
  reason: string;
  isRecoveryEdge?: boolean;
}

/**
 * Structured Field-Level Comparison returned by Gemini Vision Pre-Flight Auditor
 */
export interface AuditMismatch {
  field: "Name" | "DOB" | "Address" | "Expiry" | "Validity" | string;
  status: "MATCH" | "MISMATCH" | "MISSING";
  doc1Value: string;
  doc2Value: string;
  severity: RiskLevel;
  note: string;
}

/**
 * Shared Document Pre-Flight Audit Result Contract
 */
export interface AuditResult {
  riskLevel: RiskLevel;
  riskScore: number; // 0 to 100
  mismatches: AuditMismatch[];
  summary: string;
  recommendedActions: string[];
  auditedAt?: string;
  isDemoResponse?: boolean;
}

/**
 * Full Persisted / Active Workflow State
 */
export interface WorkflowData {
  id: string;
  title: string;
  scenarioPrompt: string;
  presetKey?: string | null;
  estimatedDaysSaved: number;
  readinessScore: number;
  nodes: GraphNode[];
  edges: GraphEdge[];
  createdAt?: string;
  updatedAt?: string;
}

/**
 * API Request & Response Contracts
 */
export interface GenerateGraphRequest {
  prompt: string;
  presetKey?: string;
  demoMode?: boolean;
  /** Owner (auth user id) so the dashboard can list "My Active Plans". */
  userId?: string;
}

export interface GenerateGraphResponse {
  workflow: WorkflowData;
  source: "gemini" | "cached-demo";
  persistedToSupabase: boolean;
}

export interface RerouteGraphRequest {
  workflowId?: string;
  nodes: GraphNode[];
  edges: GraphEdge[];
  blockedNodeId: string;
  blockerReason: string;
  demoMode?: boolean;
}

export interface RerouteGraphResponse {
  nodes: GraphNode[];
  edges: GraphEdge[];
  injectedNodeIds: string[];
  explanation: string;
  readinessScore: number;
  source: "gemini" | "cached-demo";
}

export interface AuditDocumentPayload {
  fileName: string;
  mimeType: string;
  base64Data: string;
}

export interface AuditDocsRequest {
  nodeId?: string;
  nodeLabel: string;
  requiredDocs: string[];
  documents: AuditDocumentPayload[];
  demoMode?: boolean;
}
