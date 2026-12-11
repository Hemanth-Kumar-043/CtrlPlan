import type { NodeStatus } from "@/types/graph";

export const PROJECT_NAME = "CtrlPlan";

export const PROJECT_TAGLINE =
  "Turn any complex goal—trips, projects, exams, events, relocations, or paperwork—into a clear, step-by-step action plan.";

export const MAX_AUDIT_FILES = 8;
export const MAX_AUDIT_FILE_BYTES = 4 * 1024 * 1024; // 4 MB per file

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
    label: "Waiting",
    badgeClass:
      "bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800/90 dark:text-slate-300 dark:border-slate-700",
    borderClass: "border-slate-200 dark:border-slate-700/80",
    bgClass: "bg-white/95 dark:bg-slate-900/85",
    dotClass: "bg-slate-400 dark:bg-slate-500",
  },
  ready: {
    label: "Ready",
    badgeClass:
      "bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-500/15 dark:text-sky-300 dark:border-sky-400/40",
    borderClass:
      "border-sky-400 shadow-[0_8px_28px_rgba(14,165,233,0.14)] dark:border-sky-400/80 dark:shadow-[0_0_24px_rgba(56,189,248,0.18)]",
    bgClass: "bg-white dark:bg-slate-900/95",
    dotClass: "bg-sky-500 dark:bg-sky-400",
  },
  completed: {
    label: "Done",
    badgeClass:
      "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-400/40",
    borderClass:
      "border-emerald-400 shadow-[0_8px_24px_rgba(16,185,129,0.12)] dark:border-emerald-400/80 dark:shadow-[0_0_22px_rgba(52,211,153,0.16)]",
    bgClass: "bg-white dark:bg-slate-900/95",
    dotClass: "bg-emerald-500 dark:bg-emerald-400",
  },
  blocked: {
    label: "Needs Fix",
    badgeClass:
      "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-500/15 dark:text-rose-300 dark:border-rose-400/45",
    borderClass:
      "border-rose-400 shadow-[0_8px_24px_rgba(244,63,94,0.16)] dark:border-rose-500/90 dark:shadow-[0_0_26px_rgba(244,63,94,0.25)]",
    bgClass: "bg-white dark:bg-slate-950/95",
    dotClass: "bg-rose-500",
  },
};

export const QUICK_BLOCKER_CHIPS = [
  "Running behind schedule or missed a deadline",
  "Budget is tighter than planned",
  "A booking, vendor, or partner fell through",
  "Missing a required document, stamp, or approval",
  "Details don't match across two documents",
];

// Optional product video for the "How it works" section.
// Drop an MP4 into /public/media and set src (e.g. "/media/tour.mp4"); leave "" to show the built-in animated visuals only.
export const TOUR_VIDEO = { src: "", poster: "" };
