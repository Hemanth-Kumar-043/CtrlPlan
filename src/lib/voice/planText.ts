import type { GraphNode } from "@/types/graph";

export type Dict = Record<string, string>;

/**
 * Fields that get translated. Deliberately NOT translated:
 *  - draftedTemplate: letters go to Indian offices and should stay in their official wording
 *  - blockerReason: the user's own words
 */
function nodeStrings(n: GraphNode): string[] {
  return [
    n.label,
    n.description,
    n.category,
    ...n.requiredDocs,
    ...(n.alternative
      ? [n.alternative.title, n.alternative.details, n.alternative.savings, n.alternative.effort]
      : []),
  ];
}

export function collectStrings(title: string, nodes: GraphNode[]): string[] {
  const all = [title, ...nodes.flatMap(nodeStrings)].map((s) => s.trim()).filter(Boolean);
  return [...new Set(all)];
}

const t = (dict: Dict, s: string) => dict[s.trim()] ?? s;

export function translateNode(n: GraphNode, dict: Dict): GraphNode {
  return {
    ...n,
    label: t(dict, n.label),
    description: t(dict, n.description),
    category: t(dict, n.category),
    requiredDocs: n.requiredDocs.map((d) => t(dict, d)),
    alternative: n.alternative && {
      title: t(dict, n.alternative.title),
      details: t(dict, n.alternative.details),
      savings: t(dict, n.alternative.savings),
      effort: t(dict, n.alternative.effort),
    },
  };
}

/** What gets read aloud for a step: title, what to do, documents, then the cheaper way. */
export function nodeSpeechText(n: GraphNode): string {
  const parts = [n.label, n.description];
  if (n.requiredDocs.length) parts.push(n.requiredDocs.join(", "));
  if (n.alternative) parts.push(n.alternative.title, n.alternative.details, n.alternative.savings);
  return parts.map((p) => p.replace(/[.\s]+$/, "")).join(". ") + ".";
}
