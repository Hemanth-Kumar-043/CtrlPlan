"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  ChevronDown,
  Clock,
  Copy,
  FileText,
  HelpCircle,
  Lock,
  PlayCircle,
  Sparkles,
} from "lucide-react";
import type { GraphEdge, GraphNode } from "@/types/graph";
import { STATUS_META } from "@/lib/constants";
import { cn } from "@/lib/utils";
import { DocumentAuditorPanel } from "@/components/audit/DocumentAuditorPanel";
import { AlternativeCard } from "@/components/workspace/AlternativeCard";
import { SpeakButton } from "@/components/voice/SpeakButton";

gsap.registerPlugin(useGSAP);

interface StepAccordionListProps {
  nodes: GraphNode[];
  edges: GraphEdge[];
  demoMode: boolean;
  openStepIds: string[];
  injectedNodeIds: string[];
  newlyUnlockedIds: string[];
  onToggleStep: (nodeId: string) => void;
  onCompleteNode: (nodeId: string) => void;
  onReportBlocker: (nodeId: string) => void;
  onTriggerBlockerFromAudit: (nodeId: string, reason: string) => void;
  /** Read a step aloud (undefined hides the Listen button). */
  onSpeakNode?: (nodeId: string) => void;
  speakingNodeId?: string | null;
}

/**
 * Sorts steps in topological prerequisite order so the dropdown webpage reads
 * naturally from Step 1 to final completion, with backup steps placed directly
 * ahead of the step they unblock.
 */
function orderStepsTopologically(
  nodes: GraphNode[],
  edges: GraphEdge[]
): GraphNode[] {
  const nodeById = new Map(nodes.map((n) => [n.id, n]));
  const inDegree = new Map<string, number>();
  const outgoing = new Map<string, string[]>();

  for (const n of nodes) {
    inDegree.set(n.id, 0);
    outgoing.set(n.id, []);
  }

  for (const e of edges) {
    if (!nodeById.has(e.source) || !nodeById.has(e.target)) continue;
    outgoing.get(e.source)!.push(e.target);
    inDegree.set(e.target, (inDegree.get(e.target) ?? 0) + 1);
  }

  const queue: string[] = [];
  for (const n of nodes) {
    if ((inDegree.get(n.id) ?? 0) === 0) {
      queue.push(n.id);
    }
  }

  const ordered: GraphNode[] = [];
  const visited = new Set<string>();

  while (queue.length > 0) {
    // Prefer ready / recovery / earlier x-position steps first for clean flow
    queue.sort((a, b) => {
      const na = nodeById.get(a)!;
      const nb = nodeById.get(b)!;
      if (Boolean(na.isRecoveryNode) !== Boolean(nb.isRecoveryNode)) {
        return na.isRecoveryNode ? -1 : 1;
      }
      return na.position.x - nb.position.x || na.position.y - nb.position.y;
    });

    const currId = queue.shift()!;
    if (visited.has(currId)) continue;
    visited.add(currId);
    ordered.push(nodeById.get(currId)!);

    for (const nextId of outgoing.get(currId) ?? []) {
      const nextDeg = (inDegree.get(nextId) ?? 1) - 1;
      inDegree.set(nextId, nextDeg);
      if (nextDeg === 0) queue.push(nextId);
    }
  }

  for (const n of nodes) {
    if (!visited.has(n.id)) ordered.push(n);
  }

  return ordered;
}

export function StepAccordionList({
  nodes,
  edges,
  demoMode,
  openStepIds,
  injectedNodeIds,
  newlyUnlockedIds,
  onToggleStep,
  onCompleteNode,
  onReportBlocker,
  onTriggerBlockerFromAudit,
  onSpeakNode,
  speakingNodeId,
}: StepAccordionListProps) {
  const listRef = useRef<HTMLDivElement>(null);
  const [checkedDocs, setCheckedDocs] = useState<Record<string, boolean>>({});
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const orderedSteps = useMemo(
    () => orderStepsTopologically(nodes, edges),
    [nodes, edges]
  );

  const openSet = useMemo(() => new Set(openStepIds), [openStepIds]);
  const injectedSet = useMemo(() => new Set(injectedNodeIds), [injectedNodeIds]);
  const unlockedSet = useMemo(() => new Set(newlyUnlockedIds), [newlyUnlockedIds]);

  const parentsByNodeId = useMemo(() => {
    const labelMap = new Map(nodes.map((n) => [n.id, n.label]));
    const statusMap = new Map(nodes.map((n) => [n.id, n.status]));
    const map = new Map<string, Array<{ id: string; label: string; done: boolean }>>();

    for (const n of nodes) {
      map.set(n.id, []);
    }
    for (const e of edges) {
      const targetList = map.get(e.target);
      const sourceLabel = labelMap.get(e.source);
      if (targetList && sourceLabel) {
        targetList.push({
          id: e.source,
          label: sourceLabel,
          done: statusMap.get(e.source) === "completed",
        });
      }
    }
    return map;
  }, [nodes, edges]);

  // Animate newly injected backup steps into the list with GSAP stagger
  useGSAP(
    () => {
      if (injectedNodeIds.length === 0 || !listRef.current) return;
      const targets = listRef.current.querySelectorAll(
        "[data-recovery-step='true']"
      );
      if (targets.length === 0) return;

      gsap.fromTo(
        targets,
        { opacity: 0, y: -18, scale: 0.98 },
        {
          opacity: 1,
          y: 0,
          scale: 1,
          duration: 0.55,
          stagger: 0.12,
          ease: "power3.out",
          clearProps: "transform",
        }
      );
    },
    { dependencies: [injectedNodeIds], scope: listRef }
  );

  // Smoothly scroll newly unlocked (or newly injected) step into view
  useEffect(() => {
    const focusId = newlyUnlockedIds[0] || injectedNodeIds[0];
    if (!focusId) return;

    const timer = setTimeout(() => {
      const el = document.getElementById(`step-card-${focusId}`);
      if (el) {
        el.scrollIntoView({ behavior: "smooth", block: "center" });
      }
    }, 160);

    return () => clearTimeout(timer);
  }, [newlyUnlockedIds, injectedNodeIds]);

  const handleCopyLetter = async (stepId: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(stepId);
      setTimeout(() => setCopiedId(null), 2000);
    } catch {
      // Ignore clipboard failures
    }
  };

  const completedCount = orderedSteps.filter((s) => s.status === "completed").length;
  const progressPct =
    orderedSteps.length > 0
      ? Math.round((completedCount / orderedSteps.length) * 100)
      : 0;

  return (
    <div ref={listRef} className="mx-auto max-w-4xl px-4 py-8 sm:px-6 lg:py-10">
      {/* Clean Progress Overview Banner */}
      <div className="mb-8 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900/90">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              Your Guided Action Plan
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Complete each ready step below — marking a step done automatically unlocks and opens the next step for you.
            </p>
          </div>
          <span className="rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-700 dark:border-emerald-500/35 dark:bg-emerald-500/10 dark:text-emerald-300">
            {completedCount} of {orderedSteps.length} completed ({progressPct}%)
          </span>
        </div>

        {/* Progress Bar */}
        <div className="mt-4 h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
          <div
            className="h-full rounded-full bg-gradient-to-r from-sky-500 to-emerald-500 transition-all duration-500"
            style={{ width: `${progressPct}%` }}
          />
        </div>
      </div>

      {/* Vertical Step Dropdown Stack */}
      <div className="relative space-y-4">
        {orderedSteps.map((step, index) => {
          const meta = STATUS_META[step.status];
          const isOpen = openSet.has(step.id);
          const isLocked = step.status === "locked";
          const isReady = step.status === "ready";
          const isCompleted = step.status === "completed";
          const isBlocked = step.status === "blocked";
          const isNewlyInjected = injectedSet.has(step.id);
          const isNewlyUnlocked = unlockedSet.has(step.id);
          const pendingParents = (parentsByNodeId.get(step.id) ?? []).filter(
            (p) => !p.done
          );

          return (
            <div
              key={step.id}
              id={`step-card-${step.id}`}
              data-recovery-step={isNewlyInjected ? "true" : "false"}
              className={cn(
                "overflow-hidden rounded-2xl border transition-all duration-200",
                isCompleted &&
                  "border-emerald-200 bg-white dark:border-emerald-500/40 dark:bg-slate-900/80",
                isReady &&
                  !step.isRecoveryNode &&
                  "border-sky-300 bg-white shadow-sm shadow-sky-500/5 dark:border-sky-500/60 dark:bg-slate-900",
                step.isRecoveryNode &&
                  !isCompleted &&
                  "border-amber-300 bg-amber-50/30 shadow-sm dark:border-amber-400/70 dark:bg-amber-950/15",
                isBlocked &&
                  "border-rose-300 bg-white dark:border-rose-500/60 dark:bg-slate-900",
                isLocked &&
                  "border-slate-200/90 bg-slate-50/75 dark:border-slate-800/80 dark:bg-slate-900/45",
                isNewlyUnlocked &&
                  "ring-2 ring-emerald-400/70 ring-offset-2 ring-offset-slate-50 dark:ring-offset-[#050814]"
              )}
            >
              {/* Dropdown Header Button */}
              <button
                type="button"
                onClick={() => onToggleStep(step.id)}
                aria-expanded={isOpen}
                className="flex w-full items-start justify-between gap-4 px-5 py-4 text-left transition hover:bg-slate-50/80 dark:hover:bg-slate-800/40"
              >
                <div className="flex min-w-0 items-start gap-3.5">
                  {/* Step Number / Status Indicator */}
                  <div
                    className={cn(
                      "mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-bold",
                      isCompleted &&
                        "bg-emerald-500 text-white dark:bg-emerald-500/20 dark:text-emerald-300",
                      isReady &&
                        !step.isRecoveryNode &&
                        "bg-sky-600 text-white dark:bg-sky-500 dark:text-slate-950",
                      step.isRecoveryNode &&
                        !isCompleted &&
                        "bg-amber-500 text-white dark:bg-amber-400 dark:text-slate-950",
                      isBlocked &&
                        "bg-rose-500 text-white dark:bg-rose-500/25 dark:text-rose-300",
                      isLocked &&
                        "border border-slate-300 bg-white text-slate-400 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-500"
                    )}
                  >
                    {isCompleted ? (
                      <Check className="h-4 w-4" />
                    ) : isLocked ? (
                      <Lock className="h-3.5 w-3.5" />
                    ) : isBlocked ? (
                      <AlertTriangle className="h-4 w-4" />
                    ) : step.isRecoveryNode ? (
                      <Sparkles className="h-3.5 w-3.5" />
                    ) : (
                      index + 1
                    )}
                  </div>

                  <div className="min-w-0">
                    <div className="mb-1 flex flex-wrap items-center gap-2">
                      <span className="text-[11px] font-semibold tracking-wide text-slate-400 uppercase">
                        Step {index + 1}
                      </span>
                      <span
                        className={cn(
                          "inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[11px] font-semibold",
                          meta.badgeClass
                        )}
                      >
                        <span
                          className={cn("h-1.5 w-1.5 rounded-full", meta.dotClass)}
                        />
                        {meta.label}
                      </span>
                      {step.isRecoveryNode && (
                        <span className="inline-flex items-center gap-1 rounded-full border border-amber-300 bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-800 dark:border-amber-400/45 dark:bg-amber-500/15 dark:text-amber-300">
                          <Sparkles className="h-2.5 w-2.5" />
                          Backup Step
                        </span>
                      )}
                      <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                        {step.category}
                      </span>
                      <span className="inline-flex items-center gap-1 text-[11px] text-slate-500 dark:text-slate-400">
                        <Clock className="h-3 w-3" />~{step.estDays}{" "}
                        {step.estDays === 1 ? "day" : "days"}
                      </span>
                    </div>

                    <h3
                      className={cn(
                        "text-base font-bold",
                        isLocked
                          ? "text-slate-500 dark:text-slate-400"
                          : "text-slate-900 dark:text-white"
                      )}
                    >
                      {step.label}
                    </h3>

                    {isLocked && pendingParents.length > 0 && (
                      <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                        Unlocks automatically after:{" "}
                        <span className="font-semibold text-slate-700 dark:text-slate-300">
                          {pendingParents.map((p) => p.label).join(" & ")}
                        </span>
                      </p>
                    )}

                    {isBlocked && step.blockerReason && (
                      <p className="mt-1 text-xs font-medium text-rose-600 dark:text-rose-300">
                        Issue reported: {step.blockerReason} — complete the backup steps above to unlock this step.
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-2 pt-1">
                  <span className="hidden text-xs font-medium text-slate-400 sm:inline">
                    {isOpen ? "Hide" : isLocked ? "Preview" : "Open"}
                  </span>
                  <ChevronDown
                    className={cn(
                      "h-5 w-5 text-slate-400 transition-transform duration-200",
                      isOpen && "rotate-180 text-sky-600 dark:text-sky-400"
                    )}
                  />
                </div>
              </button>

              {/* Expanded Dropdown Panel */}
              {isOpen && (
                <div className="border-t border-slate-200/80 bg-slate-50/40 px-5 py-5 dark:border-slate-800 dark:bg-slate-950/35">
                  {onSpeakNode && (
                    <div className="mb-3 flex justify-end">
                      <SpeakButton
                        speaking={speakingNodeId === step.id}
                        onClick={() => onSpeakNode(step.id)}
                      />
                    </div>
                  )}
                  <p className="mb-5 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                    {step.description}
                  </p>

                  {/* Locked Notice if user previews a locked step */}
                  {isLocked && pendingParents.length > 0 && (
                    <div className="mb-5 flex items-center gap-2.5 rounded-xl border border-slate-200 bg-white px-4 py-3 text-xs text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300">
                      <Lock className="h-4 w-4 shrink-0 text-slate-400" />
                      <span>
                        This step is currently waiting on{" "}
                        <strong>
                          {pendingParents.map((p) => p.label).join(" & ")}
                        </strong>
                        . Once you mark {pendingParents.length === 1 ? "that step" : "those steps"} done, this step will unlock automatically.
                      </span>
                    </div>
                  )}

                  {step.alternative && (
                    <div className="mb-5">
                      <AlternativeCard alternative={step.alternative} />
                    </div>
                  )}

                  {/* Two-Column Action Content */}
                  <div className="grid gap-5 lg:grid-cols-2">
                    {/* Left: Checklist + Ready-to-Use Letter */}
                    <div className="space-y-4">
                      {/* Documents Checklist */}
                      <section className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900/90">
                        <h4 className="mb-2.5 text-xs font-bold text-slate-800 dark:text-slate-200">
                          Documents You&apos;ll Need ({step.requiredDocs.length})
                        </h4>
                        <ul className="space-y-2">
                          {step.requiredDocs.map((doc) => {
                            const key = `${step.id}:${doc}`;
                            const isChecked = Boolean(checkedDocs[key]);
                            return (
                              <li key={doc}>
                                <label className="flex cursor-pointer items-start gap-2.5 rounded-lg p-1.5 transition hover:bg-slate-50 dark:hover:bg-slate-800/70">
                                  <input
                                    type="checkbox"
                                    checked={isChecked}
                                    onChange={() =>
                                      setCheckedDocs((prev) => ({
                                        ...prev,
                                        [key]: !prev[key],
                                      }))
                                    }
                                    className="mt-0.5 h-4 w-4 rounded border-slate-300 accent-sky-600 dark:border-slate-600 dark:accent-sky-400"
                                  />
                                  <span
                                    className={cn(
                                      "text-xs leading-snug",
                                      isChecked
                                        ? "text-slate-400 line-through dark:text-slate-500"
                                        : "text-slate-700 dark:text-slate-200"
                                    )}
                                  >
                                    {doc}
                                  </span>
                                </label>
                              </li>
                            );
                          })}
                        </ul>
                      </section>

                      {/* Copyable Letter */}
                      <section className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900/90">
                        <div className="mb-2.5 flex items-center justify-between gap-2">
                          <h4 className="flex items-center gap-1.5 text-xs font-bold text-slate-800 dark:text-slate-200">
                            <FileText className="h-3.5 w-3.5 text-sky-600 dark:text-sky-400" />
                            Ready-to-Use Letter
                          </h4>
                          <button
                            type="button"
                            onClick={() =>
                              void handleCopyLetter(step.id, step.draftedTemplate)
                            }
                            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-semibold text-slate-700 transition hover:border-sky-400 hover:text-sky-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:border-sky-400/60"
                          >
                            {copiedId === step.id ? (
                              <>
                                <Check className="h-3 w-3 text-emerald-500" />
                                Copied!
                              </>
                            ) : (
                              <>
                                <Copy className="h-3 w-3" />
                                Copy Letter
                              </>
                            )}
                          </button>
                        </div>
                        <pre className="max-h-48 overflow-y-auto whitespace-pre-wrap rounded-xl border border-slate-200 bg-slate-50 p-3 font-mono text-[11px] leading-relaxed text-slate-700 dark:border-slate-800 dark:bg-slate-950/90 dark:text-slate-300">
                          {step.draftedTemplate}
                        </pre>
                      </section>
                    </div>

                    {/* Right: Quick Document Check */}
                    <div>
                      <DocumentAuditorPanel
                        node={step}
                        demoMode={demoMode}
                        onTriggerBlockerFromAudit={onTriggerBlockerFromAudit}
                      />
                    </div>
                  </div>

                  {/* Step Completion Footer Bar */}
                  <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200/80 pt-4 dark:border-slate-800">
                    <div>
                      {!isCompleted && (
                        <button
                          type="button"
                          onClick={() => onReportBlocker(step.id)}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-semibold text-rose-700 transition hover:bg-rose-100 dark:border-rose-500/40 dark:bg-rose-500/10 dark:text-rose-300 dark:hover:bg-rose-500/20"
                        >
                          <HelpCircle className="h-4 w-4" />
                          Stuck on this step? Find alternate path
                        </button>
                      )}
                    </div>

                    <div className="flex items-center gap-2">
                      {isReady && (
                        <button
                          type="button"
                          onClick={() => onCompleteNode(step.id)}
                          className="inline-flex items-center gap-2 rounded-xl bg-sky-600 px-5 py-2.5 text-xs font-bold text-white shadow-sm transition hover:bg-sky-500 active:scale-[0.99] dark:bg-sky-500 dark:text-slate-950 dark:hover:bg-sky-400"
                        >
                          <PlayCircle className="h-4 w-4" />
                          Mark Done &amp; Open Next Step
                        </button>
                      )}

                      {isCompleted && (
                        <span className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2 text-xs font-bold text-emerald-700 dark:border-emerald-500/40 dark:bg-emerald-500/10 dark:text-emerald-300">
                          <CheckCircle2 className="h-4 w-4" />
                          Step Completed
                        </span>
                      )}

                      {isLocked && (
                        <span className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-100 px-4 py-2 text-xs font-semibold text-slate-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-400">
                          <Lock className="h-3.5 w-3.5" />
                          Waiting on earlier steps
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
