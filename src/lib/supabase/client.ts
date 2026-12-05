import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { GraphEdge, GraphNode, NodeStatus, WorkflowData } from "@/types/graph";
import {
  calculateEstimatedDaysSaved,
  calculateReadinessScore,
  recomputeGraphStates,
} from "@/lib/graph/stateMachine";

let cachedClient: SupabaseClient | null = null;

/**
 * Insert graph_nodes rows. If the optional `alternative` column has not been migrated yet,
 * retry without it so the plan still saves (alternatives then only live in the session copy).
 */
async function insertNodeRows(
  supabase: NonNullable<ReturnType<typeof getSupabaseClient>>,
  rows: Record<string, unknown>[]
) {
  const first = await supabase.from("graph_nodes").insert(rows);
  if (first.error && /alternative/i.test(first.error.message)) {
    console.warn(
      "[Supabase] graph_nodes.alternative column missing; run the v2.2 migration in supabase/schema.sql. Saving without it."
    );
    return supabase
      .from("graph_nodes")
      .insert(rows.map(({ alternative: _alt, ...rest }) => rest));
  }
  return first;
}

export function isSupabaseConfigured(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  );
}

export function getSupabaseClient(): SupabaseClient | null {
  if (!isSupabaseConfigured()) return null;
  if (!cachedClient) {
    cachedClient = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
    );
  }
  return cachedClient;
}

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isUuid(value: string): boolean {
  return UUID_REGEX.test(value);
}

export async function saveWorkflowToSupabase(
  workflow: Omit<WorkflowData, "id">,
  ownerId?: string | null
): Promise<WorkflowData | null> {
  const supabase = getSupabaseClient();
  if (!supabase) return null;

  try {
    const { data: wfRow, error: wfError } = await supabase
      .from("workflows")
      .insert({
        title: workflow.title,
        scenario_prompt: workflow.scenarioPrompt,
        preset_key: workflow.presetKey ?? null,
        estimated_days_saved: workflow.estimatedDaysSaved,
        readiness_score: workflow.readinessScore,
        ...(ownerId ? { user_id: ownerId } : {}),
      })
      .select("*")
      .single();

    if (wfError || !wfRow) {
      console.error("[Supabase] workflows insert error:", wfError?.message);
      return null;
    }

    const workflowId = wfRow.id as string;

    if (workflow.nodes.length > 0) {
      const nodeRows = workflow.nodes.map((n) => ({
        workflow_id: workflowId,
        node_key: n.id,
        label: n.label,
        description: n.description,
        category: n.category,
        status: n.status,
        required_docs: n.requiredDocs,
        est_days: n.estDays,
        drafted_template: n.draftedTemplate,
        is_recovery_node: Boolean(n.isRecoveryNode),
        blocker_reason: n.blockerReason ?? null,
        alternative: n.alternative ?? null,
        position_x: n.position.x,
        position_y: n.position.y,
      }));

      const { error: nodesErr } = await insertNodeRows(supabase, nodeRows);
      if (nodesErr) {
        console.error("[Supabase] graph_nodes insert error:", nodesErr.message);
      }
    }

    if (workflow.edges.length > 0) {
      const edgeRows = workflow.edges.map((e) => ({
        workflow_id: workflowId,
        edge_key: e.id,
        source_node_key: e.source,
        target_node_key: e.target,
        reason: e.reason,
        is_recovery_edge: Boolean(e.isRecoveryEdge),
      }));

      const { error: edgesErr } = await supabase
        .from("graph_edges")
        .insert(edgeRows);
      if (edgesErr) {
        console.error("[Supabase] graph_edges insert error:", edgesErr.message);
      }
    }

    return {
      ...workflow,
      id: workflowId,
      createdAt: wfRow.created_at,
      updatedAt: wfRow.updated_at,
    };
  } catch (err) {
    console.error("[Supabase] saveWorkflowToSupabase failed:", err);
    return null;
  }
}

export async function getWorkflowFromSupabase(
  workflowId: string
): Promise<WorkflowData | null> {
  if (!isUuid(workflowId)) return null;
  const supabase = getSupabaseClient();
  if (!supabase) return null;

  try {
    const [{ data: wfRow, error: wfErr }, { data: nodeRows }, { data: edgeRows }] =
      await Promise.all([
        supabase.from("workflows").select("*").eq("id", workflowId).single(),
        supabase.from("graph_nodes").select("*").eq("workflow_id", workflowId),
        supabase.from("graph_edges").select("*").eq("workflow_id", workflowId),
      ]);

    if (wfErr || !wfRow) return null;

    const nodes: GraphNode[] = (nodeRows ?? []).map((row) => ({
      id: row.node_key as string,
      label: row.label as string,
      description: row.description as string,
      category: (row.category as string) || "Public Service",
      status: row.status as NodeStatus,
      requiredDocs: Array.isArray(row.required_docs) ? row.required_docs : [],
      estDays: Number(row.est_days ?? 1),
      draftedTemplate: (row.drafted_template as string) || "",
      isRecoveryNode: Boolean(row.is_recovery_node),
      blockerReason: row.blocker_reason ?? undefined,
      alternative: row.alternative ?? undefined,
      position: {
        x: Number(row.position_x ?? 0),
        y: Number(row.position_y ?? 0),
      },
    }));

    const edges: GraphEdge[] = (edgeRows ?? []).map((row) => ({
      id: row.edge_key as string,
      source: row.source_node_key as string,
      target: row.target_node_key as string,
      reason: (row.reason as string) || "Prerequisite required",
      isRecoveryEdge: Boolean(row.is_recovery_edge),
    }));

    const syncedNodes = recomputeGraphStates(nodes, edges);

    return {
      id: wfRow.id as string,
      title: wfRow.title as string,
      scenarioPrompt: wfRow.scenario_prompt as string,
      presetKey: wfRow.preset_key ?? null,
      estimatedDaysSaved:
        Number(wfRow.estimated_days_saved) ||
        calculateEstimatedDaysSaved(syncedNodes, edges),
      readinessScore: calculateReadinessScore(syncedNodes),
      nodes: syncedNodes,
      edges,
      createdAt: wfRow.created_at,
      updatedAt: wfRow.updated_at,
    };
  } catch (err) {
    console.error("[Supabase] getWorkflowFromSupabase failed:", err);
    return null;
  }
}

export async function syncWorkflowGraphToSupabase(
  workflowId: string,
  nodes: GraphNode[],
  edges: GraphEdge[],
  readinessScore: number,
  estimatedDaysSaved?: number
): Promise<boolean> {
  if (!isUuid(workflowId)) return false;
  const supabase = getSupabaseClient();
  if (!supabase) return false;

  try {
    await supabase
      .from("workflows")
      .update({
        readiness_score: readinessScore,
        ...(typeof estimatedDaysSaved === "number"
          ? { estimated_days_saved: estimatedDaysSaved }
          : {}),
      })
      .eq("id", workflowId);

    // Replace nodes & edges atomically for clean reroutes
    await supabase.from("graph_edges").delete().eq("workflow_id", workflowId);
    await supabase.from("graph_nodes").delete().eq("workflow_id", workflowId);

    if (nodes.length > 0) {
      await insertNodeRows(
        supabase,
        nodes.map((n) => ({
          workflow_id: workflowId,
          node_key: n.id,
          label: n.label,
          description: n.description,
          category: n.category,
          status: n.status,
          required_docs: n.requiredDocs,
          est_days: n.estDays,
          drafted_template: n.draftedTemplate,
          is_recovery_node: Boolean(n.isRecoveryNode),
          blocker_reason: n.blockerReason ?? null,
          alternative: n.alternative ?? null,
          position_x: n.position.x,
          position_y: n.position.y,
        }))
      );
    }

    if (edges.length > 0) {
      await supabase.from("graph_edges").insert(
        edges.map((e) => ({
          workflow_id: workflowId,
          edge_key: e.id,
          source_node_key: e.source,
          target_node_key: e.target,
          reason: e.reason,
          is_recovery_edge: Boolean(e.isRecoveryEdge),
        }))
      );
    }

    return true;
  } catch (err) {
    console.error("[Supabase] syncWorkflowGraphToSupabase failed:", err);
    return false;
  }
}
