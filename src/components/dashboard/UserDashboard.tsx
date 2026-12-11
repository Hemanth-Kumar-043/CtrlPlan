"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowRight,
  FileCheck2,
  FolderKanban,
  Loader2,
  Sparkles,
  Square,
  Unlock,
} from "lucide-react";
import type { GenerateGraphResponse } from "@/types/graph";
import { useVoiceLanguage } from "@/components/providers/VoiceProvider";
import { VoiceDictation } from "@/components/voice/VoiceDictation";
import { DEMO_PRESET_CARDS } from "@/lib/demo/presets";
import { cacheWorkflowLocally } from "@/lib/storage/sessionWorkflow";
import {
  fetchUserPlans,
  getAuditCount,
  rememberPlanLocally,
  type PlanSummary,
} from "@/lib/dashboard/plans";
import { useAuth } from "@/components/providers/AuthProvider";
import { useTheme } from "@/components/providers/ThemeProvider";
import CountUp from "@/components/react-bits/CountUp";
import DotGrid from "@/components/react-bits/DotGrid";
import SpotlightCard from "@/components/react-bits/SpotlightCard";

const STARTERS = [
  {
    label: "5-Day Trip & Budget",
    prompt:
      "Plan a 5-day trip to Goa with 4 friends on a ₹20,000 per person budget, including travel bookings, stay shortlist, packing checklist, and day-by-day itinerary.",
    presetKey: undefined,
  },
  {
    label: "30-Day Startup / Project Launch",
    prompt:
      "Help me plan a 30-day launch for my web app side project—from MVP scope, beta user feedback, landing page, and analytics to Product Hunt & social launch.",
    presetKey: undefined,
  },
  {
    label: "Exam / Placement Prep",
    prompt:
      "Build a 6-week placement and technical interview prep roadmap covering DSA, system design, resume review, mock interviews, and company applications.",
    presetKey: undefined,
  },
  {
    label: "Hospital Discharge & Insurance",
    prompt: DEMO_PRESET_CARDS[0].prompt,
    presetKey: DEMO_PRESET_CARDS[0].presetKey,
  },
  {
    label: "Bengaluru Relocation",
    prompt: DEMO_PRESET_CARDS[1].prompt,
    presetKey: DEMO_PRESET_CARDS[1].presetKey,
  },
];

function formatDate(iso: string | null): string {
  if (!iso) return "Just now";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "Just now";
  return d.toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
}

export function UserDashboard() {
  const router = useRouter();
  const { user } = useAuth();
  const { theme } = useTheme();
  const { language } = useVoiceLanguage();
  const abortRef = useRef<AbortController | null>(null);
  const [heard, setHeard] = useState<{ original: string; lang: string } | null>(null);

  const [prompt, setPrompt] = useState("");
  const [isGenerating, setIsGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [plans, setPlans] = useState<PlanSummary[] | null>(null);
  const [auditCount, setAuditCount] = useState(0);

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    setAuditCount(getAuditCount());
    void fetchUserPlans(user.id).then((p) => {
      if (!cancelled) setPlans(p);
    });
    return () => {
      cancelled = true;
    };
  }, [user]);

  const launch = async (promptText: string, presetKey?: string) => {
    if (isGenerating || !user) return;
    setError(null);
    setIsGenerating(true);
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    try {
      const res = await fetch("/api/graph/generate", {
        method: "POST",
        signal: ctrl.signal,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt: promptText, presetKey, userId: user.id }),
      });
      const data = (await res.json()) as GenerateGraphResponse & { error?: string };
      if (ctrl.signal.aborted) return;
      if (!res.ok || !data.workflow) {
        throw new Error(data.error || "Could not create your action plan.");
      }
      cacheWorkflowLocally(data.workflow);
      rememberPlanLocally(user.id, data.workflow);
      const query = data.source === "cached-demo" ? "?demo=1" : "";
      router.push(`/workspace/${data.workflow.id}${query}`);
    } catch (err) {
      // Stopped by the user: nothing was saved and the UI is already reset.
      if (ctrl.signal.aborted || (err instanceof DOMException && err.name === "AbortError")) return;
      setError(err instanceof Error ? err.message : "Something went wrong. Please try again.");
      setIsGenerating(false);
    }
  };

  /** Stop right now: cancel the request (the server saves nothing) and go back to idle. */
  const stopGenerating = () => {
    abortRef.current?.abort();
    abortRef.current = null;
    setIsGenerating(false);
  };

  const totalPlans = plans?.length ?? 0;
  const tasksUnlocked = (plans ?? []).reduce((sum, p) => sum + p.unlockedCount, 0);
  const firstName = user?.name.split(" ")[0] ?? "there";

  const stats = [
    { label: "Active plans", value: totalPlans, icon: FolderKanban, tone: "text-sky-600 dark:text-sky-300" },
    { label: "Tasks unlocked", value: tasksUnlocked, icon: Unlock, tone: "text-emerald-600 dark:text-emerald-300" },
    { label: "Document audits run", value: auditCount, icon: FileCheck2, tone: "text-amber-600 dark:text-amber-300" },
  ];

  return (
    <div className="relative min-h-screen pt-16 text-slate-900 dark:text-slate-100">
      {/* Hero Quick-Planner */}
      <section
        id="new-plan"
        className="relative scroll-mt-16 overflow-hidden border-b border-slate-200/80 dark:border-slate-800/70"
      >
        <div className="pointer-events-none absolute inset-0 z-0 opacity-60 dark:opacity-70">
          <DotGrid
            dotSize={4}
            gap={26}
            baseColor={theme === "dark" ? "#1e293b" : "#cbd5e1"}
            activeColor={theme === "dark" ? "#38bdf8" : "#0284c7"}
            proximity={130}
            opacity={0.8}
            fade={0.75}
            className="h-full w-full"
          />
        </div>
        <div className="pointer-events-none absolute inset-0 z-[1] bg-[radial-gradient(ellipse_at_top,rgba(14,165,233,0.12),transparent_60%)] dark:bg-[radial-gradient(ellipse_at_top,rgba(56,189,248,0.16),transparent_62%)]" />

        <div className="relative z-10 mx-auto max-w-3xl px-4 pt-14 pb-16 text-center sm:px-6">
          <h1 className="text-3xl font-extrabold tracking-tight sm:text-5xl">
            Welcome back, {firstName}.{" "}
            <span className="bg-gradient-to-r from-sky-600 to-emerald-600 bg-clip-text text-transparent dark:from-sky-400 dark:to-emerald-400">
              What are we planning today?
            </span>
          </h1>

          <div className="mt-8 rounded-2xl border border-slate-200 bg-white/95 p-3 text-left shadow-xl shadow-slate-900/5 backdrop-blur-xl dark:border-slate-700/80 dark:bg-slate-950/90">
            <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2 px-1">
              <label
                htmlFor="dash-goal"
                className="text-xs font-semibold text-slate-600 dark:text-slate-400"
              >
                Describe anything you want to plan — a trip, project, exam, event, or paperwork
              </label>
              <VoiceDictation
                translateTo="English"
                disabled={isGenerating}
                onTranscript={(text, meta) => {
                  setPrompt((prev) => (prev.trim() ? `${prev.trim()} ${text}` : text));
                  setHeard(meta.translated ? { original: meta.original, lang: language.native } : null);
                }}
              />
            </div>
            <div className="flex flex-col gap-3 sm:flex-row">
              <textarea
                id="dash-goal"
                rows={2}
                value={prompt}
                disabled={isGenerating}
                onChange={(e) => {
                  setPrompt(e.target.value);
                  setHeard(null);
                }}
                onKeyDown={(e) => {
                  // Enter submits; Shift+Enter inserts a newline
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    if (prompt.trim()) void launch(prompt.trim());
                  }
                }}
                placeholder='e.g. "Plan a 5-day trip to Goa under ₹20k", "Launch my portfolio site in 2 weeks", or "Relocate to Bengaluru for a new job"'
                className="w-full flex-1 resize-none rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 placeholder-slate-400 outline-none transition focus:border-sky-500 focus:bg-white dark:focus:bg-slate-900 dark:border-slate-800 dark:bg-slate-900/90 dark:text-slate-100 dark:placeholder-slate-500 dark:focus:border-sky-400"
              />
              <button
                type="button"
                disabled={!prompt.trim() || isGenerating}
                onClick={() => void launch(prompt.trim())}
                className="inline-flex h-12 shrink-0 items-center justify-center gap-2 self-end rounded-xl bg-sky-600 px-6 text-sm font-semibold text-white shadow-sm transition hover:bg-sky-500 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-sky-500 dark:text-slate-950 dark:hover:bg-sky-400"
              >
                {isGenerating ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" /> Building…
                  </>
                ) : (
                  <>
                    <Sparkles className="h-4 w-4" /> Create Plan
                  </>
                )}
              </button>
              {isGenerating && (
                <button
                  type="button"
                  onClick={stopGenerating}
                  className="inline-flex h-12 shrink-0 items-center justify-center gap-2 self-end rounded-xl border border-rose-300 bg-rose-50 px-5 text-sm font-semibold text-rose-700 transition hover:bg-rose-100 dark:border-rose-400/50 dark:bg-rose-500/15 dark:text-rose-200 dark:hover:bg-rose-500/25"
                >
                  <Square className="h-3.5 w-3.5 fill-current" /> Stop
                </button>
              )}
            </div>
            {heard && (
              <p className="mt-2 px-1 text-[11px] text-slate-500 dark:text-slate-400">
                You said ({heard.lang}): <span className="italic">{heard.original}</span>. Translated to English above; edit it if needed.
              </p>
            )}
            {error && (
              <p className="mt-2 px-1 text-xs font-medium text-rose-600 dark:text-rose-400">{error}</p>
            )}
          </div>

          <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">Quick start:</span>
            {STARTERS.map((s) => (
              <button
                key={s.label}
                type="button"
                disabled={isGenerating}
                onClick={() => void launch(s.prompt, s.presetKey)}
                className="rounded-full border border-slate-200 bg-white/80 backdrop-blur-md px-4 py-1.5 text-xs font-semibold text-slate-700 shadow-xs transition hover:-translate-y-0.5 hover:border-sky-400 hover:text-sky-700 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:border-sky-400/70 dark:hover:text-sky-300"
              >
                {s.label}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Quick Stats Strip */}
      <section className="mx-auto max-w-6xl px-4 pt-10 sm:px-6">
        <div className="grid grid-cols-3 gap-3 sm:gap-5">
          {stats.map((s) => (
            <div
              key={s.label}
              className="flex flex-col items-center rounded-2xl border border-slate-200 bg-white/80 backdrop-blur-md px-3 py-4 text-center shadow-xs dark:border-slate-800 dark:bg-slate-900/80"
            >
              <s.icon className={`mb-1.5 h-5 w-5 ${s.tone}`} />
              <div className={`text-2xl font-extrabold sm:text-3xl ${s.tone}`}>
                <CountUp key={`${s.label}-${s.value}`} to={s.value} duration={0.9} trigger="load" />
              </div>
              <p className="mt-0.5 text-[11px] font-medium text-slate-500 sm:text-xs dark:text-slate-400">
                {s.label}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* My Active Plans */}
      <section className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:py-12">
        <h2 className="mb-5 text-xl font-bold tracking-tight sm:text-2xl">My Active Plans</h2>

        {plans === null ? (
          <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {[0, 1, 2].map((i) => (
              <div key={i} className="h-44 animate-pulse rounded-3xl bg-slate-200/70 dark:bg-slate-800/60" />
            ))}
          </div>
        ) : plans.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-slate-300 bg-white/70 px-6 py-12 text-center dark:border-slate-700 dark:bg-slate-900/50">
            <FolderKanban className="mx-auto h-8 w-8 text-slate-400" />
            <p className="mt-3 text-sm font-semibold text-slate-700 dark:text-slate-200">No plans yet</p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Describe a goal above or tap a quick-start pill to build your first plan.
            </p>
          </div>
        ) : (
          <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {plans.map((p) => (
              <SpotlightCard
                key={p.id}
                theme={theme}
                spotlightColor="#0ea5e9"
                intensity={theme === "dark" ? 0.18 : 0.12}
                borderGlow={0.7}
                className="rounded-3xl border border-slate-200 !bg-white/75 !p-5 shadow-sm dark:border-slate-800/90 dark:!bg-slate-900/90"
              >
                <div className="flex h-full flex-col justify-between gap-5">
                  <div>
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <h3 className="line-clamp-2 text-base leading-snug font-bold text-slate-900 dark:text-white">
                          {p.title}
                        </h3>
                        <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                          Created {formatDate(p.createdAt)}
                        </p>
                      </div>
                      <div className="shrink-0 text-right">
                        <div className="text-2xl font-extrabold text-sky-600 dark:text-sky-300">
                          <CountUp key={`${p.id}-${p.readinessScore}`} to={p.readinessScore} suffix="%" duration={1} trigger="view" />
                        </div>
                        <p className="text-[10px] font-semibold tracking-wide text-slate-500 uppercase dark:text-slate-400">
                          Readiness
                        </p>
                      </div>
                    </div>

                    <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-sky-500 to-emerald-500 transition-all"
                        style={{ width: `${p.readinessScore}%` }}
                      />
                    </div>

                    {p.blockedCount > 0 && (
                      <span className="mt-3 inline-flex items-center gap-1.5 rounded-full border border-rose-200 bg-rose-50 px-2.5 py-1 text-[11px] font-semibold text-rose-700 dark:border-rose-400/40 dark:bg-rose-500/10 dark:text-rose-300">
                        <AlertTriangle className="h-3 w-3" />
                        {p.blockedCount} blocked {p.blockedCount === 1 ? "step" : "steps"}
                      </span>
                    )}
                  </div>

                  <Link
                    href={`/workspace/${p.id}${p.id.startsWith("demo-") ? "?demo=1" : ""}`}
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-sky-600 dark:bg-sky-500 dark:text-slate-950 dark:hover:bg-sky-400"
                  >
                    Continue Plan <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </SpotlightCard>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
