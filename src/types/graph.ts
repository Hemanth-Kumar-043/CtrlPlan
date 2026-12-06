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
  /** Which documents the two values came from (e.g. "Aadhaar Card"). */
  doc1Name?: string;
  doc2Name?: string;
}

/**
 * Per-document verdict: is this really the document the user said it was, and is it readable?
 */
export interface DocumentCheck {
  label: string; // what the user was asked for, e.g. "Aadhaar Card"
  detectedType: string; // what the model actually sees, e.g. "PAN Card"
  isExpectedType: boolean;
  isReadable: boolean;
  note: string;
  /** Does this upload satisfy the current Bengaluru/Karnataka rules for this document? */
  meetsCurrentRules?: boolean;
  /** Which rule it breaks (e.g. "Utility bill is older than 3 months"), or empty when it passes. */
  ruleIssue?: string;
}

/** One document the citizen could submit instead of / as the requested one. */
export interface AcceptedOption {
  name: string;
  /** Short practical note, e.g. "Original + one self-attested photocopy" */
  note: string;
}

/** Current rules for ONE required document, as looked up live for Bengaluru / Karnataka. */
export interface DocRequirement {
  /** Exactly as it appears in node.requiredDocs */
  document: string;
  purpose: string;
  /** The choices the citizen has: every document type the office actually accepts for this slot. */
  acceptedOptions: AcceptedOption[];
  /** Validity / age rule, e.g. "Not older than 3 months". Empty if none applies. */
  validity: string;
  /** Copies, attestation, size or format rules. */
  format: string;
  /** Common reasons offices reject it. */
  pitfalls: string[];
  /** Act / rule / circular / portal the rule comes from, when known. */
  legalBasis: string;
}

export interface RequirementSource {
  title: string;
  uri: string;
}

export interface RequirementsResult {
  requirements: DocRequirement[];
  sources: RequirementSource[];
  /** true = backed by live Google Search results; false = general guidance only */
  grounded: boolean;
  checkedAt: string;
  jurisdiction: string;
  notice?: string;
}

export interface RequirementsRequest {
  nodeLabel: string;
  requiredDocs: string[];
  scenario?: string;
  demoMode?: boolean;
}

/**
 * Shared Document Pre-Flight Audit Result Contract
 */
export interface AuditResult {
  riskLevel: RiskLevel;
  riskScore: number; // 0 to 100
  mismatches: AuditMismatch[];
  documentChecks?: DocumentCheck[];
  summary: string;
  recommendedActions: string[];
  /** Live sources the rules were checked against (Bengaluru / Karnataka). */
  ruleSources?: RequirementSource[];
  rulesCheckedLive?: boolean;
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
  /** The document the user was asked for, e.g. "PAN Card". */
  label?: string;
  /** Which accepted option the citizen says this is, e.g. "Electricity bill (BESCOM)". */
  chosenOption?: string;
  fileName: string;
  mimeType: string;
  base64Data: string;
}

export interface AuditDocsRequest {
  nodeId?: string;
  nodeLabel: string;
  requiredDocs: string[];
  documents: AuditDocumentPayload[];
  scenario?: string;
  demoMode?: boolean;
}
