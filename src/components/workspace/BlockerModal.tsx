"use client";

import { useState } from "react";
import { AlertTriangle, GitBranch, Loader2, X } from "lucide-react";
import type { GraphNode } from "@/types/graph";
import { QUICK_BLOCKER_CHIPS } from "@/lib/constants";

interface BlockerModalProps {
  node: GraphNode | null;
  isSubmitting: boolean;
  onClose: () => void;
  onSubmit: (nodeId: string, reason: string) => Promise<void>;
}

export function BlockerModal({
  node,
  isSubmitting,
  onClose,
  onSubmit,
}: BlockerModalProps) {
  const [reason, setReason] = useState("");

  if (!node) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = reason.trim();
    if (!trimmed || isSubmitting) return;
    await onSubmit(node.id, trimmed);
    setReason("");
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm"
      onClick={() => !isSubmitting && onClose()}
    >
      <div
        className="w-full max-w-lg rounded-2xl border border-rose-500/35 bg-slate-900 p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-rose-500/40 bg-rose-500/15 text-rose-400">
              <AlertTriangle className="h-5 w-5" />
            </div>
            <div>
              <p className="text-xs font-semibold tracking-wider text-rose-400 uppercase">
                Dynamic DAG Recovery
              </p>
              <h2 className="text-lg font-bold text-slate-100">
                Report Institutional Blocker
              </h2>
              <p className="mt-0.5 text-xs text-slate-400">
                Blocked step:{" "}
                <span className="font-semibold text-slate-200">{node.label}</span>
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={isSubmitting}
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-800 hover:text-slate-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="mb-2 block text-xs font-semibold text-slate-300">
              Quick Blocker Presets (1-Click)
            </label>
            <div className="flex flex-wrap gap-2">
              {QUICK_BLOCKER_CHIPS.map((chip) => (
                <button
                  key={chip}
                  type="button"
                  disabled={isSubmitting}
                  onClick={() => setReason(chip)}
                  className={`rounded-full border px-3 py-1 text-xs font-medium transition ${
                    reason === chip
                      ? "border-rose-400 bg-rose-500/20 text-rose-200"
                      : "border-slate-700 bg-slate-800/80 text-slate-300 hover:border-slate-500 hover:text-white"
                  }`}
                >
                  {chip}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label
              htmlFor="blocker-reason-input"
              className="mb-1.5 block text-xs font-semibold text-slate-300"
            >
              Describe the exact institutional obstacle
            </label>
            <textarea
              id="blocker-reason-input"
              rows={3}
              required
              disabled={isSubmitting}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder='e.g., "Hospital issued an unstamped discharge summary" or "Missing Bengaluru local address proof"'
              className="w-full rounded-xl border border-slate-700 bg-slate-950/90 px-3.5 py-2.5 text-sm text-slate-100 placeholder-slate-500 outline-none transition focus:border-rose-400"
            />
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-1">
            <button
              type="button"
              disabled={isSubmitting}
              onClick={onClose}
              className="rounded-xl border border-slate-700 bg-slate-800 px-4 py-2 text-xs font-semibold text-slate-300 transition hover:bg-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!reason.trim() || isSubmitting}
              className="inline-flex items-center gap-2 rounded-xl bg-rose-500 px-4 py-2 text-xs font-bold text-white shadow-lg shadow-rose-500/20 transition hover:bg-rose-400 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Synthesizing Recovery Nodes...
                </>
              ) : (
                <>
                  <GitBranch className="h-4 w-4" />
                  Re-Route Dependency Graph
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
