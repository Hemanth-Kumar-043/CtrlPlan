"use client";

import { memo } from "react";
import { Handle, Position, type Node, type NodeProps } from "@xyflow/react";
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  FileSearch,
  Lock,
  PlayCircle,
  ShieldAlert,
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
          "border-amber-400/90 shadow-[0_0_28px_rgba(251,191,36,0.22)]",
        isSelected && "ring-2 ring-sky-400/90 ring-offset-2 ring-offset-slate-950",
        isNewlyUnlocked && "ring-2 ring-emerald-400/80",
        isLocked && "opacity-75 hover:opacity-95"
      )}
    >
      {/* Incoming prerequisite handle */}
      <Handle
        type="target"
        position={Position.Left}
        className="!h-3 !w-3 !border-2 !border-slate-950 !bg-slate-400 group-hover:!bg-sky-400"
      />

      {/* Top Accent Strip */}
      <div
        className={cn(
          "absolute inset-x-4 top-0 h-[3px] rounded-b-full",
          isCompleted && "bg-emerald-400",
          isReady && !graphNode.isRecoveryNode && "bg-sky-400",
          isBlocked && "bg-rose-500",
          isLocked && "bg-slate-700",
          graphNode.isRecoveryNode && !isCompleted && "bg-amber-400"
        )}
      />

      {/* Header Row: Status + Category + Est Days */}
      <div className="mb-2.5 flex items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <span
            className={cn(
              "inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[11px] font-semibold tracking-wide uppercase",
              meta.badgeClass
            )}
          >
            <span className={cn("h-1.5 w-1.5 rounded-full", meta.dotClass)} />
            {meta.label}
          </span>

          {graphNode.isRecoveryNode && (
            <span className="inline-flex items-center gap-1 rounded-full border border-amber-400/45 bg-amber-500/15 px-2 py-0.5 text-[10px] font-bold tracking-wider text-amber-300 uppercase">
              <Sparkles className="h-2.5 w-2.5" />
              Recovery
            </span>
          )}
        </div>

        <span className="inline-flex shrink-0 items-center gap-1 rounded-md bg-slate-800/90 px-2 py-0.5 text-[11px] font-medium text-slate-300">
          <Clock className="h-3 w-3 text-slate-400" />
          ~{graphNode.estDays}d
        </span>
      </div>

      {/* Category & Title */}
      <p className="mb-0.5 text-[11px] font-medium tracking-wide text-slate-400 uppercase">
        {graphNode.category}
      </p>
      <h3 className="mb-1.5 text-sm leading-snug font-semibold text-slate-100">
        {graphNode.label}
      </h3>
      <p className="line-clamp-2 text-xs leading-relaxed text-slate-400">
        {graphNode.description}
      </p>

      {/* Blocker Alert Banner */}
      {isBlocked && graphNode.blockerReason && (
        <div className="mt-2.5 flex items-start gap-1.5 rounded-lg border border-rose-500/40 bg-rose-500/10 px-2.5 py-1.5 text-[11px] text-rose-200">
          <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-400" />
          <span className="line-clamp-2 font-medium">
            Blocked: {graphNode.blockerReason}
          </span>
        </div>
      )}

      {/* Required Docs Pill Summary */}
      <div className="mt-3 flex items-center justify-between border-t border-slate-800/90 pt-2.5 text-[11px] text-slate-400">
        <span className="inline-flex items-center gap-1">
          <FileSearch className="h-3.5 w-3.5 text-sky-400/80" />
          {graphNode.requiredDocs.length} doc
          {graphNode.requiredDocs.length === 1 ? "" : "s"} required
        </span>
        <span className="font-medium text-sky-300/90 group-hover:underline">
          Open Drawer →
        </span>
      </div>

      {/* Action Buttons Row */}
      <div
        className="mt-2.5 flex items-center gap-2"
        onClick={(e) => e.stopPropagation()}
      >
        {isReady && (
          <button
            type="button"
            onClick={() => onComplete(graphNode.id)}
            className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-sky-500 px-2.5 py-1.5 text-xs font-semibold text-slate-950 transition hover:bg-sky-400 active:scale-[0.98]"
          >
            <PlayCircle className="h-3.5 w-3.5" />
            Mark Complete
          </button>
        )}

        {isCompleted && (
          <div className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-emerald-500/35 bg-emerald-500/10 px-2.5 py-1.5 text-xs font-semibold text-emerald-300">
            <CheckCircle2 className="h-3.5 w-3.5" />
            Verified
          </div>
        )}

        {isLocked && (
          <div className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-slate-700/80 bg-slate-800/70 px-2.5 py-1.5 text-xs font-medium text-slate-400">
            <Lock className="h-3.5 w-3.5" />
            Locked
          </div>
        )}

        {isBlocked && (
          <div className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-rose-500/40 bg-rose-500/15 px-2.5 py-1.5 text-xs font-semibold text-rose-300">
            <AlertTriangle className="h-3.5 w-3.5" />
            Recovery Active
          </div>
        )}

        {!isCompleted && (
          <button
            type="button"
            onClick={() => onReportBlocker(graphNode.id)}
            title="Report a real-world blocker to dynamically re-route this dependency graph"
            className="inline-flex items-center justify-center gap-1 rounded-lg border border-rose-500/40 bg-rose-500/10 px-2.5 py-1.5 text-xs font-semibold text-rose-300 transition hover:border-rose-400 hover:bg-rose-500/20 active:scale-[0.98]"
          >
            <AlertTriangle className="h-3.5 w-3.5" />
            Blocker
          </button>
        )}
      </div>

      {/* Outgoing dependency handle */}
      <Handle
        type="source"
        position={Position.Right}
        className="!h-3 !w-3 !border-2 !border-slate-950 !bg-slate-400 group-hover:!bg-sky-400"
      />
    </div>
  );
}

export const CivicNodeCard = memo(CivicNodeCardComponent);
