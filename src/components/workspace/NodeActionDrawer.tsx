"use client";

import { useState } from "react";
import {
  Check,
  CheckCircle2,
  Clock,
  Copy,
  FileText,
  HelpCircle,
  Lock,
  PlayCircle,
  X,
} from "lucide-react";
import type { GraphNode } from "@/types/graph";
import { STATUS_META } from "@/lib/constants";
import { cn } from "@/lib/utils";
import { DocumentAuditorPanel } from "@/components/audit/DocumentAuditorPanel";
import { AlternativeCard } from "@/components/workspace/AlternativeCard";
import { SpeakButton } from "@/components/voice/SpeakButton";

interface NodeActionDrawerProps {
  node: GraphNode | null;
  demoMode: boolean;
  onClose: () => void;
  onComplete: (nodeId: string) => void;
  onReportBlocker: (nodeId: string) => void;
  onTriggerBlockerFromAudit: (nodeId: string, reason: string) => void;
  onSpeakNode?: (nodeId: string) => void;
  speakingNodeId?: string | null;
}

export function NodeActionDrawer({
  node,
  demoMode,
  onClose,
  onComplete,
  onReportBlocker,
  onTriggerBlockerFromAudit,
  onSpeakNode,
  speakingNodeId,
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
      // Ignore clipboard errors
    }
  };

  return (
    <aside
      data-lenis-prevent
      className="fixed inset-y-0 right-0 z-40 flex w-full max-w-[460px] flex-col border-l border-slate-200 bg-white/98 shadow-2xl backdrop-blur-xl dark:border-slate-800 dark:bg-slate-900/98"
    >
      {/* Top Drawer Header */}
      <div className="flex items-start justify-between gap-3 border-b border-slate-200 px-5 py-4 dark:border-slate-800">
        <div className="min-w-0">
          <div className="mb-1.5 flex flex-wrap items-center gap-2">
            <span
              className={cn(
                "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold",
                meta.badgeClass
              )}
            >
              <span className={cn("h-1.5 w-1.5 rounded-full", meta.dotClass)} />
              {meta.label}
            </span>
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              {node.category}
            </span>
            <span className="inline-flex items-center gap-1 rounded bg-slate-100 px-2 py-0.5 text-[11px] text-slate-600 dark:bg-slate-800 dark:text-slate-300">
              <Clock className="h-3 w-3 text-slate-400" />~{node.estDays}{" "}
              {node.estDays === 1 ? "day" : "days"}
            </span>
          </div>
          <h2 className="text-base leading-snug font-bold text-slate-900 dark:text-slate-100">
            {node.label}
          </h2>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-100"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Scrollable Drawer Body */}
      <div className="flex-1 space-y-5 overflow-y-auto px-5 py-4">
        <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
          {node.description}
        </p>
        {onSpeakNode && (
          <SpeakButton speaking={speakingNodeId === node.id} onClick={() => onSpeakNode(node.id)} />
        )}

        {/* Quick Actions */}
        <div className="flex items-center gap-2.5">
          {node.status === "ready" && (
            <button
              type="button"
              onClick={() => onComplete(node.id)}
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-sky-600 px-3.5 py-2.5 text-xs font-semibold text-white transition hover:bg-sky-500 dark:bg-sky-500 dark:text-slate-950 dark:hover:bg-sky-400"
            >
              <PlayCircle className="h-4 w-4" />
              Mark Done &amp; Unlock Next
            </button>
          )}
          {node.status === "completed" && (
            <div className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-semibold text-emerald-700 dark:border-emerald-500/40 dark:bg-emerald-500/10 dark:text-emerald-300">
              <CheckCircle2 className="h-4 w-4" />
              Step Completed
            </div>
          )}
          {node.status === "locked" && (
            <div className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs font-semibold text-slate-500 dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-400">
              <Lock className="h-4 w-4" />
              Complete earlier steps first
            </div>
          )}
          {node.status !== "completed" && (
            <button
              type="button"
              onClick={() => onReportBlocker(node.id)}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-700 transition hover:bg-rose-100 dark:border-rose-500/45 dark:bg-rose-500/15 dark:text-rose-300 dark:hover:bg-rose-500/25"
            >
              <HelpCircle className="h-4 w-4" />
              Stuck?
            </button>
          )}
        </div>

        {/* Documents Checklist */}
        <section className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-950/60">
          <h3 className="mb-2.5 text-xs font-bold text-slate-700 dark:text-slate-300">
            Documents You&apos;ll Need ({node.requiredDocs.length})
          </h3>
          <ul className="space-y-2">
            {node.requiredDocs.map((doc) => {
              const key = `${node.id}:${doc}`;
              const isChecked = Boolean(checkedDocs[key]);
              return (
                <li key={doc}>
                  <label className="flex cursor-pointer items-start gap-2.5 rounded-lg p-1.5 transition hover:bg-white dark:hover:bg-slate-900">
                    <input
                      type="checkbox"
                      checked={isChecked}
                      onChange={() =>
                        setCheckedDocs((prev) => ({
                          ...prev,
                          [key]: !prev[key],
                        }))
                      }
                      className="mt-0.5 h-4 w-4 rounded border-slate-300 accent-sky-600 dark:border-slate-600 dark:bg-slate-900 dark:accent-sky-400"
                    />
                    <span
                      className={cn(
                        "text-xs leading-snug",
                        isChecked
                          ? "text-slate-400 line-through dark:text-slate-500"
                          : "text-slate-700 dark:text-slate-200"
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

        {node.alternative && <AlternativeCard alternative={node.alternative} />}

        {/* Ready-to-Use Application Letter */}
        <section className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-950/60">
          <div className="mb-2.5 flex items-center justify-between gap-2">
            <h3 className="flex items-center gap-1.5 text-xs font-bold text-slate-700 dark:text-slate-300">
              <FileText className="h-3.5 w-3.5 text-sky-600 dark:text-sky-400" />
              Ready-to-Use Letter
            </h3>
            <button
              type="button"
              onClick={handleCopyLetter}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 transition hover:border-sky-400 hover:text-sky-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:border-sky-400/60 dark:hover:text-sky-300"
            >
              {copied ? (
                <>
                  <Check className="h-3 w-3 text-emerald-500 dark:text-emerald-400" />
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
          <pre className="max-h-52 overflow-y-auto whitespace-pre-wrap rounded-xl border border-slate-200 bg-white p-3 font-mono text-[11px] leading-relaxed text-slate-700 dark:border-slate-800/90 dark:bg-slate-900/90 dark:text-slate-300">
            {node.draftedTemplate}
          </pre>
        </section>

        {/* Quick Document Check */}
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
