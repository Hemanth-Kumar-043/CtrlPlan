"use client";

import { memo } from "react";
import { Handle, Position, type Node, type NodeProps } from "@xyflow/react";
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  FileText,
  HelpCircle,
  Lock,
  PlayCircle,
  Sparkles,
} from "lucide-react";
import type { GraphNode } from "@/types/graph";
import { STATUS_META } from "@/lib/constants";
import { cn } from "@/lib/utils";

export interface CivicNodeData extends Record<string, unknown> {
  graphNode: GraphNode;
  isSelected: boolean;
  isNewlyInjected: boolean;
  isNewlyUnlocked: boolean;
  onComplete: (nodeId: string) => void;
  onReportBlocker: (nodeId: string) => void;
  onInspect: (nodeId: string) => void;
}

export type CivicFlowNode = Node<CivicNodeData, "civicNode">;

function CivicNodeCardComponent({ data }: NodeProps<CivicFlowNode>) {
  const {
    graphNode,
    isSelected,
    isNewlyInjected,
    isNewlyUnlocked,
    onComplete,
    onReportBlocker,
    onInspect,
  } = data;

  const meta = STATUS_META[graphNode.status];
  const isLocked = graphNode.status === "locked";
  const isReady = graphNode.status === "ready";
  const isCompleted = graphNode.status === "completed";
  const isBlocked = graphNode.status === "blocked";

  return (
    <div
      data-node-id={graphNode.id}
      data-recovery-enter={isNewlyInjected ? "true" : "false"}
      onClick={() => onInspect(graphNode.id)}
      className={cn(
        "group relative w-[312px] cursor-pointer rounded-2xl border p-4 text-left transition-all duration-200 select-none",
        meta.bgClass,
        meta.borderClass,
        graphNode.isRecoveryNode &&
          !isCompleted &&
          "border-amber-400 shadow-[0_8px_24px_rgba(245,158,11,0.16)] dark:border-amber-400/90 dark:shadow-[0_0_28px_rgba(251,191,36,0.22)]",
        isSelected &&
          "ring-2 ring-sky-500 ring-offset-2 ring-offset-slate-50 dark:ring-sky-400 dark:ring-offset-slate-950",
        isNewlyUnlocked && "ring-2 ring-emerald-500/80 dark:ring-emerald-400/80",
        isLocked && "opacity-80 hover:opacity-100"
      )}
    >
      <Handle
        type="target"
        position={Position.Left}
        className="!h-3 !w-3 !border-2 !border-white !bg-slate-400 group-hover:!bg-sky-500 dark:!border-slate-950 dark:group-hover:!bg-sky-400"
      />

      {/* Top Accent Bar */}
      <div
        className={cn(
          "absolute inset-x-4 top-0 h-[3px] rounded-b-full",
          isCompleted && "bg-emerald-500 dark:bg-emerald-400",
          isReady && !graphNode.isRecoveryNode && "bg-sky-500 dark:bg-sky-400",
          isBlocked && "bg-rose-500",
          isLocked && "bg-slate-300 dark:bg-slate-700",
          graphNode.isRecoveryNode && !isCompleted && "bg-amber-400"
        )}
      />

      {/* Header: Status + Alternate Badge + Time */}
      <div className="mb-2.5 flex items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <span
            className={cn(
              "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold",
              meta.badgeClass
            )}
          >
            <span className={cn("h-1.5 w-1.5 rounded-full", meta.dotClass)} />
            {meta.label}
          </span>

          {graphNode.isRecoveryNode && (
            <span className="inline-flex items-center gap-1 rounded-full border border-amber-300 bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-800 dark:border-amber-400/45 dark:bg-amber-500/15 dark:text-amber-300">
              <Sparkles className="h-2.5 w-2.5" />
              Backup Step
            </span>
          )}
        </div>

        <span className="inline-flex shrink-0 items-center gap-1 rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600 dark:bg-slate-800/90 dark:text-slate-300">
          <Clock className="h-3 w-3 text-slate-400" />
          ~{graphNode.estDays} {graphNode.estDays === 1 ? "day" : "days"}
        </span>
      </div>

      {/* Category & Step Title */}
      <p className="mb-0.5 text-[11px] font-medium text-slate-500 dark:text-slate-400">
        {graphNode.category}
      </p>
      <h3 className="mb-1.5 text-sm leading-snug font-semibold text-slate-900 dark:text-slate-100">
        {graphNode.label}
      </h3>
      <p className="line-clamp-2 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
        {graphNode.description}
      </p>

      {/* Issue Alert Banner */}
      {isBlocked && graphNode.blockerReason && (
        <div className="mt-2.5 flex items-start gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-[11px] text-rose-700 dark:border-rose-500/40 dark:bg-rose-500/10 dark:text-rose-200">
          <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-500 dark:text-rose-400" />
          <span className="line-clamp-2 font-medium">
            Issue: {graphNode.blockerReason}
          </span>
        </div>
      )}

      {/* Checklist Link Row */}
      <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-2.5 text-[11px] text-slate-500 dark:border-slate-800/90 dark:text-slate-400">
        <span className="inline-flex items-center gap-1">
          <FileText className="h-3.5 w-3.5 text-sky-600 dark:text-sky-400/80" />
          {graphNode.requiredDocs.length}{" "}
          {graphNode.requiredDocs.length === 1 ? "document" : "documents"}
        </span>
        <span className="font-semibold text-sky-600 group-hover:underline dark:text-sky-300/90">
          View checklist →
        </span>
      </div>

      {/* Action Buttons */}
      <div
        className="mt-2.5 flex items-center gap-2"
        onClick={(e) => e.stopPropagation()}
      >
        {isReady && (
          <button
            type="button"
            onClick={() => onComplete(graphNode.id)}
            className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-sky-600 px-2.5 py-1.5 text-xs font-semibold text-white transition hover:bg-sky-500 active:scale-[0.98] dark:bg-sky-500 dark:text-slate-950 dark:hover:bg-sky-400"
          >
            <PlayCircle className="h-3.5 w-3.5" />
            Mark Done
          </button>
        )}

        {isCompleted && (
          <div className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-xs font-semibold text-emerald-700 dark:border-emerald-500/35 dark:bg-emerald-500/10 dark:text-emerald-300">
            <CheckCircle2 className="h-3.5 w-3.5" />
            Completed
          </div>
        )}

        {isLocked && (
          <div className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-500 dark:border-slate-700/80 dark:bg-slate-800/70 dark:text-slate-400">
            <Lock className="h-3.5 w-3.5" />
            Finish earlier step
          </div>
        )}

        {isBlocked && (
          <div className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-xs font-semibold text-rose-700 dark:border-rose-500/40 dark:bg-rose-500/15 dark:text-rose-300">
            <AlertTriangle className="h-3.5 w-3.5" />
            Backup steps added
          </div>
        )}

        {!isCompleted && (
          <button
            type="button"
            onClick={() => onReportBlocker(graphNode.id)}
            title="Stuck on this step? Get alternate backup steps."
            className="inline-flex items-center justify-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-xs font-semibold text-rose-700 transition hover:border-rose-300 hover:bg-rose-100 active:scale-[0.98] dark:border-rose-500/40 dark:bg-rose-500/10 dark:text-rose-300 dark:hover:bg-rose-500/20"
          >
            <HelpCircle className="h-3.5 w-3.5" />
            Stuck?
          </button>
        )}
      </div>

      <Handle
        type="source"
        position={Position.Right}
        className="!h-3 !w-3 !border-2 !border-white !bg-slate-400 group-hover:!bg-sky-500 dark:!border-slate-950 dark:group-hover:!bg-sky-400"
      />
    </div>
  );
}

export const CivicNodeCard = memo(CivicNodeCardComponent);
