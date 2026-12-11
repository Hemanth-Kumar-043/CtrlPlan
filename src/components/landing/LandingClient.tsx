"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Compass,
  Loader2,
  ShieldCheck,
  Sparkles,
  Square,
  Zap,
} from "lucide-react";
import type { GenerateGraphResponse } from "@/types/graph";
import { PROJECT_NAME, PROJECT_TAGLINE } from "@/lib/constants";
import { DEMO_PRESET_CARDS } from "@/lib/demo/presets";
import { useAuth } from "@/components/providers/AuthProvider";
import { useVoiceLanguage } from "@/components/providers/VoiceProvider";
import { VoiceDictation } from "@/components/voice/VoiceDictation";
import { cacheWorkflowLocally } from "@/lib/storage/sessionWorkflow";
import { useTheme } from "@/components/providers/ThemeProvider";
import DotGrid from "@/components/react-bits/DotGrid";
import { SceneCard } from "@/components/landing/SceneCard";
import DecryptedText from "@/components/react-bits/DecryptedText";
import CountUp from "@/components/react-bits/CountUp";
import { IntroReveal } from "@/components/landing/IntroReveal";
import { ScrollStory } from "@/components/landing/ScrollStory";
import { IntroVideoHero } from "@/components/landing/IntroVideoHero";
import {
  CapabilitiesSection,
  ClosingCTA,
  PrivacySection,
} from "@/components/landing/LandingSections";

export function LandingClient() {
  const router = useRouter();
  const { theme } = useTheme();
  const { openAuthModal } = useAuth();
  const [prompt, setPrompt] = useState("");
  const [demoMode, setDemoMode] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [statusLine, setStatusLine] = useState(
    "PLAN YOUR NEXT BIG MOVE WITH CLARITY"
  );
  const [error, setError] = useState<string | null>(null);
  const [heard, setHeard] = useState<{ original: string; lang: string } | null>(null);
  const { language } = useVoiceLanguage();
  const abortRef = useRef<AbortController | null>(null);

  /** Stop right now: cancel the request (the server saves nothing) and go back to idle. */
  const stopGenerating = () => {
    abortRef.current?.abort();
    abortRef.current = null;
    setIsGenerating(false);
    setStatusLine("PLAN YOUR NEXT BIG MOVE WITH CLARITY");
  };

  const launchPlan = async (params: {
    promptText: string;
    presetKey?: string;
    forceDemo?: boolean;
  }) => {
    setError(null);
    setIsGenerating(true);
    setStatusLine("BUILDING YOUR PERSONALIZED STEP-BY-STEP PLAN...");
    const ctrl = new AbortController();
    abortRef.current = ctrl;

    try {
      const res = await fetch("/api/graph/generate", {
        method: "POST",
        signal: ctrl.signal,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          prompt: params.promptText,
          presetKey: params.presetKey,
          demoMode: params.forceDemo ?? demoMode,
        }),
      });

      const data = (await res.json()) as GenerateGraphResponse & {
        error?: string;
      };

      if (ctrl.signal.aborted) return;
      if (!res.ok || !data.workflow) {
        throw new Error(data.error || "Could not create your action plan.");
      }

      cacheWorkflowLocally(data.workflow);
      const query =
        params.forceDemo || demoMode || data.source === "cached-demo"
          ? "?demo=1"
          : "";
      router.push(`/workspace/${data.workflow.id}${query}`);
    } catch (err) {
      // Stopped by the user: the Stop handler already reset the UI. Show nothing.
      if (ctrl.signal.aborted || (err instanceof DOMException && err.name === "AbortError")) return;
      setError(
        err instanceof Error ? err.message : "Something went wrong. Please try again."
      );
      setIsGenerating(false);
      setStatusLine("PLAN YOUR NEXT BIG MOVE WITH CLARITY");
    }
  };

  const handleCustomSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!prompt.trim() || isGenerating) return;
    void launchPlan({ promptText: prompt.trim() });
  };

  return (
    <div className="relative min-h-screen text-slate-900 transition-colors duration-200 dark:text-slate-100">
      {/* Intro video: fullscreen first, then docks into #hero-video-slot */}
      <IntroVideoHero slotId="hero-video-slot" heroId="top-hero" />

      {/* Giant wordmark that zooms away to reveal the site */}
      <IntroReveal>
        <div className="mx-auto grid w-full max-w-6xl items-center gap-10 px-2 pt-16 text-left sm:px-6 lg:grid-cols-2 lg:gap-14">
          <div>
            <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-sky-200 bg-white/90 px-4 py-1.5 text-xs font-medium text-sky-700 shadow-xs backdrop-blur-md dark:border-sky-500/35 dark:bg-slate-950/90 dark:text-sky-300">
              <span className="h-2 w-2 animate-pulse rounded-full bg-sky-500 dark:bg-sky-400" />
              Smart Step-by-Step Planner for Anything
            </div>
            <h1 className="text-4xl leading-[1.08] font-extrabold tracking-tight text-slate-900 sm:text-5xl xl:text-6xl dark:text-white">
              Plan anything complex,{" "}
              <span className="bg-gradient-to-r from-sky-600 via-cyan-600 to-emerald-600 bg-clip-text text-transparent dark:from-sky-400 dark:via-cyan-300 dark:to-emerald-400">
                one clear step at a time.
              </span>
            </h1>
            <p className="mt-5 max-w-xl text-base leading-relaxed text-slate-600 sm:text-lg dark:text-slate-300">
              {PROJECT_TAGLINE}
            </p>
            <div className="mt-7 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => openAuthModal("signup")}
                className="inline-flex items-center gap-2 rounded-xl bg-sky-600 px-6 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-sky-500 dark:bg-sky-500 dark:text-slate-950 dark:hover:bg-sky-400"
              >
                Get started free <ArrowRight className="h-4 w-4" />
              </button>
              <a
                href="#story"
                className="inline-flex items-center rounded-xl border border-slate-300 bg-white/80 px-6 py-3 text-sm font-semibold text-slate-700 backdrop-blur transition hover:border-sky-400 dark:border-slate-700 dark:bg-slate-950/70 dark:text-slate-200"
              >
                See how it works
              </a>
            </div>
          </div>

          {/* Hero Showcase slot: the intro video docks in here */}
          <div className="relative mx-auto w-full max-w-xl lg:max-w-none">
            <div id="hero-video-slot" className="relative aspect-video w-full rounded-2xl bg-violet-200/50 dark:bg-slate-900/60" />
          </div>
        </div>
      </IntroReveal>

      <ScrollStory />
      <CapabilitiesSection />

      {/* Planner: the working tool (was the hero) */}
      <section id="planner" className="relative scroll-mt-16 overflow-hidden border-t border-b border-violet-200/70 bg-gradient-to-b from-fuchsia-100/50 via-sky-100/40 to-emerald-100/50 dark:border-slate-800/70 dark:from-fuchsia-500/5 dark:via-sky-500/5 dark:to-emerald-500/5">
        <div className="pointer-events-none absolute inset-0 z-0 opacity-65 dark:opacity-75">
          <DotGrid
            dotSize={4}
            gap={26}
            baseColor={theme === "dark" ? "#1e293b" : "#cbd5e1"}
            activeColor={theme === "dark" ? "#38bdf8" : "#0284c7"}
            proximity={130}
            opacity={theme === "dark" ? 0.9 : 0.75}
            fade={0.75}
            className="h-full w-full"
          />
        </div>

        <div className="pointer-events-none absolute inset-0 z-[1] bg-[radial-gradient(ellipse_at_top,rgba(14,165,233,0.10),transparent_60%)] dark:bg-[radial-gradient(ellipse_at_top,rgba(56,189,248,0.14),transparent_62%)]" />

        <div className="relative z-10 mx-auto max-w-5xl px-4 pt-20 pb-24 sm:px-6 lg:pt-28 lg:pb-28">
          <div className="mb-6 flex justify-center">
            <div className="inline-flex items-center gap-2 rounded-full border border-sky-200 bg-white/90 px-4 py-1.5 text-xs font-medium text-sky-700 shadow-xs backdrop-blur-md dark:border-sky-500/35 dark:bg-slate-950/90 dark:text-sky-300">
              <span className="h-2 w-2 animate-pulse rounded-full bg-sky-500 dark:bg-sky-400" />
              <DecryptedText
                key={statusLine}
                text={statusLine}
                speed={28}
                sequential
                animateOn="view"
                className="font-mono tracking-wide"
                encryptedClassName="text-slate-400 dark:text-slate-500"
              />
            </div>
          </div>

          <div className="text-center">
            <h2 className="mx-auto max-w-3xl text-3xl leading-[1.15] font-extrabold tracking-tight text-slate-900 sm:text-4xl dark:text-white">
              Try it now. Tell us what you need to get done.
            </h2>
          </div>

          {/* Plain-Language Life-Event Input */}
          <form
            onSubmit={handleCustomSubmit}
            className="mx-auto mt-10 max-w-3xl rounded-2xl border border-slate-200 bg-white/95 p-3 shadow-xl shadow-slate-900/5 backdrop-blur-xl dark:border-slate-700/80 dark:bg-slate-950/90 dark:shadow-[0_20px_70px_rgba(0,0,0,0.6)]"
          >
            <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
              <div className="flex-1">
                <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2 px-1">
                  <label
                    htmlFor="life-event-input"
                    className="text-xs font-semibold text-slate-600 dark:text-slate-400"
                  >
                    What do you need to get done?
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
                <textarea
                  id="life-event-input"
                  rows={2}
                  disabled={isGenerating}
                  value={prompt}
                  onChange={(e) => {
                    setPrompt(e.target.value);
                    setHeard(null);
                  }}
                  placeholder='Example: "Plan a 5-day Goa trip on a ₹20k budget", "Launch my SaaS side project in 30 days", "Prepare for placements", or "Claim hospital insurance..."'
                  className="w-full resize-none rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 placeholder-slate-400 outline-none transition focus:border-sky-500 focus:bg-white dark:focus:bg-slate-900 dark:border-slate-800 dark:bg-slate-900/90 dark:text-slate-100 dark:placeholder-slate-500 dark:focus:border-sky-400"
                />
                {heard && (
                  <p className="mt-1.5 px-1 text-[11px] text-slate-500 dark:text-slate-400">
                    You said ({heard.lang}): <span className="italic">{heard.original}</span>. Translated to English above; edit it if needed.
                  </p>
                )}
              </div>

              <button
                type="submit"
                disabled={!prompt.trim() || isGenerating}
                className="inline-flex h-12 shrink-0 items-center justify-center gap-2 rounded-xl bg-sky-600 px-6 text-sm font-semibold text-white shadow-sm transition hover:bg-sky-500 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-sky-500 dark:text-slate-950 dark:hover:bg-sky-400"
              >
                {isGenerating ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Building Plan...
                  </>
                ) : (
                  <>
                    <Sparkles className="h-4 w-4" />
                    Create My Plan
                  </>
                )}
              </button>
              {isGenerating && (
                <button
                  type="button"
                  onClick={stopGenerating}
                  className="inline-flex h-12 shrink-0 items-center justify-center gap-2 rounded-xl border border-rose-300 bg-rose-50 px-5 text-sm font-semibold text-rose-700 transition hover:bg-rose-100 dark:border-rose-400/50 dark:bg-rose-500/15 dark:text-rose-200 dark:hover:bg-rose-500/25"
                >
                  <Square className="h-3.5 w-3.5 fill-current" />
                  Stop
                </button>
              )}
            </div>

            <div className="mt-3 flex items-center justify-between gap-3 px-1">
              <button
                type="button"
                onClick={() => setDemoMode((prev) => !prev)}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition ${
                  demoMode
                    ? "border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-400/50 dark:bg-amber-500/15 dark:text-amber-200"
                    : "border-slate-200 bg-white/80 backdrop-blur-md text-slate-600 hover:border-sky-400 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300"
                }`}
                title="Switch between instant sample plans and live AI generation"
              >
                <Zap className="h-3 w-3 text-sky-500 dark:text-sky-400" />
                {demoMode ? "Instant Sample Mode" : "Live AI Mode"}
              </button>
              {error && (
                <p className="text-right text-xs font-medium text-rose-600 dark:text-rose-400">
                  {error}
                </p>
              )}
            </div>
          </form>

          {/* Clean Value Metrics */}
          <div className="mx-auto mt-10 grid max-w-2xl grid-cols-3 gap-4 text-center">
            <div className="rounded-2xl border border-slate-200/90 bg-white/85 px-4 py-3 shadow-xs backdrop-blur-md dark:border-slate-800/80 dark:bg-slate-950/75">
              <div className="text-2xl font-extrabold text-sky-600 dark:text-sky-300">
                <CountUp to={19} suffix=" days" duration={1.1} trigger="load" />
              </div>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                Average time saved
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200/90 bg-white/85 px-4 py-3 shadow-xs backdrop-blur-md dark:border-slate-800/80 dark:bg-slate-950/75">
              <div className="text-2xl font-extrabold text-emerald-600 dark:text-emerald-300">
                <CountUp to={100} suffix="%" duration={1.1} trigger="load" />
              </div>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                Private document check
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200/90 bg-white/85 px-4 py-3 shadow-xs backdrop-blur-md dark:border-slate-800/80 dark:bg-slate-950/75">
              <div className="text-2xl font-extrabold text-amber-600 dark:text-amber-300">
                <CountUp to={2} suffix=" min" duration={0.9} trigger="load" />
              </div>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                To build your roadmap
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Interactive Scenario Presets using SpotlightCard */}
      <section className="mx-auto max-w-6xl px-4 py-20 sm:px-6 lg:py-24">
        <div className="mb-10 flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
          <div>
            <p className="text-xs font-semibold tracking-wider text-sky-600 uppercase dark:text-sky-400">
              Popular Guided Plans
            </p>
            <h2 className="mt-1.5 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl dark:text-white">
              Start from a ready-made roadmap
            </h2>
          </div>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Choose a scenario below to explore an interactive step-by-step plan.
          </p>
        </div>

        <div className="grid gap-6 md:grid-cols-2">
          {DEMO_PRESET_CARDS.map((preset, index) => (
            <SceneCard
              key={preset.presetKey}
              image={index === 0 ? "/scenes/city.svg" : "/scenes/route.svg"}
              glow={index === 0 ? "rgba(251,113,133,0.55)" : "rgba(52,211,153,0.55)"}
              tilt={4}
              className="cursor-pointer"
              contentClassName="p-7"
              role="button"
              tabIndex={0}
              onClick={() =>
                !isGenerating &&
                launchPlan({
                  promptText: preset.prompt,
                  presetKey: preset.presetKey,
                })
              }
              onKeyDown={(e) => {
                if ((e.key === "Enter" || e.key === " ") && !isGenerating) {
                  e.preventDefault();
                  void launchPlan({ promptText: preset.prompt, presetKey: preset.presetKey });
                }
              }}
            >
              <div className="flex h-full flex-col justify-between gap-6">
                <div>
                  <div className="mb-4 flex items-center justify-between gap-2">
                    <span className="rounded-full border border-sky-200 bg-sky-50 px-3 py-1 text-[11px] font-semibold text-sky-700 dark:border-sky-400/35 dark:bg-sky-500/10 dark:text-sky-300">
                      {preset.badge}
                    </span>
                    <span className="text-xs font-semibold text-emerald-600 dark:text-emerald-300">
                      Saves ~{preset.estDaysSaved} days
                    </span>
                  </div>

                  <h3 className="text-xl leading-snug font-bold text-slate-900 group-hover:text-sky-700 dark:text-white dark:group-hover:text-sky-200">
                    {preset.title}
                  </h3>
                  <p className="mt-2.5 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                    {preset.subtitle}
                  </p>

                  <div className="mt-5 flex flex-wrap gap-2">
                    {preset.highlightTags.map((tag) => (
                      <span
                        key={tag}
                        className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-medium text-slate-600 dark:border-slate-700/80 dark:bg-slate-950/75 dark:text-slate-300"
                      >
                        {tag}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="flex items-center justify-between border-t border-slate-100 pt-4 text-xs font-semibold text-sky-600 dark:border-slate-800 dark:text-sky-300">
                  <span>{preset.nodeCount} guided steps included</span>
                  <span className="inline-flex items-center gap-1 transition-transform group-hover:translate-x-1">
                    Open Plan
                    <ArrowRight className="h-4 w-4" />
                  </span>
                </div>
              </div>
            </SceneCard>
          ))}
        </div>
      </section>

      <PrivacySection />
      <ClosingCTA />

      {/* Clean Minimal Professional Footer */}
      <footer className="border-t border-slate-200/80 bg-white/60 dark:border-slate-800/70 dark:bg-slate-950/50">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-3 px-4 py-8 text-xs text-slate-500 sm:flex-row sm:px-6 dark:text-slate-400">
          <div className="flex items-center gap-2">
            <Compass className="h-4 w-4 text-sky-600 dark:text-sky-400" />
            <span className="font-semibold text-slate-700 dark:text-slate-200">
              {PROJECT_NAME}
            </span>
            <span>·</span>
            <span>Clear guidance for everyday life transitions.</span>
          </div>
          <div className="flex items-center gap-1.5">
            <ShieldCheck className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
            <span>Your uploaded documents are checked privately and never stored.</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
