import dagre from "@dagrejs/dagre";
import type { GraphEdge, GraphNode } from "@/types/graph";

const NODE_WIDTH = 316;
const NODE_HEIGHT = 205;

/**
 * Deterministic Left-to-Right (LR) DAG auto-layout using @dagrejs/dagre.
 * Guarantees crisp spacing with zero node overlap after initial generation
 * and after live recovery node injection.
 */
export function layoutGraphNodes(
  nodes: GraphNode[],
  edges: GraphEdge[],
  direction: "LR" | "TB" = "LR"
): GraphNode[] {
  if (nodes.length === 0) return [];

  const g = new dagre.graphlib.Graph();
  g.setDefaultEdgeLabel(() => ({}));
  g.setGraph({
    rankdir: direction,
    nodesep: 64,
    ranksep: 136,
    marginx: 40,
    marginy: 40,
  });

  for (const node of nodes) {
    g.setNode(node.id, { width: NODE_WIDTH, height: NODE_HEIGHT });
  }

  const nodeIds = new Set(nodes.map((n) => n.id));
  for (const edge of edges) {
    if (nodeIds.has(edge.source) && nodeIds.has(edge.target) && edge.source !== edge.target) {
      g.setEdge(edge.source, edge.target);
    }
  }

  dagre.layout(g);

  return nodes.map((node) => {
    const pos = g.node(node.id);
    if (!pos) return node;
    return {
      ...node,
      position: {
        x: Math.round(pos.x - NODE_WIDTH / 2),
        y: Math.round(pos.y - NODE_HEIGHT / 2),
      },
    };
  });
}
