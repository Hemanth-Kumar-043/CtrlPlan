"use client";

import { Square, Volume2 } from "lucide-react";

/** Read-aloud toggle. While speaking it becomes a Stop button that silences immediately. */
export function SpeakButton({
  speaking,
  onClick,
  className = "",
}: {
  speaking: boolean;
  onClick: () => void;
  className?: string;
}) {
  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        onClick();
      }}
      aria-label={speaking ? "Stop reading aloud" : "Read this step aloud"}
      title={speaking ? "Stop reading aloud" : "Read this step aloud"}
      className={`inline-flex h-7 items-center gap-1.5 rounded-lg border px-2.5 text-[11px] font-semibold transition ${
        speaking
          ? "border-rose-300 bg-rose-50 text-rose-700 hover:bg-rose-100 dark:border-rose-400/50 dark:bg-rose-500/15 dark:text-rose-200"
          : "border-violet-200 bg-white text-violet-700 hover:border-violet-400 hover:bg-violet-50 dark:border-slate-700 dark:bg-slate-900 dark:text-violet-300 dark:hover:bg-slate-800"
      } ${className}`}
    >
      {speaking ? <Square className="h-3 w-3 fill-current" /> : <Volume2 className="h-3.5 w-3.5" />}
      {speaking ? "Stop" : "Listen"}
    </button>
  );
}
