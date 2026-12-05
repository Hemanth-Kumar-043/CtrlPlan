import type { NodeStatus } from "@/types/graph";

/**
 * Single-source project title placeholder for Team ZEROTH (HackBites 4.0).
 * Swap this string once your final product name is decided to update UI headers,
 * HTML metadata, and pre-drafted letter signatures automatically.
 */
export const PROJECT_NAME = "[PROJECT_NAME]";

export const PROJECT_TAGLINE =
  "State-Aware Civic Dependency Orchestrator — Convert tangled public service workflows into verified, self-healing execution graphs.";

export const MAX_AUDIT_FILES = 2;
export const MAX_AUDIT_FILE_BYTES = 4 * 1024 * 1024; // 4 MB per file (Vercel-safe)

export const STATUS_META: Record<
  NodeStatus,
  {
    label: string;
    badgeClass: string;
    borderClass: string;
    bgClass: string;
    dotClass: string;
  }
> = {
  locked: {
    label: "Locked",
    badgeClass: "bg-slate-800/90 text-slate-300 border-slate-700",
    borderClass: "border-slate-700/80",
    bgClass: "bg-slate-900/85",
    dotClass: "bg-slate-500",
  },
  ready: {
    label: "Ready",
    badgeClass: "bg-sky-500/15 text-sky-300 border-sky-400/40",
    borderClass: "border-sky-400/80 shadow-[0_0_24px_rgba(56,189,248,0.18)]",
    bgClass: "bg-slate-900/95",
    dotClass: "bg-sky-400",
  },
  completed: {
    label: "Completed",
    badgeClass: "bg-emerald-500/15 text-emerald-300 border-emerald-400/40",
    borderClass: "border-emerald-400/80 shadow-[0_0_22px_rgba(52,211,153,0.16)]",
    bgClass: "bg-slate-900/95",
    dotClass: "bg-emerald-400",
  },
  blocked: {
    label: "Blocked",
    badgeClass: "bg-rose-500/15 text-rose-300 border-rose-400/45",
    borderClass: "border-rose-500/90 shadow-[0_0_26px_rgba(244,63,94,0.25)]",
    bgClass: "bg-slate-950/95",
    dotClass: "bg-rose-500",
  },
};

export const QUICK_BLOCKER_CHIPS = [
  "Unstamped discharge summary",
  "Missing local address proof",
  "Name spelling mismatch on Aadhaar vs certificate",
  "Hospital refused itemized final bill breakdown",
  "Landlord declined notarized rent agreement",
];
