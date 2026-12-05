"use client";

import Link from "next/link";
import {
  ArrowLeft,
  CalendarCheck,
  Cpu,
  DatabaseZap,
  Gauge,
  Network,
  RotateCcw,
} from "lucide-react";
import { PROJECT_NAME } from "@/lib/constants";
import CountUp from "@/components/react-bits/CountUp";
import DecryptedText from "@/components/react-bits/DecryptedText";

interface WorkspaceHeaderProps {
  title: string;
  completedCount: number;
  totalCount: number;
  readinessScore: number;
  prevReadinessScore: number;
  estimatedDaysSaved: number;
  demoMode: boolean;
  statusBannerText: string;
  onToggleDemoMode: () => void;
  onResetWorkflow: () => void;
}

export function WorkspaceHeader({
  title,
  completedCount,
  totalCount,
  readinessScore,
  prevReadinessScore,
  estimatedDaysSaved,
  demoMode,
  statusBannerText,
  onToggleDemoMode,
  onResetWorkflow,
}: WorkspaceHeaderProps) {
  return (
    <header className="z-30 flex flex-wrap items-center justify-between gap-3 border-b border-slate-800/90 bg-slate-950/95 px-4 py-3 backdrop-blur-xl lg:px-6">
      {/* Left: Brand + Back + Title */}
      <div className="flex min-w-0 items-center gap-3">
        <Link
          href="/"
          className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-slate-800 bg-slate-900 text-slate-300 transition hover:border-sky-400/60 hover:text-sky-300"
          title="Back to Scenario Intake"
        >
          <ArrowLeft className="h-4 w-4" />
        </Link>

        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1 rounded-md border border-sky-500/35 bg-sky-500/10 px-2 py-0.5 text-[10px] font-bold tracking-wider text-sky-300 uppercase">
              <Network className="h-3 w-3" />
              {PROJECT_NAME}
            </span>
            <span className="hidden text-[11px] text-slate-500 sm:inline">
              {completedCount}/{totalCount} steps verified
            </span>
          </div>
          <h1 className="truncate text-sm font-bold text-slate-100 sm:text-base">
            {title}
          </h1>
          <div className="mt-0.5 hidden items-center gap-1.5 text-[11px] font-mono text-sky-300/85 md:flex">
            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-sky-400" />
            <DecryptedText
              key={statusBannerText}
              text={statusBannerText}
              speed={28}
              sequential
              animateOn="view"
              className="text-sky-300/90"
              encryptedClassName="text-slate-500"
            />
          </div>
        </div>
      </div>

      {/* Right: Telemetry Metrics + Demo Toggle */}
      <div className="flex flex-wrap items-center gap-2.5">
        {/* Readiness Score % (CountUp) */}
        <div className="flex items-center gap-2.5 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-1.5">
          <Gauge className="h-4 w-4 text-emerald-400" />
          <div>
            <p className="text-[10px] font-semibold tracking-wider text-emerald-300/80 uppercase">
              Readiness Score
            </p>
            <div className="text-sm leading-tight font-extrabold text-emerald-300">
              <CountUp
                key={`readiness-${readinessScore}`}
                from={prevReadinessScore}
                to={readinessScore}
                duration={0.6}
                suffix="%"
                trigger="load"
              />
            </div>
          </div>
        </div>

        {/* Days Saved (CountUp) */}
        <div className="hidden items-center gap-2 rounded-xl border border-sky-500/30 bg-sky-500/10 px-3 py-1.5 sm:flex">
          <CalendarCheck className="h-4 w-4 text-sky-400" />
          <div>
            <p className="text-[10px] font-semibold tracking-wider text-sky-300/80 uppercase">
              Est. Days Saved
            </p>
            <div className="text-sm leading-tight font-extrabold text-sky-300">
              <CountUp
                key={`days-${estimatedDaysSaved}`}
                from={Math.max(0, estimatedDaysSaved - 3)}
                to={estimatedDaysSaved}
                duration={0.6}
                suffix=" days"
                trigger="load"
              />
            </div>
          </div>
        </div>

        {/* Offline / Cached Demo Mode Toggle */}
        <button
          type="button"
          onClick={onToggleDemoMode}
          className={`inline-flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-bold transition ${
            demoMode
              ? "border-amber-400/60 bg-amber-500/15 text-amber-200 hover:bg-amber-500/25"
              : "border-sky-400/50 bg-sky-500/15 text-sky-200 hover:bg-sky-500/25"
          }`}
          title="Toggle between zero-latency Cached Demo Mode and Live Gemini + Supabase execution"
        >
          {demoMode ? (
            <>
              <DatabaseZap className="h-3.5 w-3.5 text-amber-400" />
              <span>Cached Demo</span>
            </>
          ) : (
            <>
              <Cpu className="h-3.5 w-3.5 text-sky-400" />
              <span>Live AI</span>
            </>
          )}
          <span
            className={`h-2 w-2 rounded-full ${
              demoMode ? "bg-amber-400" : "bg-emerald-400 animate-pulse"
            }`}
          />
        </button>

        {/* Reset Demo Progress */}
        <button
          type="button"
          onClick={onResetWorkflow}
          title="Reset workflow graph state"
          className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-slate-800 bg-slate-900 text-slate-400 transition hover:border-slate-600 hover:text-slate-100"
        >
          <RotateCcw className="h-4 w-4" />
        </button>
      </div>
    </header>
  );
}
