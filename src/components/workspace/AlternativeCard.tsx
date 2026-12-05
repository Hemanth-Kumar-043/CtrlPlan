import { Lightbulb, PiggyBank, Zap } from "lucide-react";
import type { StepAlternative } from "@/types/graph";

/** "Easier & cheaper way" suggestion shown on every step that has one. */
export function AlternativeCard({ alternative }: { alternative: StepAlternative }) {
  return (
    <section className="rounded-2xl border border-emerald-200 bg-gradient-to-br from-emerald-50 via-white to-sky-50 p-4 dark:border-emerald-500/35 dark:from-emerald-500/10 dark:via-slate-900/80 dark:to-sky-500/10">
      <h4 className="mb-1.5 flex items-center gap-1.5 text-xs font-bold text-emerald-800 dark:text-emerald-300">
        <Lightbulb className="h-3.5 w-3.5" />
        Easier &amp; cheaper way
      </h4>
      <p className="text-sm font-semibold text-slate-900 dark:text-white">{alternative.title}</p>
      <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-300">{alternative.details}</p>
      <div className="mt-3 flex flex-wrap gap-2">
        <span className="inline-flex items-center gap-1 rounded-full border border-emerald-300 bg-emerald-100/80 px-2.5 py-1 text-[11px] font-semibold text-emerald-800 dark:border-emerald-400/40 dark:bg-emerald-500/15 dark:text-emerald-200">
          <PiggyBank className="h-3 w-3" />
          {alternative.savings}
        </span>
        <span className="inline-flex items-center gap-1 rounded-full border border-sky-300 bg-sky-100/80 px-2.5 py-1 text-[11px] font-semibold text-sky-800 dark:border-sky-400/40 dark:bg-sky-500/15 dark:text-sky-200">
          <Zap className="h-3 w-3" />
          {alternative.effort}
        </span>
      </div>
      <p className="mt-2.5 text-[10px] text-slate-500 dark:text-slate-400">
        Fees and rules change. Confirm on the official website or helpline before you rely on this.
      </p>
    </section>
  );
}
