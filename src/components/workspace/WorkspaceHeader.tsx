"use client";

import Link from "next/link";
import {
  ArrowLeft,
  CalendarCheck,
  Compass,
  Gauge,
  ListChecks,
  Network,
  RotateCcw,
  Zap,
} from "lucide-react";
import { PROJECT_NAME } from "@/lib/constants";
import { ThemeAndAuthControls } from "@/components/layout/ThemeAndAuthControls";
import CountUp from "@/components/react-bits/CountUp";
import DecryptedText from "@/components/react-bits/DecryptedText";

export type WorkspaceViewMode = "steps" | "map";

interface WorkspaceHeaderProps {
  title: string;
  completedCount: number;
  totalCount: number;
  readinessScore: number;
  prevReadinessScore: number;
  estimatedDaysSaved: number;
  demoMode: boolean;
  viewMode: WorkspaceViewMode;
  statusBannerText: string;
  onChangeViewMode: (mode: WorkspaceViewMode) => void;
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
  viewMode,
  statusBannerText,
  onChangeViewMode,
  onToggleDemoMode,
  onResetWorkflow,
}: WorkspaceHeaderProps) {
  return (
    <header className="sticky top-0 z-30 flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-white/95 px-4 py-3 backdrop-blur-xl transition-colors duration-200 lg:px-6 dark:border-slate-800/90 dark:bg-slate-950/95">
      {/* Left: Back + Brand + Plan Title */}
      <div className="flex min-w-0 items-center gap-3">
        <Link
          href="/"
          className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-600 transition hover:border-sky-400 hover:text-sky-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:border-sky-400/60 dark:hover:text-sky-300"
          title="Back to Home"
        >
          <ArrowLeft className="h-4 w-4" />
        </Link>

        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1 rounded-md border border-sky-200 bg-sky-50 px-2 py-0.5 text-[11px] font-bold text-sky-700 dark:border-sky-500/35 dark:bg-sky-500/10 dark:text-sky-300">
              <Compass className="h-3 w-3" />
              {PROJECT_NAME}
            </span>
            <span className="hidden text-xs font-medium text-slate-500 sm:inline dark:text-slate-400">
              {completedCount} of {totalCount} steps done
            </span>
          </div>
          <h1 className="truncate text-sm font-bold text-slate-900 sm:text-base dark:text-slate-100">
            {title}
          </h1>
          <div className="mt-0.5 hidden items-center gap-1.5 text-[11px] font-medium text-sky-600 md:flex dark:text-sky-300/85">
            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-sky-500 dark:bg-sky-400" />
            <DecryptedText
              key={statusBannerText}
              text={statusBannerText}
              speed={26}
              sequential
              animateOn="view"
              className="text-sky-700 dark:text-sky-300/90"
              encryptedClassName="text-slate-400 dark:text-slate-500"
            />
          </div>
        </div>
      </div>

      {/* Right: View Switcher + Progress + Mode + Theme + Auth */}
      <div className="flex flex-wrap items-center gap-2">
        {/* Step Dropdowns vs Visual Map View Switcher */}
        <div className="inline-flex items-center rounded-xl border border-slate-200 bg-slate-100 p-0.5 dark:border-slate-800 dark:bg-slate-900">
          <button
            type="button"
            onClick={() => onChangeViewMode("steps")}
            className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition ${
              viewMode === "steps"
                ? "bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-white"
                : "text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200"
            }`}
          >
            <ListChecks className="h-3.5 w-3.5" />
            Steps
          </button>
          <button
            type="button"
            onClick={() => onChangeViewMode("map")}
            className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition ${
              viewMode === "map"
                ? "bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-white"
                : "text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200"
            }`}
          >
            <Network className="h-3.5 w-3.5" />
            Map
          </button>
        </div>

        {/* Progress % */}
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-1.5 dark:border-emerald-500/30 dark:bg-emerald-500/10">
          <Gauge className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
          <div>
            <p className="text-[10px] font-semibold text-emerald-700/80 dark:text-emerald-300/80">
              Progress
            </p>
            <div className="text-sm leading-tight font-extrabold text-emerald-700 dark:text-emerald-300">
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

        {/* Time Saved */}
        <div className="hidden items-center gap-2 rounded-xl border border-sky-200 bg-sky-50 px-3 py-1.5 xl:flex dark:border-sky-500/30 dark:bg-sky-500/10">
          <CalendarCheck className="h-4 w-4 text-sky-600 dark:text-sky-400" />
          <div>
            <p className="text-[10px] font-semibold text-sky-700/80 dark:text-sky-300/80">
              Time Saved
            </p>
            <div className="text-sm leading-tight font-extrabold text-sky-700 dark:text-sky-300">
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

        {/* Instant Sample / Live AI Switch */}
        <button
          type="button"
          onClick={onToggleDemoMode}
          className={`inline-flex h-9 items-center gap-1.5 rounded-xl border px-3 text-xs font-semibold transition ${
            demoMode
              ? "border-amber-300 bg-amber-50 text-amber-800 hover:bg-amber-100 dark:border-amber-400/60 dark:bg-amber-500/15 dark:text-amber-200"
              : "border-slate-200 bg-white text-slate-700 hover:border-sky-400 dark:border-sky-400/50 dark:bg-sky-500/15 dark:text-sky-200"
          }`}
          title="Switch between instant offline sample mode and Live AI"
        >
          <Zap
            className={`h-3.5 w-3.5 ${
              demoMode
                ? "text-amber-500 dark:text-amber-400"
                : "text-sky-500 dark:text-sky-400"
            }`}
          />
          <span className="hidden sm:inline">
            {demoMode ? "Sample Mode" : "Live AI"}
          </span>
        </button>

        {/* Reset Plan */}
        <button
          type="button"
          onClick={onResetWorkflow}
          title="Reset plan progress"
          className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-500 transition hover:border-slate-300 hover:text-slate-900 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400 dark:hover:border-slate-600 dark:hover:text-slate-100"
        >
          <RotateCcw className="h-4 w-4" />
        </button>

        <ThemeAndAuthControls />
      </div>
    </header>
  );
}
