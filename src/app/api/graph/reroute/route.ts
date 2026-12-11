import { NextResponse } from "next/server";
import type {
  GraphEdge,
  GraphNode,
  RerouteGraphRequest,
  RerouteGraphResponse,
} from "@/types/graph";
import { PROJECT_NAME } from "@/lib/constants";
import { GEMINI_MODEL, getGeminiClient, isGeminiConfigured } from "@/lib/gemini/client";
import { rerouteGraphSchema } from "@/lib/gemini/schemas";
import { getCachedReroute } from "@/lib/demo/presets";
import { applyRecoverySubgraph } from "@/lib/graph/stateMachine";
import { syncWorkflowGraphToSupabase } from "@/lib/supabase/client";

export const maxDuration = 60;

export async function POST(req: Request) {
  let parsedBody: RerouteGraphRequest | null = null;
  try {
    const body = (await req.json()) as RerouteGraphRequest;
    parsedBody = body;
    const {
      workflowId,
      nodes,
      edges,
      blockedNodeId,
      blockerReason,
      demoMode = false,
    } = body;

    if (!Array.isArray(nodes) || !blockedNodeId || !blockerReason?.trim()) {
      return NextResponse.json(
        { error: "nodes, blockedNodeId, and blockerReason are required." },
        { status: 400 }
      );
    }

    const blockedNode = nodes.find((n) => n.id === blockedNodeId);
    if (!blockedNode) {
      return NextResponse.json(
        { error: `Blocked node '${blockedNodeId}' was not found in graph.` },
        { status: 404 }
      );
    }

    // 1. Offline / Cached Demo Mode OR fallback if Gemini key missing
    if (demoMode || !isGeminiConfigured()) {
      const cached = getCachedReroute({
        nodes,
        edges,
        blockedNodeId,
        blockerReason: blockerReason.trim(),
      });

      if (workflowId) {
        await syncWorkflowGraphToSupabase(
          workflowId,
          cached.nodes,
          cached.edges,
          cached.readinessScore
        );
      }

      const response: RerouteGraphResponse = {
        ...cached,
        source: "cached-demo",
      };
      return NextResponse.json(response);
    }

    // 2. Live Gemini Recovery Sub-Graph Synthesis
    const ai = getGeminiClient();
    const compactGraphContext = JSON.stringify({
      blockedNode: {
        id: blockedNode.id,
        label: blockedNode.label,
        category: blockedNode.category,
        requiredDocs: blockedNode.requiredDocs,
      },
      blockerReason: blockerReason.trim(),
      existingNodeIds: nodes.map((n) => n.id),
      existingEdges: edges.map((e) => ({
        id: e.id,
        source: e.source,
        target: e.target,
      })),
    });

    const prompt = `You are ${PROJECT_NAME}, a practical Plan Recovery Engine.
The user hit a real-world blocker on a step in their action plan (which could be travel, an event, studying, a startup/project, career, relocation, health, or paperwork).
Generate 2 realistic, concrete backup/recovery steps tailored to their exact domain and blocker (e.g., alternate hotel/flight workaround, compressed study catch-up sprint, lower-cost vendor option, fallback affidavit/attestation) so the blocked step can move forward.

Rules:
1. Recovery node IDs MUST be unique, kebab-case, prefixed with 'rec-', and NOT collide with existingNodeIds.
2. Wire recovery nodes sequentially (e.g., rec-step-1 -> rec-step-2 -> ${blockedNodeId}) via newEdges so completing the backup steps unblocks ${blockedNodeId}.
3. Do NOT create cycles.
4. Provide practical ready-to-use templates (email, checklist, schedule adjustment, or formal request letter) for each backup step.

Current Plan Context:
${compactGraphContext}`;

    const result = await ai.models.generateContent({
      model: GEMINI_MODEL,
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: rerouteGraphSchema,
        temperature: 0.2,
      },
    });

    const rawText = result.text?.trim();
    if (!rawText) {
      throw new Error("Empty reroute response from Gemini.");
    }

    const parsed = JSON.parse(rawText) as {
      explanation: string;
      recoveryNodes: Array<Omit<GraphNode, "status" | "position">>;
      newEdges: GraphEdge[];
      removedEdgeIds: string[];
    };

    const recoveryNodes: GraphNode[] = (parsed.recoveryNodes ?? []).map((rn, idx) => ({
      id: rn.id || `rec-step-${idx + 1}`,
      label: rn.label,
      description: rn.description,
      category: rn.category || "Legal Recovery Path",
      status: "locked",
      requiredDocs: Array.isArray(rn.requiredDocs) ? rn.requiredDocs : [],
      estDays: Math.max(1, Number(rn.estDays) || 1),
      draftedTemplate: rn.draftedTemplate || "",
      position: { x: 0, y: 0 },
      isRecoveryNode: true,
    }));

    const merged = applyRecoverySubgraph({
      nodes,
      edges,
      blockedNodeId,
      blockerReason: blockerReason.trim(),
      recoveryNodes,
      newEdges: parsed.newEdges ?? [],
      removedEdgeIds: parsed.removedEdgeIds ?? [],
    });

    if (workflowId) {
      await syncWorkflowGraphToSupabase(
        workflowId,
        merged.nodes,
        merged.edges,
        merged.readinessScore
      );
    }

    const response: RerouteGraphResponse = {
      ...merged,
      explanation:
        parsed.explanation ||
        `Injected ${merged.injectedNodeIds.length} recovery step(s) to resolve "${blockerReason.trim()}".`,
      source: "gemini",
    };

    return NextResponse.json(response);
  } catch (error) {
    console.error("[API /api/graph/reroute] Error, using resilient fallback:", error);
    if (parsedBody?.nodes && parsedBody?.blockedNodeId && parsedBody?.blockerReason) {
      const cached = getCachedReroute({
        nodes: parsedBody.nodes,
        edges: parsedBody.edges ?? [],
        blockedNodeId: parsedBody.blockedNodeId,
        blockerReason: parsedBody.blockerReason.trim(),
      });
      if (parsedBody.workflowId) {
        await syncWorkflowGraphToSupabase(
          parsedBody.workflowId,
          cached.nodes,
          cached.edges,
          cached.readinessScore
        );
      }
      return NextResponse.json({
        ...cached,
        source: "cached-demo",
      } satisfies RerouteGraphResponse);
    }
    return NextResponse.json(
      { error: "Failed to re-route plan. Try enabling Sample Mode." },
      { status: 500 }
    );
  }
}
