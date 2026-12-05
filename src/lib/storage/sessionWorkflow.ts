import type { WorkflowData } from "@/types/graph";

const STORAGE_PREFIX = "zeroth_workflow_";

export function cacheWorkflowLocally(workflow: WorkflowData): void {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.setItem(
      `${STORAGE_PREFIX}${workflow.id}`,
      JSON.stringify(workflow)
    );
  } catch {
    // Ignore quota errors gracefully
  }
}

export function loadWorkflowLocally(id: string): WorkflowData | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.sessionStorage.getItem(`${STORAGE_PREFIX}${id}`);
    if (!raw) return null;
    return JSON.parse(raw) as WorkflowData;
  } catch {
    return null;
  }
}
