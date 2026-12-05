"use client";

import { useRef, useState } from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import {
  AlertOctagon,
  CheckCircle2,
  FileWarning,
  GitBranch,
  Loader2,
  ShieldCheck,
  Sparkles,
  Trash2,
  UploadCloud,
} from "lucide-react";
import type { AuditDocumentPayload, AuditResult, GraphNode } from "@/types/graph";
import { MAX_AUDIT_FILES, MAX_AUDIT_FILE_BYTES } from "@/lib/constants";
import { cn } from "@/lib/utils";

gsap.registerPlugin(useGSAP);

interface DocumentAuditorPanelProps {
  node: GraphNode;
  demoMode: boolean;
  onTriggerBlockerFromAudit: (nodeId: string, reason: string) => void;
}

interface UploadedPreview {
  fileName: string;
  mimeType: string;
  base64Data: string;
  sizeKb: number;
}

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error(`Failed to read ${file.name}`));
    reader.readAsDataURL(file);
  });
}

async function fetchPublicDocAsBase64(
  path: string,
  fileName: string
): Promise<UploadedPreview> {
  const res = await fetch(path);
  const blob = await res.blob();
  const base64Data = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("Failed to load sample ID"));
    reader.readAsDataURL(blob);
  });
  return {
    fileName,
    mimeType: blob.type || "image/png",
    base64Data,
    sizeKb: Math.max(1, Math.round(blob.size / 1024)),
  };
}

export function DocumentAuditorPanel({
  node,
  demoMode,
  onTriggerBlockerFromAudit,
}: DocumentAuditorPanelProps) {
  const [files, setFiles] = useState<UploadedPreview[]>([]);
  const [isAuditing, setIsAuditing] = useState(false);
  const [isLoadingSamples, setIsLoadingSamples] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<AuditResult | null>(null);
  const resultsRef = useRef<HTMLDivElement>(null);

  // GSAP Mismatch Alert Pulse whenever an audit returns MISMATCH findings
  useGSAP(
    () => {
      if (!result || !resultsRef.current) return;
      const mismatchCards = resultsRef.current.querySelectorAll(
        "[data-mismatch-alert='true']"
      );
      if (mismatchCards.length > 0) {
        gsap.fromTo(
          mismatchCards,
          { scale: 0.98, borderColor: "rgba(244,63,94,0.45)" },
          {
            scale: 1,
            borderColor: "rgba(251,113,133,0.95)",
            boxShadow: "0 0 22px rgba(244,63,94,0.28)",
            duration: 0.55,
            stagger: 0.12,
            repeat: 2,
            yoyo: true,
            ease: "power2.inOut",
          }
        );
      }
    },
    { dependencies: [result], scope: resultsRef }
  );

  const handleFileSelection = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    setError(null);
    setResult(null);

    const incoming = Array.from(fileList).slice(0, MAX_AUDIT_FILES - files.length);
    const nextUploads: UploadedPreview[] = [];

    for (const file of incoming) {
      if (file.size > MAX_AUDIT_FILE_BYTES) {
        setError(`${file.name} exceeds 4 MB in-memory limit.`);
        continue;
      }
      const base64Data = await fileToBase64(file);
      nextUploads.push({
        fileName: file.name,
        mimeType: file.type || "image/png",
        base64Data,
        sizeKb: Math.max(1, Math.round(file.size / 1024)),
      });
    }

    setFiles((prev) => [...prev, ...nextUploads].slice(0, MAX_AUDIT_FILES));
  };

  const handleLoadSampleDocs = async () => {
    setError(null);
    setResult(null);
    setIsLoadingSamples(true);
    try {
      const [doc1, doc2] = await Promise.all([
        fetchPublicDocAsBase64(
          "/demo-docs/sample-aadhaar-rohan-kumar.png",
          "Aadhaar_Rohan_Kumar.png"
        ),
        fetchPublicDocAsBase64(
          "/demo-docs/sample-discharge-rohan-k.png",
          "Hospital_Discharge_Rohan_K.png"
        ),
      ]);
      setFiles([doc1, doc2]);
    } catch {
      setError("Could not load bundled sample test IDs.");
    } finally {
      setIsLoadingSamples(false);
    }
  };

  const handleRunAudit = async () => {
    if (files.length === 0 || isAuditing) return;
    setError(null);
    setIsAuditing(true);
    try {
      const payloadDocs: AuditDocumentPayload[] = files.map((f) => ({
        fileName: f.fileName,
        mimeType: f.mimeType,
        base64Data: f.base64Data,
      }));

      const res = await fetch("/api/docs/audit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          nodeId: node.id,
          nodeLabel: node.label,
          requiredDocs: node.requiredDocs,
          documents: payloadDocs,
          demoMode,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Document pre-flight audit failed.");
      }

      setResult(data as AuditResult);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Audit failed.");
    } finally {
      setIsAuditing(false);
    }
  };

  const firstMismatch = result?.mismatches.find((m) => m.status === "MISMATCH");

  return (
    <div className="space-y-4 rounded-2xl border border-slate-800 bg-slate-950/70 p-4">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h4 className="flex items-center gap-1.5 text-sm font-bold text-slate-100">
            <Sparkles className="h-4 w-4 text-sky-400" />
            Document Pre-Flight Vision Auditor
          </h4>
          <p className="mt-0.5 text-xs text-slate-400">
            Upload up to 2 IDs/certificates to catch Name, DOB, Address, or Expiry mismatches before portal rejection.
          </p>
        </div>
      </div>

      {/* Zero-Storage PII Shield */}
      <div className="flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-[11px] text-emerald-200">
        <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-400" />
        <span>
          <strong>Zero-Storage PII Privacy:</strong> Images are audited strictly in memory as base64 and discarded immediately.
        </span>
      </div>

      {/* Upload Dropzone + 1-Click Sample Loader */}
      <div className="space-y-2.5">
        <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-slate-700 bg-slate-900/60 px-4 py-5 text-center transition hover:border-sky-400/70 hover:bg-slate-900">
          <UploadCloud className="mb-1.5 h-6 w-6 text-sky-400" />
          <span className="text-xs font-semibold text-slate-200">
            Drop or click to attach up to 2 documents (PNG, JPG, PDF)
          </span>
          <span className="mt-0.5 text-[11px] text-slate-500">
            {files.length}/{MAX_AUDIT_FILES} attached · Max 4 MB each
          </span>
          <input
            type="file"
            accept="image/png,image/jpeg,image/webp,application/pdf"
            multiple
            disabled={files.length >= MAX_AUDIT_FILES || isAuditing}
            onChange={(e) => handleFileSelection(e.target.files)}
            className="hidden"
          />
        </label>

        <button
          type="button"
          disabled={isLoadingSamples || isAuditing}
          onClick={handleLoadSampleDocs}
          className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-sky-500/35 bg-sky-500/10 px-3 py-2 text-xs font-semibold text-sky-300 transition hover:bg-sky-500/20 disabled:opacity-50"
        >
          {isLoadingSamples ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <FileWarning className="h-3.5 w-3.5" />
          )}
          Load Sample Test IDs (Aadhaar &ldquo;Rohan Kumar&rdquo; vs Certificate &ldquo;Rohan K.&rdquo;)
        </button>
      </div>

      {/* Attached File Previews */}
      {files.length > 0 && (
        <div className="space-y-2">
          {files.map((file, idx) => (
            <div
              key={`${file.fileName}-${idx}`}
              className="flex items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-900/90 px-3 py-2"
            >
              <div className="flex min-w-0 items-center gap-2.5">
                {file.mimeType.startsWith("image/") ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={file.base64Data}
                    alt={file.fileName}
                    className="h-9 w-12 rounded border border-slate-700 object-cover"
                  />
                ) : (
                  <div className="flex h-9 w-12 items-center justify-center rounded border border-slate-700 bg-slate-800 text-[10px] font-bold text-slate-300">
                    PDF
                  </div>
                )}
                <div className="min-w-0">
                  <p className="truncate text-xs font-semibold text-slate-200">
                    Doc {idx + 1}: {file.fileName}
                  </p>
                  <p className="text-[11px] text-slate-500">
                    {file.sizeKb} KB · In-memory base64
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  setFiles((prev) => prev.filter((_, i) => i !== idx));
                  setResult(null);
                }}
                className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-800 hover:text-rose-400"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}

          <button
            type="button"
            disabled={isAuditing}
            onClick={handleRunAudit}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-sky-500 px-4 py-2.5 text-xs font-bold text-slate-950 shadow-lg shadow-sky-500/20 transition hover:bg-sky-400 disabled:opacity-50"
          >
            {isAuditing ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Auditing Cross-Document Fields...
              </>
            ) : (
              <>
                <Sparkles className="h-4 w-4" />
                Run Gemini Vision Pre-Flight Audit
              </>
            )}
          </button>
        </div>
      )}

      {error && (
        <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-200">
          {error}
        </div>
      )}

      {/* Structured Audit Results */}
      {result && (
        <div ref={resultsRef} className="space-y-3 pt-1">
          <div
            data-mismatch-alert={result.riskScore >= 50 ? "true" : "false"}
            className={cn(
              "rounded-xl border p-3.5",
              result.riskLevel === "CRITICAL" || result.riskLevel === "HIGH"
                ? "border-rose-500/60 bg-rose-950/35"
                : result.riskLevel === "MEDIUM"
                  ? "border-amber-400/50 bg-amber-950/30"
                  : "border-emerald-500/50 bg-emerald-950/30"
            )}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                {result.riskLevel === "LOW" ? (
                  <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                ) : (
                  <AlertOctagon className="h-4 w-4 text-rose-400" />
                )}
                <span className="text-xs font-bold tracking-wider uppercase text-slate-100">
                  Rejection Risk: {result.riskLevel}
                </span>
              </div>
              <span
                className={cn(
                  "rounded-full px-2.5 py-0.5 text-xs font-extrabold",
                  result.riskScore >= 60
                    ? "bg-rose-500/25 text-rose-300"
                    : result.riskScore >= 30
                      ? "bg-amber-500/25 text-amber-300"
                      : "bg-emerald-500/25 text-emerald-300"
                )}
              >
                {result.riskScore}% Risk
              </span>
            </div>
            <p className="mt-2 text-xs leading-relaxed text-slate-300">
              {result.summary}
            </p>
          </div>

          {/* Field-by-Field Comparisons */}
          <div className="space-y-2">
            {result.mismatches.map((item, idx) => {
              const isBad = item.status === "MISMATCH" || item.status === "MISSING";
              return (
                <div
                  key={`${item.field}-${idx}`}
                  data-mismatch-alert={isBad ? "true" : "false"}
                  className={cn(
                    "rounded-xl border p-3 text-xs",
                    isBad
                      ? "border-rose-500/50 bg-rose-950/25"
                      : "border-slate-800 bg-slate-900/80"
                  )}
                >
                  <div className="mb-1.5 flex items-center justify-between">
                    <span className="font-bold text-slate-100">{item.field}</span>
                    <span
                      className={cn(
                        "rounded-full px-2 py-0.5 text-[10px] font-bold uppercase",
                        item.status === "MATCH"
                          ? "bg-emerald-500/20 text-emerald-300"
                          : item.status === "MISMATCH"
                            ? "bg-rose-500/25 text-rose-300"
                            : "bg-amber-500/25 text-amber-300"
                      )}
                    >
                      {item.status}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-2 text-[11px]">
                    <div className="rounded-lg bg-slate-950/80 px-2 py-1.5">
                      <span className="block text-[10px] text-slate-500">Doc 1</span>
                      <span className="font-medium text-slate-200">{item.doc1Value}</span>
                    </div>
                    <div className="rounded-lg bg-slate-950/80 px-2 py-1.5">
                      <span className="block text-[10px] text-slate-500">Doc 2</span>
                      <span
                        className={cn(
                          "font-medium",
                          isBad ? "text-rose-300" : "text-slate-200"
                        )}
                      >
                        {item.doc2Value}
                      </span>
                    </div>
                  </div>
                  <p className="mt-1.5 text-[11px] leading-relaxed text-slate-400">
                    {item.note}
                  </p>
                </div>
              );
            })}
          </div>

          {/* Remediation & Instant Re-Route Bridge */}
          {result.recommendedActions.length > 0 && (
            <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-3">
              <p className="mb-1.5 text-[11px] font-bold tracking-wide text-slate-300 uppercase">
                Recommended Pre-Flight Actions
              </p>
              <ul className="list-disc space-y-1 pl-4 text-xs text-slate-300">
                {result.recommendedActions.map((act, i) => (
                  <li key={i}>{act}</li>
                ))}
              </ul>
            </div>
          )}

          {firstMismatch && (
            <button
              type="button"
              onClick={() =>
                onTriggerBlockerFromAudit(
                  node.id,
                  `${firstMismatch.field} mismatch detected (${firstMismatch.doc1Value} vs ${firstMismatch.doc2Value})`
                )
              }
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-rose-400/60 bg-rose-500/15 px-3 py-2.5 text-xs font-bold text-rose-200 transition hover:bg-rose-500/25"
            >
              <GitBranch className="h-4 w-4 text-rose-400" />
              Auto-Re-Route Graph to Fix {firstMismatch.field} Mismatch
            </button>
          )}
        </div>
      )}
    </div>
  );
}
