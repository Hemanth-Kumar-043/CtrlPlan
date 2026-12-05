import { NextResponse } from "next/server";
import type {
  GenerateGraphRequest,
  GenerateGraphResponse,
  GraphEdge,
  GraphNode,
  WorkflowData,
} from "@/types/graph";
import { PROJECT_NAME } from "@/lib/constants";
import { GEMINI_MODEL, getGeminiClient, isGeminiConfigured } from "@/lib/gemini/client";
import { generateGraphSchema } from "@/lib/gemini/schemas";
import { getDemoWorkflowByKeyOrId } from "@/lib/demo/presets";
import { layoutGraphNodes } from "@/lib/graph/layout";
import {
  calculateEstimatedDaysSaved,
  calculateReadinessScore,
  ensureAcyclicEdges,
  recomputeGraphStates,
} from "@/lib/graph/stateMachine";
import { saveWorkflowToSupabase } from "@/lib/supabase/client";
import { checkPlanPrompt } from "@/lib/validation/prompt";

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as GenerateGraphRequest;
    const prompt = (body.prompt || "").trim();
    const presetKey = body.presetKey;
    const demoMode = Boolean(body.demoMode);
    const userId = typeof body.userId === "string" ? body.userId : null;

    if (!prompt && !presetKey) {
      return NextResponse.json(
        { error: "Please provide a life-transition prompt or select a preset." },
        { status: 400 }
      );
    }

    // 0. Reject silly / gibberish input with a 400 (presets and empty-prompt presets skip this)
    if (!presetKey) {
      const check = checkPlanPrompt(prompt);
      if (!check.valid) {
        return NextResponse.json({ error: check.reason }, { status: 400 });
      }
    }

    // 1. Offline / Cached Demo Mode OR fallback when GEMINI_API_KEY is absent
    if (demoMode || !isGeminiConfigured()) {
      const preset =
        (presetKey ? getDemoWorkflowByKeyOrId(presetKey) : null) ??
        getDemoWorkflowByKeyOrId(
          prompt.toLowerCase().includes("hospital") ||
            prompt.toLowerCase().includes("insurance") ||
            prompt.toLowerCase().includes("discharge")
            ? "hospital-recovery"
            : "bengaluru-relocation"
        )!;

      const workflow: WorkflowData = {
        ...preset,
        scenarioPrompt: prompt || preset.scenarioPrompt,
        title:
          presetKey || !prompt
            ? preset.title
            : `Civic Orchestration: ${prompt.slice(0, 64)}${prompt.length > 64 ? "..." : ""}`,
      };

      const persisted = await saveWorkflowToSupabase(workflow, userId);
      const response: GenerateGraphResponse = {
        workflow: persisted ?? workflow,
        source: "cached-demo",
        persistedToSupabase: Boolean(persisted),
      };
      return NextResponse.json(response);
    }

    // 2. Live Gemini Structured Output DAG Synthesis
    const ai = getGeminiClient();
    const systemPrompt = `You are ${PROJECT_NAME}, an expert Indian Citizen-to-Government & Public Service Dependency Orchestrator.
Convert the citizen's life transition into a deterministic, state-locked Directed Acyclic Graph (DAG) of 6 to 7 concrete institutional steps.
Rules:
1. Build a real branching DAG with 2 parallel starting root nodes (zero incoming edges), intermediate verification/pre-flight nodes, and converging downstream institutional filings. NEVER output a flat 1-2-3 linear list.
2. Every node must specify realistic Indian government/civic departments (e.g., Hospital MRD, TPA Desk, Karnataka Seva Sindhu, UIDAI SSUP, BBMP, Bank KYC), exact required documents, realistic turnaround days, and a complete copy-pasteable formal application letter/template.
3. Edges MUST be strictly acyclic and reference exact node IDs from nodes[].
4. For EVERY node also give an "alternative": a genuinely easier and/or cheaper way to finish that same step (official online portal, DigiLocker, e-sign, free government helpline or camp instead of an agent or repeat office visit). State the saving in rupees ("about", never fake precision) or "Free". Never suggest anything unofficial or illegal.\n5. If the input is gibberish, a joke, abusive, or is NOT a genuine life/civic/paperwork situation, set isValidRequest=false, give a one-sentence rejectionReason, and return empty nodes and edges. Otherwise set isValidRequest=true.`;

    const result = await ai.models.generateContent({
      model: GEMINI_MODEL,
      contents: `${systemPrompt}\n\nCitizen Life Transition:\n${prompt}`,
      config: {
        responseMimeType: "application/json",
        responseSchema: generateGraphSchema,
        temperature: 0.15,
        abortSignal: req.signal,
      },
    });

    // The user pressed Stop: do not save or return anything.
    if (req.signal.aborted) {
      return new NextResponse(null, { status: 499 });
    }

    const rawText = result.text?.trim();
    if (!rawText) {
      throw new Error("Empty response from Gemini model.");
    }

    const parsed = JSON.parse(rawText) as {
      isValidRequest?: boolean;
      rejectionReason?: string;
      workflowTitle: string;
      estimatedDaysSaved: number;
      nodes: Array<Omit<GraphNode, "status" | "position">>;
      edges: GraphEdge[];
    };

    if (parsed.isValidRequest === false || !(parsed.nodes ?? []).length) {
      return NextResponse.json(
        {
          error:
            parsed.rejectionReason ||
            "I couldn't turn that into an action plan. Describe a real situation, e.g. “I need to claim insurance after a hospital stay”.",
        },
        { status: 400 }
      );
    }

    const initialNodes: GraphNode[] = (parsed.nodes ?? []).map((n, index) => ({
      id: n.id || `step-${index + 1}`,
      label: n.label,
      description: n.description,
      category: n.category || "Public Service",
      status: "locked",
      requiredDocs: Array.isArray(n.requiredDocs) ? n.requiredDocs : [],
      estDays: Math.max(1, Number(n.estDays) || 1),
      draftedTemplate: n.draftedTemplate || "",
      alternative: n.alternative?.title ? n.alternative : undefined,
      position: { x: 0, y: 0 },
    }));

    const safeEdges = ensureAcyclicEdges(initialNodes, parsed.edges ?? []);
    const evaluatedNodes = recomputeGraphStates(initialNodes, safeEdges);
    const laidOutNodes = layoutGraphNodes(evaluatedNodes, safeEdges, "LR");

    const workflowDraft: Omit<WorkflowData, "id"> = {
      title: parsed.workflowTitle || "Citizen Dependency Workflow",
      scenarioPrompt: prompt,
      presetKey: presetKey ?? null,
      estimatedDaysSaved:
        Number(parsed.estimatedDaysSaved) ||
        calculateEstimatedDaysSaved(laidOutNodes, safeEdges),
      readinessScore: calculateReadinessScore(laidOutNodes),
      nodes: laidOutNodes,
      edges: safeEdges,
    };

    const persisted = await saveWorkflowToSupabase(workflowDraft, userId);
    const finalWorkflow: WorkflowData = persisted ?? {
      ...workflowDraft,
      id: `local-${Date.now().toString(36)}`,
    };

    const response: GenerateGraphResponse = {
      workflow: finalWorkflow,
      source: "gemini",
      persistedToSupabase: Boolean(persisted),
    };

    return NextResponse.json(response);
  } catch (error) {
    // Stopped by the user: end quietly. No fallback plan, nothing persisted.
    if (req.signal.aborted) {
      return new NextResponse(null, { status: 499 });
    }
    console.error("[API /api/graph/generate] Error:", error);

    // Graceful resilience fallback so a hackathon demo never crashes on stage
    const fallback = getDemoWorkflowByKeyOrId("hospital-recovery")!;
    const response: GenerateGraphResponse = {
      workflow: fallback,
      source: "cached-demo",
      persistedToSupabase: false,
    };
    return NextResponse.json(response);
  }
}
