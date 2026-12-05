"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Cpu,
  DatabaseZap,
  GitBranch,
  Loader2,
  Lock,
  Network,
  ScanEye,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import type { GenerateGraphResponse } from "@/types/graph";
import { PROJECT_NAME, PROJECT_TAGLINE } from "@/lib/constants";
import { DEMO_PRESET_CARDS } from "@/lib/demo/presets";
import { cacheWorkflowLocally } from "@/lib/storage/sessionWorkflow";
import DotGrid from "@/components/react-bits/DotGrid";
import SpotlightCard from "@/components/react-bits/SpotlightCard";
import DecryptedText from "@/components/react-bits/DecryptedText";
import CountUp from "@/components/react-bits/CountUp";

export function LandingClient() {
  const router = useRouter();
  const [prompt, setPrompt] = useState("");
  const [demoMode, setDemoMode] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [synthesisLabel, setSynthesisLabel] = useState(
    "AWAITING CITIZEN LIFE-TRANSITION INPUT"
  );
  const [error, setError] = useState<string | null>(null);

  const launchWorkflow = async (params: {
    promptText: string;
    presetKey?: string;
    forceDemo?: boolean;
  }) => {
    setError(null);
    setIsGenerating(true);
    setSynthesisLabel(
      params.forceDemo || demoMode
        ? "LOADING VERIFIED CACHED CIVIC DEPENDENCY GRAPH..."
        : "SYNTHESIZING STATE-LOCKED INSTITUTIONAL DAG VIA GEMINI..."
    );

    try {
      const res = await fetch("/api/graph/generate", {
        method: "POST",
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

      if (!res.ok || !data.workflow) {
        throw new Error(data.error || "Could not synthesize dependency graph.");
      }

      cacheWorkflowLocally(data.workflow);
      const query =
        params.forceDemo || demoMode || data.source === "cached-demo"
          ? "?demo=1"
          : "";
      router.push(`/workspace/${data.workflow.id}${query}`);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to generate workflow."
      );
      setIsGenerating(false);
      setSynthesisLabel("SYNTHESIS INTERRUPTED — TRY CACHED DEMO MODE");
    }
  };

  const handleCustomSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!prompt.trim() || isGenerating) return;
    void launchWorkflow({ promptText: prompt.trim() });
  };

  return (
    <div className="relative min-h-screen overflow-x-clip bg-[#050814] text-slate-100">
      {/* Top Navbar */}
      <header className="sticky top-0 z-30 border-b border-slate-800/70 bg-[#050814]/85 backdrop-blur-xl">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-sky-400/40 bg-sky-500/15 text-sky-300 shadow-[0_0_20px_rgba(56,189,248,0.2)]">
              <Network className="h-5 w-5" />
            </div>
            <div>
              <span className="block text-sm font-extrabold tracking-tight text-white">
                {PROJECT_NAME}
              </span>
              <span className="block text-[10px] font-medium tracking-wider text-slate-400 uppercase">
                Team ZEROTH · HackBites 4.0
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <span className="hidden rounded-full border border-slate-800 bg-slate-900/90 px-3 py-1 text-[11px] font-medium text-slate-300 md:inline-flex">
              Connectivity · Citizen-to-Government Public Service Delivery
            </span>
            <button
              type="button"
              onClick={() => setDemoMode((prev) => !prev)}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold transition ${
                demoMode
                  ? "border-amber-400/60 bg-amber-500/15 text-amber-200"
                  : "border-slate-700 bg-slate-900 text-slate-300 hover:border-sky-400/50"
              }`}
            >
              {demoMode ? (
                <>
                  <DatabaseZap className="h-3.5 w-3.5 text-amber-400" />
                  Cached Demo
                </>
              ) : (
                <>
                  <Cpu className="h-3.5 w-3.5 text-sky-400" />
                  Live AI
                </>
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Hero Section with React Bits DotGrid Background */}
      <section className="relative overflow-hidden border-b border-slate-800/70">
        <div className="pointer-events-none absolute inset-0 z-0 opacity-75">
          <DotGrid
            dotSize={4}
            gap={24}
            baseColor="#1e293b"
            activeColor="#38bdf8"
            proximity={130}
            opacity={0.9}
            fade={0.75}
            className="h-full w-full"
          />
        </div>

        {/* Radial ambient vignette */}
        <div className="pointer-events-none absolute inset-0 z-[1] bg-[radial-gradient(ellipse_at_top,rgba(56,189,248,0.14),transparent_62%)]" />

        <div className="relative z-10 mx-auto max-w-5xl px-4 pt-16 pb-18 sm:px-6 lg:pt-22 lg:pb-24">
          {/* Status Pill with React Bits DecryptedText */}
          <div className="mb-6 flex justify-center">
            <div className="inline-flex items-center gap-2 rounded-full border border-sky-500/35 bg-slate-950/90 px-4 py-1.5 text-xs font-mono text-sky-300 shadow-lg backdrop-blur-md">
              <span className="h-2 w-2 animate-pulse rounded-full bg-sky-400" />
              <DecryptedText
                key={synthesisLabel}
                text={synthesisLabel}
                speed={32}
                sequential
                animateOn="view"
                className="text-sky-300"
                encryptedClassName="text-slate-500"
              />
            </div>
          </div>

          <div className="text-center">
            <h1 className="mx-auto max-w-4xl text-4xl leading-[1.08] font-extrabold tracking-tight text-white sm:text-5xl lg:text-6xl">
              Stop Navigating Public Bureaucracy as a{" "}
              <span className="bg-gradient-to-r from-sky-400 via-cyan-300 to-emerald-400 bg-clip-text text-transparent">
                Broken Checklist.
              </span>
            </h1>
            <p className="mx-auto mt-5 max-w-2xl text-base leading-relaxed text-slate-300 sm:text-lg">
              {PROJECT_TAGLINE}
            </p>
          </div>

          {/* Plain-Language Life-Event Intake Form */}
          <form
            onSubmit={handleCustomSubmit}
            className="mx-auto mt-9 max-w-3xl rounded-2xl border border-slate-700/80 bg-slate-950/90 p-2.5 shadow-[0_20px_70px_rgba(0,0,0,0.6)] backdrop-blur-xl"
          >
            <div className="flex flex-col gap-2.5 sm:flex-row sm:items-end">
              <div className="flex-1">
                <label
                  htmlFor="life-event-input"
                  className="mb-1.5 block px-2 pt-1 text-[11px] font-semibold tracking-wider text-slate-400 uppercase"
                >
                  Describe your life transition or public service bottleneck
                </label>
                <textarea
                  id="life-event-input"
                  rows={2}
                  disabled={isGenerating}
                  value={prompt}
                  onChange={(e) => setPrompt(e.target.value)}
                  placeholder='e.g., "Discharged from hospital in Bengaluru — need TPA reimbursement + Karnataka AB-ArK health benefit and employer claim..."'
                  className="w-full resize-none rounded-xl bg-slate-900/90 px-3.5 py-2.5 text-sm text-slate-100 placeholder-slate-500 outline-none ring-1 ring-slate-800 transition focus:ring-sky-400/70"
                />
              </div>

              <button
                type="submit"
                disabled={!prompt.trim() || isGenerating}
                className="inline-flex h-12 shrink-0 items-center justify-center gap-2 rounded-xl bg-sky-500 px-5 text-sm font-bold text-slate-950 shadow-lg shadow-sky-500/25 transition hover:bg-sky-400 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {isGenerating ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Synthesizing...
                  </>
                ) : (
                  <>
                    <Sparkles className="h-4 w-4" />
                    Generate DAG
                  </>
                )}
              </button>
            </div>

            {error && (
              <p className="mt-2 px-2 text-xs font-medium text-rose-400">
                {error}
              </p>
            )}
          </form>

          {/* Telemetry Strip with CountUp */}
          <div className="mx-auto mt-8 grid max-w-2xl grid-cols-3 gap-3 text-center">
            <div className="rounded-xl border border-slate-800/80 bg-slate-950/75 px-3 py-2.5 backdrop-blur-md">
              <div className="text-xl font-extrabold text-sky-300">
                <CountUp to={19} suffix="d" duration={1.1} trigger="load" />
              </div>
              <p className="text-[11px] text-slate-400">Avg. Cycle Time Saved</p>
            </div>
            <div className="rounded-xl border border-slate-800/80 bg-slate-950/75 px-3 py-2.5 backdrop-blur-md">
              <div className="text-xl font-extrabold text-emerald-300">
                <CountUp to={100} suffix="%" duration={1.1} trigger="load" />
              </div>
              <p className="text-[11px] text-slate-400">In-Memory PII Safety</p>
            </div>
            <div className="rounded-xl border border-slate-800/80 bg-slate-950/75 px-3 py-2.5 backdrop-blur-md">
              <div className="text-xl font-extrabold text-amber-300">
                <CountUp to={0} suffix="ms" duration={0.8} trigger="load" />
              </div>
              <p className="text-[11px] text-slate-400">Cached Stage Fallback</p>
            </div>
          </div>
        </div>
      </section>

      {/* Interactive Scenario Presets using React Bits SpotlightCard */}
      <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
        <div className="mb-8 flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
          <div>
            <p className="text-xs font-bold tracking-widest text-sky-400 uppercase">
              Instant Live Demo Scenarios
            </p>
            <h2 className="mt-1 text-2xl font-bold text-white sm:text-3xl">
              Launch a State-Locked Civic Dependency Graph
            </h2>
          </div>
          <p className="text-xs text-slate-400">
            Click either scenario card to enter the interactive React Flow workspace.
          </p>
        </div>

        <div className="grid gap-6 md:grid-cols-2">
          {DEMO_PRESET_CARDS.map((preset, index) => (
            <SpotlightCard
              key={preset.presetKey}
              theme="dark"
              spotlightColor={index === 0 ? "#38bdf8" : "#34d399"}
              intensity={0.22}
              borderGlow={0.85}
              onClick={() =>
                !isGenerating &&
                launchWorkflow({
                  promptText: preset.prompt,
                  presetKey: preset.presetKey,
                })
              }
              className="group cursor-pointer rounded-3xl border border-slate-800/90 !bg-slate-900/90 !p-7 transition-transform duration-200 hover:-translate-y-1"
            >
              <div className="flex h-full flex-col justify-between gap-5">
                <div>
                  <div className="mb-4 flex items-center justify-between gap-2">
                    <span className="rounded-full border border-sky-400/35 bg-sky-500/10 px-3 py-1 text-[11px] font-bold tracking-wide text-sky-300 uppercase">
                      Preset {index + 1} · {preset.badge}
                    </span>
                    <span className="text-xs font-semibold text-emerald-300">
                      ~{preset.estDaysSaved} days saved
                    </span>
                  </div>

                  <h3 className="text-xl leading-snug font-bold text-white group-hover:text-sky-200">
                    {preset.title}
                  </h3>
                  <p className="mt-2.5 text-sm leading-relaxed text-slate-400">
                    {preset.subtitle}
                  </p>

                  <div className="mt-4 flex flex-wrap gap-2">
                    {preset.highlightTags.map((tag) => (
                      <span
                        key={tag}
                        className="rounded-lg border border-slate-700/80 bg-slate-950/75 px-2.5 py-1 text-[11px] font-medium text-slate-300"
                      >
                        {tag}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="flex items-center justify-between border-t border-slate-800 pt-4 text-xs font-bold text-sky-300">
                  <span>{preset.nodeCount} state-locked institutional nodes</span>
                  <span className="inline-flex items-center gap-1 transition-transform group-hover:translate-x-1">
                    Open Workspace
                    <ArrowRight className="h-4 w-4" />
                  </span>
                </div>
              </div>
            </SpotlightCard>
          ))}
        </div>
      </section>

      {/* 3 Core Architectural Pillars */}
      <section className="border-t border-slate-800/70 bg-slate-950/60">
        <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
          <div className="grid gap-6 md:grid-cols-3">
            <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-6">
              <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl border border-sky-500/30 bg-sky-500/10 text-sky-400">
                <Lock className="h-5 w-5" />
              </div>
              <h3 className="text-base font-bold text-white">
                State-Locked DAG Prerequisites
              </h3>
              <p className="mt-2 text-xs leading-relaxed text-slate-400">
                Downstream civic filings stay locked until every prerequisite seal, receipt, or approval is verified—preventing wasted counter visits and dead-end submissions.
              </p>
            </div>

            <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-6">
              <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl border border-rose-500/30 bg-rose-500/10 text-rose-400">
                <GitBranch className="h-5 w-5" />
              </div>
              <h3 className="text-base font-bold text-white">
                Live Blocker Re-Routing
              </h3>
              <p className="mt-2 text-xs leading-relaxed text-slate-400">
                Hit a real-world obstacle like an unstamped discharge summary or missing local proof? Report Blocker dynamically injects alternate legal recovery nodes and re-wires edges live.
              </p>
            </div>

            <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-6">
              <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl border border-emerald-500/30 bg-emerald-500/10 text-emerald-400">
                <ScanEye className="h-5 w-5" />
              </div>
              <h3 className="text-base font-bold text-white">
                Zero-Storage Vision Pre-Flight Audit
              </h3>
              <p className="mt-2 text-xs leading-relaxed text-slate-400">
                Cross-audit IDs and certificates strictly in memory as base64 with Gemini Vision to catch spelling (&ldquo;Rohan K.&rdquo; vs &ldquo;Rohan Kumar&rdquo;), DOB, and PIN mismatches before rejection.
              </p>
            </div>
          </div>

          <div className="mt-10 flex flex-wrap items-center justify-between gap-3 border-t border-slate-800/80 pt-6 text-xs text-slate-500">
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck className="h-4 w-4 text-emerald-400" />
              Built by Team ZEROTH for HackBites 4.0 · Powered by Next.js, React Flow, Gemini 2.5 Flash & Supabase
            </span>
            <span>Placeholder Title: {PROJECT_NAME}</span>
          </div>
        </div>
      </section>
    </div>
  );
}
