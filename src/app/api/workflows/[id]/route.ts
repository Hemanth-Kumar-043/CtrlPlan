import { NextResponse } from "next/server";
import { getDemoWorkflowByKeyOrId } from "@/lib/demo/presets";
import { getWorkflowFromSupabase } from "@/lib/supabase/client";

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;

  // 1. Check built-in demo workflow IDs first for instant zero-latency hydration
  const demoWorkflow = getDemoWorkflowByKeyOrId(id);
  if (demoWorkflow) {
    return NextResponse.json({ workflow: demoWorkflow, source: "cached-demo" });
  }

  // 2. Fetch persisted workflow from Supabase Postgres
  const dbWorkflow = await getWorkflowFromSupabase(id);
  if (dbWorkflow) {
    return NextResponse.json({ workflow: dbWorkflow, source: "supabase" });
  }

  return NextResponse.json(
    { error: "Workflow not found in Supabase or local presets." },
    { status: 404 }
  );
}
