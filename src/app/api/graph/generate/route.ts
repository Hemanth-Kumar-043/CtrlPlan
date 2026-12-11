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

export const maxDuration = 60;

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

    // 2. Live Gemini Structured Output Plan Synthesis
    const ai = getGeminiClient();
    const systemPrompt = `You are ${PROJECT_NAME}, a versatile, practical AI Action Planner that helps people plan ANYTHING—travel & vacations, events & weddings, exam & study prep, career & job switches, startups & side projects, fitness & health routines, personal finance, home upgrades, relocations, AND government/insurance/administrative paperwork.

Convert the user's goal into a clear, realistic, dependency-aware step-by-step plan (a Directed Acyclic Graph of 6 to 7 concrete steps).
Rules:
1. Build a real branching dependency plan with 2 parallel starting steps (zero incoming edges), intermediate preparation/verification steps, and converging completion steps. NEVER output a flat 1-2-3 linear list when parallel work makes sense.
2. Tailor every step's category, description, checklist items (requiredDocs), estimated days, and ready-to-use template (draftedTemplate) directly to the user's domain (e.g., booking checklists & packing lists for trips, study schedules for exams, vendor emails for events, launch checklists for startups, or formal letters & Indian civic portals when the request involves government/insurance/relocation paperwork).
3. Edges MUST be strictly acyclic and reference exact node IDs from nodes[].
4. For EVERY step include an "alternative": a genuinely easier, faster, or lower-cost way to accomplish that same step (free online tool, DIY shortcut, off-peak booking, official portal/DigiLocker, etc.). Never suggest anything unsafe or illegal.
5. Set isValidRequest=false ONLY if the input is gibberish, keyboard mashing, abusive, or completely meaningless. Accept ALL genuine planning goals—personal, creative, travel, career, academic, business, or administrative.`;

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
