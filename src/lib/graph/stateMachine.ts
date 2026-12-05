import type { GraphEdge, GraphNode, NodeStatus } from "@/types/graph";
import { layoutGraphNodes } from "@/lib/graph/layout";

/**
 * Ensures the directed graph is strictly acyclic (DAG) by removing any edge
 * that would introduce a cycle or point to a missing node.
 */
export function ensureAcyclicEdges(
  nodes: GraphNode[],
  edges: GraphEdge[]
): GraphEdge[] {
  const validIds = new Set(nodes.map((n) => n.id));
  const adjacency = new Map<string, Set<string>>();
  for (const n of nodes) {
    adjacency.set(n.id, new Set());
  }

  const hasPath = (from: string, target: string): boolean => {
    const visited = new Set<string>();
    const stack = [from];
    while (stack.length > 0) {
      const curr = stack.pop()!;
      if (curr === target) return true;
      if (visited.has(curr)) continue;
      visited.add(curr);
      const next = adjacency.get(curr);
      if (next) {
        for (const neighbor of next) {
          if (!visited.has(neighbor)) stack.push(neighbor);
        }
      }
    }
    return false;
  };

  const seenPairs = new Set<string>();
  const safeEdges: GraphEdge[] = [];

  for (const edge of edges) {
    if (!validIds.has(edge.source) || !validIds.has(edge.target)) continue;
    if (edge.source === edge.target) continue;

    const pairKey = `${edge.source}-->${edge.target}`;
    if (seenPairs.has(pairKey)) continue;

    // Adding source -> target creates a cycle iff target can already reach source
    if (hasPath(edge.target, edge.source)) continue;

    seenPairs.add(pairKey);
    adjacency.get(edge.source)!.add(edge.target);
    safeEdges.push(edge);
  }

  return safeEdges;
}

/**
 * Deterministic state-lock evaluator:
 * - `completed` stays `completed`.
 * - `blocked` stays `blocked` until ALL incoming prerequisites (including newly injected
 *   recovery nodes) are `completed`, at which point it automatically resolves to `ready`.
 * - Otherwise, a node with zero incoming edges or all incoming parents `completed` is `ready`;
 *   any unsatisfied parent keeps it `locked`.
 */
export function recomputeGraphStates(
  nodes: GraphNode[],
  edges: GraphEdge[]
): GraphNode[] {
  const safeEdges = ensureAcyclicEdges(nodes, edges);
  const statusById = new Map<string, NodeStatus>();
  for (const n of nodes) {
    statusById.set(n.id, n.status);
  }

  const incomingByTarget = new Map<string, GraphEdge[]>();
  for (const n of nodes) {
    incomingByTarget.set(n.id, []);
  }
  for (const e of safeEdges) {
    incomingByTarget.get(e.target)?.push(e);
  }

  return nodes.map((node) => {
    if (node.status === "completed") {
      return node;
    }

    const incoming = incomingByTarget.get(node.id) ?? [];
    const allParentsCompleted =
      incoming.length === 0 ||
      incoming.every((edge) => statusById.get(edge.source) === "completed");

    if (node.status === "blocked") {
      const hasRecoveryParent = incoming.some((e) => e.isRecoveryEdge);
      if (hasRecoveryParent && allParentsCompleted) {
        return {
          ...node,
          status: "ready",
          blockerReason: undefined,
        };
      }
      return node;
    }

    return {
      ...node,
      status: allParentsCompleted ? "ready" : "locked",
    };
  });
}

/**
 * Readiness Score % (0-100): percentage of total steps completed.
 */
export function calculateReadinessScore(nodes: GraphNode[]): number {
  if (nodes.length === 0) return 0;
  const completedCount = nodes.filter((n) => n.status === "completed").length;
  return Math.round((completedCount / nodes.length) * 100);
}

/**
 * Computes estimated bureaucratic days saved through parallel DAG execution
 * and pre-flight rejection avoidance.
 */
export function calculateEstimatedDaysSaved(
  nodes: GraphNode[],
  edges: GraphEdge[]
): number {
  if (nodes.length === 0) return 0;
  const totalSequentialDays = nodes.reduce((sum, n) => sum + Math.max(1, n.estDays), 0);

  // Compute critical path (longest path in DAG)
  const incoming = new Map<string, string[]>();
  const outgoing = new Map<string, string[]>();
  const inDegree = new Map<string, number>();
  const daysById = new Map<string, number>();

  for (const n of nodes) {
    incoming.set(n.id, []);
    outgoing.set(n.id, []);
    inDegree.set(n.id, 0);
    daysById.set(n.id, Math.max(1, n.estDays));
  }

  for (const e of ensureAcyclicEdges(nodes, edges)) {
    outgoing.get(e.source)?.push(e.target);
    incoming.get(e.target)?.push(e.source);
    inDegree.set(e.target, (inDegree.get(e.target) ?? 0) + 1);
  }

  const queue: string[] = [];
  const longestTo = new Map<string, number>();

  for (const n of nodes) {
    if ((inDegree.get(n.id) ?? 0) === 0) {
      queue.push(n.id);
      longestTo.set(n.id, daysById.get(n.id) ?? 1);
    }
  }

  let criticalPathDays = 0;
  while (queue.length > 0) {
    const curr = queue.shift()!;
    const currDist = longestTo.get(curr) ?? daysById.get(curr) ?? 1;
    criticalPathDays = Math.max(criticalPathDays, currDist);

    for (const next of outgoing.get(curr) ?? []) {
      const candidate = currDist + (daysById.get(next) ?? 1);
      if (candidate > (longestTo.get(next) ?? 0)) {
        longestTo.set(next, candidate);
      }
      const nextDeg = (inDegree.get(next) ?? 1) - 1;
      inDegree.set(next, nextDeg);
      if (nextDeg === 0) queue.push(next);
    }
  }

  const parallelSavings = Math.max(2, totalSequentialDays - criticalPathDays);
  const completedBonus = nodes.filter((n) => n.status === "completed").length * 2;
  return Math.max(4, parallelSavings + 5 + completedBonus);
}

/**
 * Marks a `ready` node as `completed` (or toggles completion cleanly),
 * unlocks newly satisfied downstream nodes, and recalculates telemetry.
 */
export function completeNodeAndUnlock(
  nodes: GraphNode[],
  edges: GraphEdge[],
  nodeId: string
): {
  nodes: GraphNode[];
  newlyUnlockedIds: string[];
  readinessScore: number;
  estimatedDaysSaved: number;
} {
  const prevStatus = new Map(nodes.map((n) => [n.id, n.status]));

  const updated = nodes.map((n) =>
    n.id === nodeId
      ? { ...n, status: "completed" as NodeStatus, blockerReason: undefined }
      : n
  );

  const recomputed = recomputeGraphStates(updated, edges);
  const newlyUnlockedIds = recomputed
    .filter(
      (n) =>
        n.id !== nodeId &&
        n.status === "ready" &&
        (prevStatus.get(n.id) === "locked" || prevStatus.get(n.id) === "blocked")
    )
    .map((n) => n.id);

  return {
    nodes: recomputed,
    newlyUnlockedIds,
    readinessScore: calculateReadinessScore(recomputed),
    estimatedDaysSaved: calculateEstimatedDaysSaved(recomputed, edges),
  };
}

/**
 * Merges dynamically generated recovery nodes & re-wired edges ahead of a blocked node,
 * enforces DAG acyclicity, recomputes statuses, and runs Dagre auto-layout.
 */
export function applyRecoverySubgraph(params: {
  nodes: GraphNode[];
  edges: GraphEdge[];
  blockedNodeId: string;
  blockerReason: string;
  recoveryNodes: GraphNode[];
  newEdges: GraphEdge[];
  removedEdgeIds?: string[];
}): {
  nodes: GraphNode[];
  edges: GraphEdge[];
  injectedNodeIds: string[];
  readinessScore: number;
} {
  const {
    nodes,
    edges,
    blockedNodeId,
    blockerReason,
    recoveryNodes,
    newEdges,
    removedEdgeIds = [],
  } = params;

  const existingIds = new Set(nodes.map((n) => n.id));
  const sanitizedRecoveryNodes: GraphNode[] = recoveryNodes.map((rn, idx) => {
    const uniqueId = existingIds.has(rn.id)
      ? `${rn.id}-rec-${Date.now().toString(36)}-${idx}`
      : rn.id;
    existingIds.add(uniqueId);
    return {
      ...rn,
      id: uniqueId,
      status: "locked",
      isRecoveryNode: true,
    };
  });

  // Remap edge IDs if recovery node IDs changed
  const idRemap = new Map<string, string>();
  recoveryNodes.forEach((rn, idx) => {
    idRemap.set(rn.id, sanitizedRecoveryNodes[idx].id);
  });

  const removedSet = new Set(removedEdgeIds);
  const retainedEdges = edges.filter((e) => !removedSet.has(e.id));

  const mappedNewEdges: GraphEdge[] = newEdges.map((ne, idx) => ({
    ...ne,
    id: ne.id || `e-rec-${Date.now().toString(36)}-${idx}`,
    source: idRemap.get(ne.source) ?? ne.source,
    target: idRemap.get(ne.target) ?? ne.target,
    isRecoveryEdge: true,
  }));

  // Ensure at least one recovery node connects into blockedNodeId
  const connectsToBlocked = mappedNewEdges.some((e) => e.target === blockedNodeId);
  if (!connectsToBlocked && sanitizedRecoveryNodes.length > 0) {
    const lastRec = sanitizedRecoveryNodes[sanitizedRecoveryNodes.length - 1];
    mappedNewEdges.push({
      id: `e-rec-bridge-${Date.now().toString(36)}`,
      source: lastRec.id,
      target: blockedNodeId,
      reason: "Unblocks reported issue",
      isRecoveryEdge: true,
    });
  }

  const updatedBaseNodes = nodes.map((n) =>
    n.id === blockedNodeId
      ? {
          ...n,
          status: "blocked" as NodeStatus,
          blockerReason,
        }
      : n
  );

  const mergedNodes = [...updatedBaseNodes, ...sanitizedRecoveryNodes];
  const mergedEdges = ensureAcyclicEdges(mergedNodes, [
    ...retainedEdges,
    ...mappedNewEdges,
  ]);
  const evaluatedNodes = recomputeGraphStates(mergedNodes, mergedEdges);
  const laidOutNodes = layoutGraphNodes(evaluatedNodes, mergedEdges, "LR");

  return {
    nodes: laidOutNodes,
    edges: mergedEdges,
    injectedNodeIds: sanitizedRecoveryNodes.map((n) => n.id),
    readinessScore: calculateReadinessScore(laidOutNodes),
  };
}
