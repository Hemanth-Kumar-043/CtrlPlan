"use client";

import { useRef, useState } from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import {
  AlertOctagon,
  Camera,
  CheckCircle2,
  Compass,
  FileCheck2,
  Loader2,
  ShieldCheck,
  Sparkles,
  Trash2,
  UploadCloud,
} from "lucide-react";
import type { AuditDocumentPayload, AuditResult, GraphNode } from "@/types/graph";
import { MAX_AUDIT_FILES, MAX_AUDIT_FILE_BYTES } from "@/lib/constants";
import { cn } from "@/lib/utils";
import { CameraCapture } from "@/components/audit/CameraCapture";
import { incrementAuditCount } from "@/lib/dashboard/plans";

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
    reader.onerror = () => reject(new Error("Could not load sample file"));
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
  const [showCamera, setShowCamera] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<AuditResult | null>(null);
  const resultsRef = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      if (!result || !resultsRef.current) return;
      const mismatchCards = resultsRef.current.querySelectorAll(
        "[data-mismatch-alert='true']"
      );
      if (mismatchCards.length > 0) {
        gsap.fromTo(
          mismatchCards,
          { scale: 0.98 },
          {
            scale: 1,
            boxShadow: "0 0 20px rgba(244,63,94,0.22)",
            duration: 0.5,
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
        setError(`${file.name} is larger than 4 MB.`);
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

  const handleCameraCapture = (dataUrl: string) => {
    setShowCamera(false);
    setError(null);
    setResult(null);
    const approxBytes = Math.round((dataUrl.length - dataUrl.indexOf(",") - 1) * 0.75);
    if (approxBytes > MAX_AUDIT_FILE_BYTES) {
      setError("That photo is larger than 4 MB. Move a little further back and try again.");
      return;
    }
    setFiles((prev) =>
      [
        ...prev,
        {
          fileName: `Camera_capture_${prev.length + 1}.jpg`,
          mimeType: "image/jpeg",
          base64Data: dataUrl,
          sizeKb: Math.max(1, Math.round(approxBytes / 1024)),
        },
      ].slice(0, MAX_AUDIT_FILES)
    );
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
          "Hospital_Summary_Rohan_K.png"
        ),
      ]);
      setFiles([doc1, doc2]);
    } catch {
      setError("Could not load sample documents.");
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
        throw new Error(data.error || "Document check failed.");
      }

      setResult(data as AuditResult);
      incrementAuditCount();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Check failed.");
    } finally {
      setIsAuditing(false);
    }
  };

  const firstMismatch = result?.mismatches.find((m) => m.status === "MISMATCH");

  return (
    <div className="space-y-4 rounded-2xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-950/70">
      <div>
        <h4 className="flex items-center gap-1.5 text-sm font-bold text-slate-900 dark:text-slate-100">
          <Sparkles className="h-4 w-4 text-sky-600 dark:text-sky-400" />
          Quick Document Check
        </h4>
        <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
          Upload up to 2 IDs or certificates to spot spelling, date of birth, or address mismatches before you submit.
        </p>
      </div>

      {showCamera && (
        <CameraCapture onCapture={handleCameraCapture} onClose={() => setShowCamera(false)} />
      )}

      {/* Simple Privacy Reassurance */}
      <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-[11px] text-emerald-800 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-200">
        <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
        <span>
          <strong>Private &amp; temporary:</strong> Your files are checked immediately and never saved to disk or cloud storage.
        </span>
      </div>

      {/* Upload Dropzone + Sample Docs */}
      <div className="space-y-2.5">
        <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-white px-4 py-5 text-center transition hover:border-sky-400 dark:border-slate-700 dark:bg-slate-900/60 dark:hover:border-sky-400/70">
          <UploadCloud className="mb-1.5 h-6 w-6 text-sky-600 dark:text-sky-400" />
          <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
            Click or drop up to 2 files (PNG, JPG, or PDF)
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
          disabled={files.length >= MAX_AUDIT_FILES || isAuditing}
          onClick={() => setShowCamera(true)}
          className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition hover:border-sky-400 hover:text-sky-700 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:border-sky-400/70"
        >
          <Camera className="h-3.5 w-3.5" />
          Use Camera to Scan a Document
        </button>

        <button
          type="button"
          disabled={isLoadingSamples || isAuditing}
          onClick={handleLoadSampleDocs}
          className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-sky-200 bg-sky-50 px-3 py-2 text-xs font-semibold text-sky-700 transition hover:bg-sky-100 disabled:opacity-50 dark:border-sky-500/35 dark:bg-sky-500/10 dark:text-sky-300 dark:hover:bg-sky-500/20"
        >
          {isLoadingSamples ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <FileCheck2 className="h-3.5 w-3.5" />
          )}
          Try with Sample Documents (Name &amp; Address Mismatch)
        </button>
      </div>

      {/* File List */}
      {files.length > 0 && (
        <div className="space-y-2">
          {files.map((file, idx) => (
            <div
              key={`${file.fileName}-${idx}`}
              className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 dark:border-slate-800 dark:bg-slate-900/90"
            >
              <div className="flex min-w-0 items-center gap-2.5">
                {file.mimeType.startsWith("image/") ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={file.base64Data}
                    alt={file.fileName}
                    className="h-9 w-12 rounded border border-slate-200 object-cover dark:border-slate-700"
                  />
                ) : (
                  <div className="flex h-9 w-12 items-center justify-center rounded border border-slate-200 bg-slate-100 text-[10px] font-bold text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
                    PDF
                  </div>
                )}
                <div className="min-w-0">
                  <p className="truncate text-xs font-semibold text-slate-800 dark:text-slate-200">
                    File {idx + 1}: {file.fileName}
                  </p>
                  <p className="text-[11px] text-slate-500">
                    {file.sizeKb} KB · Ready to check
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  setFiles((prev) => prev.filter((_, i) => i !== idx));
                  setResult(null);
                }}
                className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-rose-600 dark:hover:bg-slate-800 dark:hover:text-rose-400"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}

          <button
            type="button"
            disabled={isAuditing}
            onClick={handleRunAudit}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-sky-600 px-4 py-2.5 text-xs font-semibold text-white shadow-sm transition hover:bg-sky-500 disabled:opacity-50 dark:bg-sky-500 dark:text-slate-950 dark:hover:bg-sky-400"
          >
            {isAuditing ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Checking Your Documents...
              </>
            ) : (
              <>
                <Sparkles className="h-4 w-4" />
                Check for Mismatches
              </>
            )}
          </button>
        </div>
      )}

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700 dark:border-rose-500/40 dark:bg-rose-500/10 dark:text-rose-200">
          {error}
        </div>
      )}

      {/* Results */}
      {result && (
        <div ref={resultsRef} className="space-y-3 pt-1">
          <div
            data-mismatch-alert={result.riskScore >= 50 ? "true" : "false"}
            className={cn(
              "rounded-xl border p-3.5",
              result.riskLevel === "CRITICAL" || result.riskLevel === "HIGH"
                ? "border-rose-300 bg-rose-50 dark:border-rose-500/60 dark:bg-rose-950/35"
                : result.riskLevel === "MEDIUM"
                  ? "border-amber-300 bg-amber-50 dark:border-amber-400/50 dark:bg-amber-950/30"
                  : "border-emerald-300 bg-emerald-50 dark:border-emerald-500/50 dark:bg-emerald-950/30"
            )}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                {result.riskLevel === "LOW" ? (
                  <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                ) : (
                  <AlertOctagon className="h-4 w-4 text-rose-600 dark:text-rose-400" />
                )}
                <span className="text-xs font-bold text-slate-900 dark:text-slate-100">
                  Rejection Risk: {result.riskLevel}
                </span>
              </div>
              <span
                className={cn(
                  "rounded-full px-2.5 py-0.5 text-xs font-bold",
                  result.riskScore >= 60
                    ? "bg-rose-200/80 text-rose-800 dark:bg-rose-500/25 dark:text-rose-300"
                    : result.riskScore >= 30
                      ? "bg-amber-200/80 text-amber-800 dark:bg-amber-500/25 dark:text-amber-300"
                      : "bg-emerald-200/80 text-emerald-800 dark:bg-emerald-500/25 dark:text-emerald-300"
                )}
              >
                {result.riskScore}% Risk
              </span>
            </div>
            <p className="mt-2 text-xs leading-relaxed text-slate-700 dark:text-slate-300">
              {result.summary}
            </p>
          </div>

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
                      ? "border-rose-300 bg-rose-50/70 dark:border-rose-500/50 dark:bg-rose-950/25"
                      : "border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900/80"
                  )}
                >
                  <div className="mb-1.5 flex items-center justify-between">
                    <span className="font-bold text-slate-900 dark:text-slate-100">
                      {item.field}
                    </span>
                    <span
                      className={cn(
                        "rounded-full px-2 py-0.5 text-[10px] font-bold uppercase",
                        item.status === "MATCH"
                          ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300"
                          : item.status === "MISMATCH"
                            ? "bg-rose-100 text-rose-700 dark:bg-rose-500/25 dark:text-rose-300"
                            : "bg-amber-100 text-amber-700 dark:bg-amber-500/25 dark:text-amber-300"
                      )}
                    >
                      {item.status}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-2 text-[11px]">
                    <div className="rounded-lg bg-slate-100 px-2 py-1.5 dark:bg-slate-950/80">
                      <span className="block text-[10px] text-slate-500">File 1</span>
                      <span className="font-medium text-slate-800 dark:text-slate-200">
                        {item.doc1Value}
                      </span>
                    </div>
                    <div className="rounded-lg bg-slate-100 px-2 py-1.5 dark:bg-slate-950/80">
                      <span className="block text-[10px] text-slate-500">File 2</span>
                      <span
                        className={cn(
                          "font-medium",
                          isBad
                            ? "text-rose-700 dark:text-rose-300"
                            : "text-slate-800 dark:text-slate-200"
                        )}
                      >
                        {item.doc2Value}
                      </span>
                    </div>
                  </div>
                  <p className="mt-1.5 text-[11px] leading-relaxed text-slate-600 dark:text-slate-400">
                    {item.note}
                  </p>
                </div>
              );
            })}
          </div>

          {result.recommendedActions.length > 0 && (
            <div className="rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900/70">
              <p className="mb-1.5 text-[11px] font-bold text-slate-700 dark:text-slate-300">
                Suggested Fixes
              </p>
              <ul className="list-disc space-y-1 pl-4 text-xs text-slate-600 dark:text-slate-300">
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
                  `${firstMismatch.field} mismatch (${firstMismatch.doc1Value} vs ${firstMismatch.doc2Value})`
                )
              }
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-rose-300 bg-rose-50 px-3 py-2.5 text-xs font-semibold text-rose-700 transition hover:bg-rose-100 dark:border-rose-400/60 dark:bg-rose-500/15 dark:text-rose-200 dark:hover:bg-rose-500/25"
            >
              <Compass className="h-4 w-4 text-rose-600 dark:text-rose-400" />
              Add Backup Steps to Fix {firstMismatch.field} Mismatch
            </button>
          )}
        </div>
      )}
    </div>
  );
}
