"use client";

import { useState } from "react";
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  FileText,
  Lock,
  PlayCircle,
  X,
} from "lucide-react";
import type { GraphNode } from "@/types/graph";
import { STATUS_META } from "@/lib/constants";
import { cn } from "@/lib/utils";
import { DocumentAuditorPanel } from "@/components/audit/DocumentAuditorPanel";

interface NodeActionDrawerProps {
  node: GraphNode | null;
  demoMode: boolean;
  onClose: () => void;
  onComplete: (nodeId: string) => void;
  onReportBlocker: (nodeId: string) => void;
  onTriggerBlockerFromAudit: (nodeId: string, reason: string) => void;
}

export function NodeActionDrawer({
  node,
  demoMode,
  onClose,
  onComplete,
  onReportBlocker,
  onTriggerBlockerFromAudit,
}: NodeActionDrawerProps) {
  const [copied, setCopied] = useState(false);
  const [checkedDocs, setCheckedDocs] = useState<Record<string, boolean>>({});

  if (!node) return null;

  const meta = STATUS_META[node.status];

  const handleCopyLetter = async () => {
    try {
      await navigator.clipboard.writeText(node.draftedTemplate);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard fallback ignored gracefully
    }
  };

  return (
    <aside
      data-lenis-prevent
      className="fixed inset-y-0 right-0 z-40 flex w-full max-w-[460px] flex-col border-l border-slate-800 bg-slate-900/98 shadow-2xl backdrop-blur-xl"
    >
      {/* Top Drawer Header */}
      <div className="flex items-start justify-between gap-3 border-b border-slate-800 px-5 py-4">
        <div className="min-w-0">
          <div className="mb-1.5 flex flex-wrap items-center gap-2">
            <span
              className={cn(
                "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold uppercase",
                meta.badgeClass
              )}
            >
              <span className={cn("h-1.5 w-1.5 rounded-full", meta.dotClass)} />
              {meta.label}
            </span>
            <span className="text-xs font-medium text-slate-400">
              {node.category}
            </span>
            <span className="inline-flex items-center gap-1 rounded bg-slate-800 px-2 py-0.5 text-[11px] text-slate-300">
              <Clock className="h-3 w-3 text-slate-400" />~{node.estDays}d
            </span>
          </div>
          <h2 className="text-base leading-snug font-bold text-slate-100">
            {node.label}
          </h2>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-800 hover:text-slate-100"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Scrollable Drawer Content */}
      <div className="flex-1 space-y-5 overflow-y-auto px-5 py-4">
        <p className="text-xs leading-relaxed text-slate-300">
          {node.description}
        </p>

        {/* Quick State Actions */}
        <div className="flex items-center gap-2.5">
          {node.status === "ready" && (
            <button
              type="button"
              onClick={() => onComplete(node.id)}
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-sky-500 px-3.5 py-2.5 text-xs font-bold text-slate-950 transition hover:bg-sky-400"
            >
              <PlayCircle className="h-4 w-4" />
              Mark Step Complete & Unlock Next
            </button>
          )}
          {node.status === "completed" && (
            <div className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-3.5 py-2.5 text-xs font-bold text-emerald-300">
              <CheckCircle2 className="h-4 w-4" />
              Step Verified & Completed
            </div>
          )}
          {node.status === "locked" && (
            <div className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800/80 px-3.5 py-2.5 text-xs font-semibold text-slate-400">
              <Lock className="h-4 w-4" />
              Complete Prerequisite Nodes First
            </div>
          )}
          {node.status !== "completed" && (
            <button
              type="button"
              onClick={() => onReportBlocker(node.id)}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-rose-500/45 bg-rose-500/15 px-3.5 py-2.5 text-xs font-bold text-rose-300 transition hover:bg-rose-500/25"
            >
              <AlertTriangle className="h-4 w-4" />
              Report Blocker
            </button>
          )}
        </div>

        {/* Required Documents Checklist */}
        <section className="rounded-2xl border border-slate-800 bg-slate-950/60 p-4">
          <h3 className="mb-2.5 text-xs font-bold tracking-wider text-slate-300 uppercase">
            Required Institutional Documents ({node.requiredDocs.length})
          </h3>
          <ul className="space-y-2">
            {node.requiredDocs.map((doc) => {
              const key = `${node.id}:${doc}`;
              const isChecked = Boolean(checkedDocs[key]);
              return (
                <li key={doc}>
                  <label className="flex cursor-pointer items-start gap-2.5 rounded-lg p-1.5 transition hover:bg-slate-900">
                    <input
                      type="checkbox"
                      checked={isChecked}
                      onChange={() =>
                        setCheckedDocs((prev) => ({
                          ...prev,
                          [key]: !prev[key],
                        }))
                      }
                      className="mt-0.5 h-4 w-4 rounded border-slate-600 bg-slate-900 accent-sky-400"
                    />
                    <span
                      className={cn(
                        "text-xs leading-snug",
                        isChecked
                          ? "text-slate-500 line-through"
                          : "text-slate-200"
                      )}
                    >
                      {doc}
                    </span>
                  </label>
                </li>
              );
            })}
          </ul>
        </section>

        {/* Pre-Drafted Copyable Application Letter */}
        <section className="rounded-2xl border border-slate-800 bg-slate-950/60 p-4">
          <div className="mb-2.5 flex items-center justify-between gap-2">
            <h3 className="flex items-center gap-1.5 text-xs font-bold tracking-wider text-slate-300 uppercase">
              <FileText className="h-3.5 w-3.5 text-sky-400" />
              Pre-Drafted Institutional Letter
            </h3>
            <button
              type="button"
              onClick={handleCopyLetter}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1 text-[11px] font-semibold text-slate-200 transition hover:border-sky-400/60 hover:text-sky-300"
            >
              {copied ? (
                <>
                  <Check className="h-3 w-3 text-emerald-400" />
                  Copied!
                </>
              ) : (
                <>
                  <Copy className="h-3 w-3" />
                  Copy Letter
                </>
              )}
            </button>
          </div>
          <pre className="max-h-52 overflow-y-auto whitespace-pre-wrap rounded-xl border border-slate-800/90 bg-slate-900/90 p-3 font-mono text-[11px] leading-relaxed text-slate-300">
            {node.draftedTemplate}
          </pre>
        </section>

        {/* In-Memory Vision Document Pre-Flight Auditor */}
        <DocumentAuditorPanel
          key={node.id}
          node={node}
          demoMode={demoMode}
          onTriggerBlockerFromAudit={onTriggerBlockerFromAudit}
        />
      </div>
    </aside>
  );
}
