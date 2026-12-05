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
    ? "#fbbf24"
    : isSatisfied
      ? "#34d399"
      : "#475569";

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
            className={`max-w-[175px] truncate rounded-full border px-2 py-0.5 text-[10px] font-medium shadow-sm backdrop-blur-md ${
              isRecovery
                ? "border-amber-400/50 bg-amber-950/90 text-amber-200"
                : isSatisfied
                  ? "border-emerald-500/40 bg-emerald-950/85 text-emerald-200"
                  : "border-slate-700/80 bg-slate-900/90 text-slate-300"
            }`}
          >
            {data.reason}
          </div>
        </EdgeLabelRenderer>
      )}
    </>
  );
}
