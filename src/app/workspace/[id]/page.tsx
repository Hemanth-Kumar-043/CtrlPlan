import { WorkspaceClient } from "@/components/workspace/WorkspaceClient";
import { getDemoWorkflowByKeyOrId } from "@/lib/demo/presets";
import { getWorkflowFromSupabase } from "@/lib/supabase/client";

interface WorkspacePageProps {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ demo?: string }>;
}

export default async function WorkspacePage({
  params,
  searchParams,
}: WorkspacePageProps) {
  const { id } = await params;
  const resolvedSearch = await searchParams;
  const initialDemoMode = resolvedSearch.demo === "1" || id.startsWith("demo-");

  const initialWorkflow =
    getDemoWorkflowByKeyOrId(id) ?? (await getWorkflowFromSupabase(id));

  return (
    <WorkspaceClient
      workflowId={id}
      initialWorkflow={initialWorkflow}
      initialDemoMode={initialDemoMode}
    />
  );
}
