import { NextResponse } from "next/server";
import type { RequirementsRequest } from "@/types/graph";
import { getDocumentRequirements } from "@/lib/gemini/requirements";

/**
 * POST /api/docs/requirements
 * Live (Google Search grounded) document rules for Bengaluru / Karnataka for one workflow step.
 * Nothing about the citizen is sent here, only the step name and the document names.
 */
export const maxDuration = 60;

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as RequirementsRequest;
    const requiredDocs = Array.isArray(body.requiredDocs)
      ? body.requiredDocs.filter((d) => typeof d === "string" && d.trim()).slice(0, 12)
      : [];
    if (requiredDocs.length === 0) {
      return NextResponse.json({ error: "No documents to look up." }, { status: 400 });
    }
    const result = await getDocumentRequirements({
      nodeLabel: (body.nodeLabel || "Document step").slice(0, 200),
      requiredDocs,
      scenario: typeof body.scenario === "string" ? body.scenario.slice(0, 500) : undefined,
      forceOffline: Boolean(body.demoMode),
    });
    return NextResponse.json(result);
  } catch (error) {
    console.error("[API /api/docs/requirements] Error:", error);
    return NextResponse.json({ error: "Could not look up requirements." }, { status: 500 });
  }
}
