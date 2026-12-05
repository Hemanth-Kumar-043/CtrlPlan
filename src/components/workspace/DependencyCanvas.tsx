"use client";

import { useEffect, useMemo, useRef } from "react";
import {
  Background,
  BackgroundVariant,
  Controls,
  MarkerType,
  MiniMap,
  ReactFlow,
  ReactFlowProvider,
  useReactFlow,
  type EdgeTypes,
  type NodeTypes,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import type { GraphEdge, GraphNode } from "@/types/graph";
import { useTheme } from "@/components/providers/ThemeProvider";
import {
  CivicNodeCard,
  type CivicFlowNode,
  type CivicNodeData,
} from "@/components/workspace/CivicNodeCard";
import {
  DependencyEdge,
  type CivicFlowEdge,
} from "@/components/workspace/DependencyEdge";

gsap.registerPlugin(useGSAP);

interface DependencyCanvasProps {
  nodes: GraphNode[];
  edges: GraphEdge[];
  selectedNodeId: string | null;
  injectedNodeIds: string[];
  newlyUnlockedIds: string[];
  onCompleteNode: (nodeId: string) => void;
  onReportBlocker: (nodeId: string) => void;
  onSelectNode: (nodeId: string | null) => void;
}

const nodeTypes: NodeTypes = {
  civicNode: CivicNodeCard,
};

const edgeTypes: EdgeTypes = {
  civicEdge: DependencyEdge,
};

function DependencyCanvasInner({
  nodes,
  edges,
  selectedNodeId,
  injectedNodeIds,
  newlyUnlockedIds,
  onCompleteNode,
  onReportBlocker,
  onSelectNode,
}: DependencyCanvasProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const { fitView } = useReactFlow();
  const { theme } = useTheme();

  const injectedSet = useMemo(() => new Set(injectedNodeIds), [injectedNodeIds]);
  const unlockedSet = useMemo(() => new Set(newlyUnlockedIds), [newlyUnlockedIds]);

  const statusById = useMemo(
    () => new Map(nodes.map((n) => [n.id, n.status])),
    [nodes]
  );

  const rfNodes: CivicFlowNode[] = useMemo(
    () =>
      nodes.map((n) => ({
        id: n.id,
        type: "civicNode",
        position: n.position,
        draggable: true,
        data: {
          graphNode: n,
          isSelected: n.id === selectedNodeId,
          isNewlyInjected: injectedSet.has(n.id),
          isNewlyUnlocked: unlockedSet.has(n.id),
          onComplete: onCompleteNode,
          onReportBlocker,
          onInspect: (id: string) => onSelectNode(id),
        },
      })),
    [
      nodes,
      selectedNodeId,
      injectedSet,
      unlockedSet,
      onCompleteNode,
      onReportBlocker,
      onSelectNode,
    ]
  );

  const rfEdges: CivicFlowEdge[] = useMemo(
    () =>
      edges.map((e) => {
        const isSatisfied = statusById.get(e.source) === "completed";
        const isRecovery = Boolean(e.isRecoveryEdge);
        const color = isRecovery
          ? "#f59e0b"
          : isSatisfied
            ? "#10b981"
            : "#94a3b8";

        return {
          id: e.id,
          source: e.source,
          target: e.target,
          type: "civicEdge",
          animated: isRecovery || isSatisfied,
          markerEnd: {
            type: MarkerType.ArrowClosed,
            width: 18,
            height: 18,
            color,
          },
          data: {
            reason: e.reason,
            isRecoveryEdge: isRecovery,
            isSatisfied,
          },
        };
      }),
    [edges, statusById]
  );

  useEffect(() => {
    const timer = setTimeout(() => {
      fitView({ padding: 0.22, duration: 500 });
    }, 80);
    return () => clearTimeout(timer);
  }, [nodes.length, injectedNodeIds, fitView]);

  // Smooth GSAP stagger entrance for newly added backup steps
  useGSAP(
    () => {
      if (injectedNodeIds.length === 0 || !containerRef.current) return;
      const targets = containerRef.current.querySelectorAll(
        "[data-recovery-enter='true']"
      );
      if (targets.length === 0) return;

      gsap.fromTo(
        targets,
        { opacity: 0, y: -26, scale: 0.88 },
        {
          opacity: 1,
          y: 0,
          scale: 1,
          duration: 0.65,
          stagger: 0.14,
          ease: "back.out(1.4)",
          clearProps: "transform",
        }
      );
    },
    { dependencies: [injectedNodeIds], scope: containerRef }
  );

  return (
    <div
      ref={containerRef}
      data-lenis-prevent
      className="relative h-full w-full bg-white/30 transition-colors duration-200 dark:bg-[#050814]/50"
    >
      <ReactFlow
        nodes={rfNodes}
        edges={rfEdges}
        nodeTypes={nodeTypes}
        edgeTypes={edgeTypes}
        colorMode={theme}
        fitView
        fitViewOptions={{ padding: 0.22 }}
        minZoom={0.35}
        maxZoom={1.6}
        proOptions={{ hideAttribution: true }}
        onPaneClick={() => onSelectNode(null)}
      >
        <Background
          variant={BackgroundVariant.Dots}
          gap={24}
          size={1.25}
          color={theme === "dark" ? "#1e293b" : "#cbd5e1"}
        />
        <Controls position="bottom-left" showInteractive={false} />
        <MiniMap
          position="bottom-right"
          pannable
          zoomable
          maskColor={
            theme === "dark"
              ? "rgba(5, 8, 20, 0.72)"
              : "rgba(241, 245, 249, 0.72)"
          }
          nodeColor={(node) => {
            const g = (node.data as CivicNodeData | undefined)?.graphNode;
            if (!g) return "#94a3b8";
            if (g.status === "completed") return "#10b981";
            if (g.status === "blocked") return "#f43f5e";
            if (g.isRecoveryNode) return "#f59e0b";
            if (g.status === "ready") return "#0ea5e9";
            return "#94a3b8";
          }}
        />
      </ReactFlow>

      {/* Plain-Language Legend */}
      <div className="pointer-events-none absolute bottom-4 left-1/2 z-10 hidden -translate-x-1/2 items-center gap-4 rounded-full border border-slate-200 bg-white/95 px-4 py-1.5 text-[11px] font-medium text-slate-600 shadow-lg backdrop-blur-md md:flex dark:border-slate-800/90 dark:bg-slate-950/90 dark:text-slate-300">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-sky-500 dark:bg-sky-400" />
          Ready
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-slate-400 dark:bg-slate-500" />
          Waiting
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-emerald-500 dark:bg-emerald-400" />
          Done
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-rose-500" />
          Needs Fix
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-amber-400" />
          Backup Step
        </span>
      </div>
    </div>
  );
}

export function DependencyCanvas(props: DependencyCanvasProps) {
  return (
    <ReactFlowProvider>
      <DependencyCanvasInner {...props} />
    </ReactFlowProvider>
  );
}
