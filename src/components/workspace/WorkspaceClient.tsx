"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { CheckCircle2, Compass, Info, Loader2 } from "lucide-react";
import type { RerouteGraphResponse, WorkflowData } from "@/types/graph";
import { getDemoWorkflowByKeyOrId } from "@/lib/demo/presets";
import {
  calculateEstimatedDaysSaved,
  calculateReadinessScore,
  completeNodeAndUnlock,
} from "@/lib/graph/stateMachine";
import {
  cacheWorkflowLocally,
  loadWorkflowLocally,
} from "@/lib/storage/sessionWorkflow";
import {
  WorkspaceHeader,
  type WorkspaceViewMode,
} from "@/components/workspace/WorkspaceHeader";
import { StepAccordionList } from "@/components/workspace/StepAccordionList";
import { DependencyCanvas } from "@/components/workspace/DependencyCanvas";
import { NodeActionDrawer } from "@/components/workspace/NodeActionDrawer";
import { BlockerModal } from "@/components/workspace/BlockerModal";
import { WorkflowChatbot } from "@/components/chat/WorkflowChatbot";

interface WorkspaceClientProps {
  workflowId: string;
  initialWorkflow: WorkflowData | null;
  initialDemoMode: boolean;
}

export function WorkspaceClient({
  workflowId,
  initialWorkflow,
  initialDemoMode,
}: WorkspaceClientProps) {
  const [workflow, setWorkflow] = useState<WorkflowData | null>(initialWorkflow);
  const [demoMode, setDemoMode] = useState<boolean>(initialDemoMode);
  const [viewMode, setViewMode] = useState<WorkspaceViewMode>("steps");
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [openStepIds, setOpenStepIds] = useState<string[]>(() => {
    const firstReady = initialWorkflow?.nodes.find((n) => n.status === "ready");
    return firstReady ? [firstReady.id] : [];
  });
  const [blockerTargetId, setBlockerTargetId] = useState<string | null>(null);
  const [isRerouting, setIsRerouting] = useState(false);
  const [injectedNodeIds, setInjectedNodeIds] = useState<string[]>([]);
  const [newlyUnlockedIds, setNewlyUnlockedIds] = useState<string[]>([]);
  const [prevReadiness, setPrevReadiness] = useState<number>(
    initialWorkflow?.readinessScore ?? 0
  );
  const [statusBannerText, setStatusBannerText] = useState<string>(
    "Mark each ready step done to automatically unlock and open the next step"
  );
  const [toast, setToast] = useState<{
    tone: "info" | "success" | "recovery";
    message: string;
  } | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showToast = useCallback(
    (tone: "info" | "success" | "recovery", message: string) => {
      setToast({ tone, message });
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
      toastTimerRef.current = setTimeout(() => setToast(null), 5500);
    },
    []
  );

  useEffect(() => {
    if (workflow) {
      cacheWorkflowLocally(workflow);
      return;
    }

    const cached = loadWorkflowLocally(workflowId);
    if (cached) {
      setWorkflow(cached);
      const firstReady = cached.nodes.find((n) => n.status === "ready");
      if (firstReady) setOpenStepIds([firstReady.id]);
      return;
    }

    const fallback = getDemoWorkflowByKeyOrId("hospital-recovery");
    if (fallback) {
      setWorkflow(fallback);
      setDemoMode(true);
      const firstReady = fallback.nodes.find((n) => n.status === "ready");
      if (firstReady) setOpenStepIds([firstReady.id]);
    }
  }, [workflow, workflowId]);

  const selectedNode = useMemo(
    () => workflow?.nodes.find((n) => n.id === selectedNodeId) ?? null,
    [workflow, selectedNodeId]
  );

  const blockerNode = useMemo(
    () => workflow?.nodes.find((n) => n.id === blockerTargetId) ?? null,
    [workflow, blockerTargetId]
  );

  const handleToggleStep = useCallback((nodeId: string) => {
    setOpenStepIds((prev) =>
      prev.includes(nodeId)
        ? prev.filter((id) => id !== nodeId)
        : [...prev, nodeId]
    );
  }, []);

  const handleCompleteNode = useCallback(
    (nodeId: string) => {
      if (!workflow) return;
      const target = workflow.nodes.find((n) => n.id === nodeId);
      if (!target || target.status !== "ready") return;

      const prevScore = workflow.readinessScore;
      const result = completeNodeAndUnlock(workflow.nodes, workflow.edges, nodeId);

      const updated: WorkflowData = {
        ...workflow,
        nodes: result.nodes,
        readinessScore: result.readinessScore,
        estimatedDaysSaved: result.estimatedDaysSaved,
      };

      setPrevReadiness(prevScore);
      setWorkflow(updated);
      cacheWorkflowLocally(updated);
      setNewlyUnlockedIds(result.newlyUnlockedIds);

      // Collapse the completed step and auto-open the next unlocked or remaining ready step!
      setOpenStepIds((prev) => {
        const withoutCompleted = prev.filter((id) => id !== nodeId);
        if (result.newlyUnlockedIds.length > 0) {
          return Array.from(
            new Set([...withoutCompleted, ...result.newlyUnlockedIds])
          );
        }
        const nextReady = result.nodes.find(
          (n) => n.status === "ready" && n.id !== nodeId
        );
        if (nextReady) {
          return Array.from(new Set([...withoutCompleted, nextReady.id]));
        }
        return withoutCompleted;
      });

      if (result.newlyUnlockedIds.length > 0) {
        const names = result.nodes
          .filter((n) => result.newlyUnlockedIds.includes(n.id))
          .map((n) => n.label)
          .join(", ");
        setStatusBannerText(
          `Unlocked & opened next step · Progress ${result.readinessScore}%`
        );
        showToast("success", `Done with "${target.label}" → Now open: ${names}`);
      } else {
        const remainingReady = result.nodes.find((n) => n.status === "ready");
        setStatusBannerText(
          remainingReady
            ? `Step done · Opened "${remainingReady.label}" (${result.readinessScore}%)`
            : `All steps completed! Progress ${result.readinessScore}%`
        );
        showToast(
          "success",
          remainingReady
            ? `Marked "${target.label}" done → Next up: ${remainingReady.label}`
            : `All steps in your plan are complete!`
        );
      }

      if (!demoMode) {
        fetch(`/api/workflows/${workflow.id}/nodes/${nodeId}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            nodes: workflow.nodes,
            edges: workflow.edges,
          }),
        }).catch(() => {});
      }
    },
    [workflow, demoMode, showToast]
  );

  const handleSubmitBlocker = useCallback(
    async (nodeId: string, reason: string) => {
      if (!workflow) return;
      setIsRerouting(true);
      setStatusBannerText("Finding alternate backup steps to get you unstuck...");

      try {
        const res = await fetch("/api/graph/reroute", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            workflowId: workflow.id,
            nodes: workflow.nodes,
            edges: workflow.edges,
            blockedNodeId: nodeId,
            blockerReason: reason,
            demoMode,
          }),
        });

        const data = (await res.json()) as RerouteGraphResponse & {
          error?: string;
        };

        if (!res.ok) {
          throw new Error(data.error || "Could not update your plan.");
        }

        const prevScore = workflow.readinessScore;
        const nextDaysSaved = calculateEstimatedDaysSaved(data.nodes, data.edges);

        const updated: WorkflowData = {
          ...workflow,
          nodes: data.nodes,
          edges: data.edges,
          readinessScore: data.readinessScore,
          estimatedDaysSaved: nextDaysSaved,
        };

        setPrevReadiness(prevScore);
        setWorkflow(updated);
        cacheWorkflowLocally(updated);
        setInjectedNodeIds(data.injectedNodeIds);
        setNewlyUnlockedIds([]);
        setBlockerTargetId(null);

        // Auto-open the first newly added ready backup step!
        const firstReadyRecovery = data.nodes.find(
          (n) => data.injectedNodeIds.includes(n.id) && n.status === "ready"
        );
        if (firstReadyRecovery) {
          setOpenStepIds([firstReadyRecovery.id]);
        }

        setStatusBannerText(
          `Added ${data.injectedNodeIds.length} backup step(s) to get you unstuck`
        );
        showToast("recovery", data.explanation);
      } catch (err) {
        showToast(
          "info",
          err instanceof Error ? err.message : "Could not update plan."
        );
        setStatusBannerText("Please try again or switch to Sample Mode");
      } finally {
        setIsRerouting(false);
      }
    },
    [workflow, demoMode, showToast]
  );

  const handleTriggerBlockerFromAudit = useCallback(
    (nodeId: string, reason: string) => {
      setSelectedNodeId(null);
      void handleSubmitBlocker(nodeId, reason);
    },
    [handleSubmitBlocker]
  );

  const handleResetWorkflow = useCallback(() => {
    const presetKey =
      workflow?.presetKey ??
      (workflowId.includes("bengaluru")
        ? "bengaluru-relocation"
        : "hospital-recovery");
    const fresh = getDemoWorkflowByKeyOrId(presetKey);
    if (!fresh) return;
    setPrevReadiness(workflow?.readinessScore ?? 0);
    setWorkflow(fresh);
    cacheWorkflowLocally(fresh);
    setInjectedNodeIds([]);
    setNewlyUnlockedIds([]);
    setSelectedNodeId(null);
    const firstReady = fresh.nodes.find((n) => n.status === "ready");
    setOpenStepIds(firstReady ? [firstReady.id] : []);
    setStatusBannerText("Plan reset to the starting steps");
    showToast("info", "Your plan has been reset.");
  }, [workflow, workflowId, showToast]);

  if (!workflow) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 text-slate-700 dark:bg-[#050814] dark:text-slate-300">
        <div className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white px-5 py-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <Loader2 className="h-5 w-5 animate-spin text-sky-500" />
          <span className="text-sm font-medium">Loading your action plan...</span>
        </div>
      </div>
    );
  }

  const completedCount = workflow.nodes.filter(
    (n) => n.status === "completed"
  ).length;
  const readinessScore = calculateReadinessScore(workflow.nodes);

  return (
    <div
      className={
        viewMode === "map"
          ? "flex h-screen w-screen flex-col overflow-hidden bg-slate-50 dark:bg-[#050814]"
          : "flex min-h-screen flex-col bg-slate-50 dark:bg-[#050814]"
      }
    >
      <WorkspaceHeader
        title={workflow.title}
        completedCount={completedCount}
        totalCount={workflow.nodes.length}
        readinessScore={readinessScore}
        prevReadinessScore={prevReadiness}
        estimatedDaysSaved={workflow.estimatedDaysSaved}
        demoMode={demoMode}
        viewMode={viewMode}
        statusBannerText={statusBannerText}
        onChangeViewMode={setViewMode}
        onToggleDemoMode={() => {
          const next = !demoMode;
          setDemoMode(next);
          showToast(
            "info",
            next
              ? "Instant Sample Mode enabled — works smoothly even without internet."
              : "Live AI Mode enabled — personalized plans & live document checks."
          );
        }}
        onResetWorkflow={handleResetWorkflow}
      />

      {/* Toast Notification */}
      {toast && (
        <div className="pointer-events-auto fixed bottom-6 left-1/2 z-50 flex max-w-xl -translate-x-1/2 items-center gap-2.5 rounded-2xl border border-slate-200 bg-white/95 px-4 py-3 text-xs font-medium text-slate-800 shadow-2xl backdrop-blur-md dark:border-slate-700/90 dark:bg-slate-900/95 dark:text-slate-100">
          {toast.tone === "success" && (
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-500 dark:text-emerald-400" />
          )}
          {toast.tone === "recovery" && (
            <Compass className="h-4 w-4 shrink-0 text-amber-500 dark:text-amber-400" />
          )}
          {toast.tone === "info" && (
            <Info className="h-4 w-4 shrink-0 text-sky-500 dark:text-sky-400" />
          )}
          <span className="leading-snug">{toast.message}</span>
        </div>
      )}

      {/* Default View: Scrollable Webpage with Auto-Opening Step Dropdowns */}
      {viewMode === "steps" ? (
        <main className="flex-1 pb-20">
          <StepAccordionList
            nodes={workflow.nodes}
            edges={workflow.edges}
            demoMode={demoMode}
            openStepIds={openStepIds}
            injectedNodeIds={injectedNodeIds}
            newlyUnlockedIds={newlyUnlockedIds}
            onToggleStep={handleToggleStep}
            onCompleteNode={handleCompleteNode}
            onReportBlocker={(id) => setBlockerTargetId(id)}
            onTriggerBlockerFromAudit={handleTriggerBlockerFromAudit}
          />
        </main>
      ) : (
        /* Optional Visual Map View */
        <main className="relative flex-1 overflow-hidden">
          <DependencyCanvas
            nodes={workflow.nodes}
            edges={workflow.edges}
            selectedNodeId={selectedNodeId}
            injectedNodeIds={injectedNodeIds}
            newlyUnlockedIds={newlyUnlockedIds}
            onCompleteNode={handleCompleteNode}
            onReportBlocker={(id) => setBlockerTargetId(id)}
            onSelectNode={setSelectedNodeId}
          />

          <NodeActionDrawer
            node={selectedNode}
            demoMode={demoMode}
            onClose={() => setSelectedNodeId(null)}
            onComplete={handleCompleteNode}
            onReportBlocker={(id) => setBlockerTargetId(id)}
            onTriggerBlockerFromAudit={handleTriggerBlockerFromAudit}
          />
        </main>
      )}

      <WorkflowChatbot workflow={workflow} />

      {/* Alternate Path / Stuck Modal */}
      <BlockerModal
        node={blockerNode}
        isSubmitting={isRerouting}
        onClose={() => setBlockerTargetId(null)}
        onSubmit={handleSubmitBlocker}
      />
    </div>
  );
}
