"use client";

import {
  BaseEdge,
  EdgeLabelRenderer,
  getSmoothStepPath,
  type Edge,
  type EdgeProps,
} from "@xyflow/react";

export interface CivicEdgeData extends Record<string, unknown> {
  reason: string;
  isRecoveryEdge?: boolean;
  isSatisfied?: boolean;
}

export type CivicFlowEdge = Edge<CivicEdgeData, "civicEdge">;

export function DependencyEdge({
  id,
  sourceX,
  sourceY,
  targetX,
  targetY,
  sourcePosition,
  targetPosition,
  data,
  markerEnd,
}: EdgeProps<CivicFlowEdge>) {
  const [edgePath, labelX, labelY] = getSmoothStepPath({
    sourceX,
    sourceY,
    sourcePosition,
    targetX,
    targetY,
    targetPosition,
    borderRadius: 16,
  });

  const isRecovery = Boolean(data?.isRecoveryEdge);
  const isSatisfied = Boolean(data?.isSatisfied);

  const strokeColor = isRecovery
    ? "#f59e0b"
    : isSatisfied
      ? "#10b981"
      : "#94a3b8";

  return (
    <>
      <BaseEdge
        id={id}
        path={edgePath}
        markerEnd={markerEnd}
        style={{
          stroke: strokeColor,
          strokeWidth: isRecovery ? 2.4 : isSatisfied ? 2.2 : 1.75,
          strokeDasharray: isRecovery ? "6 4" : undefined,
        }}
      />
      {data?.reason && (
        <EdgeLabelRenderer>
          <div
            style={{
              position: "absolute",
              transform: `translate(-50%, -50%) translate(${labelX}px,${labelY}px)`,
              pointerEvents: "none",
            }}
            className={`max-w-[180px] truncate rounded-full border px-2.5 py-0.5 text-[10px] font-medium shadow-xs backdrop-blur-md ${
              isRecovery
                ? "border-amber-300 bg-amber-50/95 text-amber-800 dark:border-amber-400/50 dark:bg-amber-950/90 dark:text-amber-200"
                : isSatisfied
                  ? "border-emerald-300 bg-emerald-50/95 text-emerald-800 dark:border-emerald-500/40 dark:bg-emerald-950/85 dark:text-emerald-200"
                  : "border-slate-200 bg-white/95 text-slate-600 dark:border-slate-700/80 dark:bg-slate-900/90 dark:text-slate-300"
            }`}
          >
            {data.reason}
          </div>
        </EdgeLabelRenderer>
      )}
    </>
  );
}
