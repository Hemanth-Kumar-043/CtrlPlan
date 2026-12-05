"use client";

import { useState } from "react";
import { Compass, HelpCircle, Loader2, X } from "lucide-react";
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
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm"
      onClick={() => !isSubmitting && onClose()}
    >
      <div
        className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-rose-500/35 dark:bg-slate-900"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-rose-200 bg-rose-50 text-rose-600 dark:border-rose-500/40 dark:bg-rose-500/15 dark:text-rose-400">
              <HelpCircle className="h-5 w-5" />
            </div>
            <div>
              <p className="text-xs font-semibold text-rose-600 dark:text-rose-400">
                Alternate Path Finder
              </p>
              <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                Stuck on this step?
              </h2>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                Step:{" "}
                <span className="font-semibold text-slate-800 dark:text-slate-200">
                  {node.label}
                </span>
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={isSubmitting}
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="mb-2 block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Common issues (tap to select)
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
                      ? "border-rose-400 bg-rose-50 text-rose-700 dark:bg-rose-500/20 dark:text-rose-200"
                      : "border-slate-200 bg-slate-50 text-slate-700 hover:border-slate-300 dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-300 dark:hover:border-slate-500"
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
              className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300"
            >
              Or tell us what&apos;s holding you up
            </label>
            <textarea
              id="blocker-reason-input"
              rows={3}
              required
              disabled={isSubmitting}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder='Example: "The hospital gave me an unstamped summary" or "I do not have local address proof yet"'
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 placeholder-slate-400 outline-none transition focus:border-rose-400 focus:bg-white dark:focus:bg-slate-900 dark:border-slate-700 dark:bg-slate-950/90 dark:text-slate-100 dark:placeholder-slate-500"
            />
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-1">
            <button
              type="button"
              disabled={isSubmitting}
              onClick={onClose}
              className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-600 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!reason.trim() || isSubmitting}
              className="inline-flex items-center gap-2 rounded-xl bg-rose-600 px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-rose-500 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Finding Alternate Steps...
                </>
              ) : (
                <>
                  <Compass className="h-4 w-4" />
                  Find Alternate Path
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
