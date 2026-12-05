import type { NodeStatus, WorkflowData } from "@/types/graph";
import { getSupabaseClient } from "@/lib/supabase/client";
import { loadWorkflowLocally } from "@/lib/storage/sessionWorkflow";

export interface PlanSummary {
  id: string;
  title: string;
  createdAt: string | null;
  /** completed / total, 0-100 (same formula as the workspace) */
  readinessScore: number;
  totalNodes: number;
  /** steps the user can act on or has finished (ready + completed) */
  unlockedCount: number;
  blockedCount: number;
}

const PLAN_INDEX_PREFIX = "ctrlplan_my_plans_";
const AUDIT_COUNT_KEY = "ctrlplan_audit_count";

function summarizeStatuses(
  id: string,
  title: string,
  createdAt: string | null,
  statuses: NodeStatus[]
): PlanSummary {
  const total = statuses.length;
  const completed = statuses.filter((s) => s === "completed").length;
  return {
    id,
    title,
    createdAt,
    totalNodes: total,
    readinessScore: total ? Math.round((completed / total) * 100) : 0,
    unlockedCount: statuses.filter((s) => s === "ready" || s === "completed").length,
    blockedCount: statuses.filter((s) => s === "blocked").length,
  };
}

export function summarizeWorkflow(w: WorkflowData): PlanSummary {
  return summarizeStatuses(
    w.id,
    w.title,
    w.createdAt ?? null,
    w.nodes.map((n) => n.status)
  );
}

/* ---------- local index (works without Supabase, and as an offline cache) ---------- */

export function rememberPlanLocally(userId: string, workflow: WorkflowData): void {
  if (typeof window === "undefined") return;
  try {
    const key = `${PLAN_INDEX_PREFIX}${userId}`;
    const existing = JSON.parse(window.localStorage.getItem(key) ?? "[]") as PlanSummary[];
    const next = [
      { ...summarizeWorkflow(workflow), createdAt: workflow.createdAt ?? new Date().toISOString() },
      ...existing.filter((p) => p.id !== workflow.id),
    ].slice(0, 30);
    window.localStorage.setItem(key, JSON.stringify(next));
  } catch {
    /* storage full / blocked */
  }
}

function listLocalPlans(userId: string): PlanSummary[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = JSON.parse(
      window.localStorage.getItem(`${PLAN_INDEX_PREFIX}${userId}`) ?? "[]"
    ) as PlanSummary[];
    // Prefer the live in-tab copy (it reflects steps completed since creation)
    return raw.map((p) => {
      const live = loadWorkflowLocally(p.id);
      return live ? { ...summarizeWorkflow(live), createdAt: p.createdAt } : p;
    });
  } catch {
    return [];
  }
}

/* ---------- Supabase (workflows + graph_nodes) merged with the local index ---------- */

export async function fetchUserPlans(userId: string): Promise<PlanSummary[]> {
  const byId = new Map<string, PlanSummary>();
  for (const p of listLocalPlans(userId)) byId.set(p.id, p);

  const supabase = getSupabaseClient();
  if (supabase) {
    try {
      const { data, error } = await supabase
        .from("workflows")
        .select("id,title,created_at,graph_nodes(status)")
        .eq("user_id", userId)
        .order("created_at", { ascending: false });

      if (error) {
        // warn (not error): the dashboard still works from the local plan index, and
        // console.error would pop the Next.js dev error overlay over the page.
        console.warn(
          "[Dashboard] workflows query failed:",
          error.message,
          error.code === "42501"
            ? "(missing table GRANTs: run the grant block at the end of supabase/schema.sql)"
            : ""
        );
      } else {
        for (const row of data ?? []) {
          const statuses = ((row.graph_nodes ?? []) as { status: NodeStatus }[]).map(
            (n) => n.status
          );
          byId.set(
            row.id as string,
            summarizeStatuses(row.id as string, row.title as string, row.created_at as string, statuses)
          );
        }
      }
    } catch (err) {
      console.warn("[Dashboard] fetchUserPlans failed:", err);
    }
  }

  return [...byId.values()].sort(
    (a, b) => new Date(b.createdAt ?? 0).getTime() - new Date(a.createdAt ?? 0).getTime()
  );
}

/* ---------- document audit counter (audits are never stored, so we only count) ---------- */

export function getAuditCount(): number {
  if (typeof window === "undefined") return 0;
  try {
    return Number(window.localStorage.getItem(AUDIT_COUNT_KEY) ?? 0) || 0;
  } catch {
    return 0;
  }
}

export function incrementAuditCount(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(AUDIT_COUNT_KEY, String(getAuditCount() + 1));
  } catch {
    /* ignore */
  }
}
