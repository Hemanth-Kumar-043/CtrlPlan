import { NextResponse } from "next/server";
import type { GraphEdge, GraphNode } from "@/types/graph";
import {
  calculateEstimatedDaysSaved,
  calculateReadinessScore,
  completeNodeAndUnlock,
} from "@/lib/graph/stateMachine";
import { syncWorkflowGraphToSupabase } from "@/lib/supabase/client";

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string; nodeId: string }> }
) {
  try {
    const { id, nodeId } = await context.params;
    const body = (await req.json()) as {
      nodes: GraphNode[];
      edges: GraphEdge[];
    };

    if (!Array.isArray(body.nodes) || !Array.isArray(body.edges)) {
      return NextResponse.json(
        { error: "nodes and edges arrays are required." },
        { status: 400 }
      );
    }

    const result = completeNodeAndUnlock(body.nodes, body.edges, nodeId);
    const synced = await syncWorkflowGraphToSupabase(
      id,
      result.nodes,
      body.edges,
      result.readinessScore,
      result.estimatedDaysSaved
    );

    return NextResponse.json({
      nodes: result.nodes,
      newlyUnlockedIds: result.newlyUnlockedIds,
      readinessScore: calculateReadinessScore(result.nodes),
      estimatedDaysSaved: calculateEstimatedDaysSaved(result.nodes, body.edges),
      syncedToSupabase: synced,
    });
  } catch (error) {
    console.error("[API /api/workflows/[id]/nodes/[nodeId]] Error:", error);
    return NextResponse.json(
      { error: "Failed to update node completion status." },
      { status: 500 }
    );
  }
}
