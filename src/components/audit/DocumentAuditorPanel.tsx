"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import {
  AlertOctagon,
  AlertTriangle,
  Camera,
  CheckCircle2,
  Compass,
  ExternalLink,
  FileCheck2,
  Info,
  Loader2,
  ShieldCheck,
  Sparkles,
  ThumbsDown,
  ThumbsUp,
  Trash2,
  UploadCloud,
} from "lucide-react";
import type {
  AuditDocumentPayload,
  AuditResult,
  DocRequirement,
  GraphNode,
  RequirementsResult,
} from "@/types/graph";
import { MAX_AUDIT_FILE_BYTES } from "@/lib/constants";
import { cn } from "@/lib/utils";
import { CameraCapture } from "@/components/audit/CameraCapture";
import { incrementAuditCount } from "@/lib/dashboard/plans";

gsap.registerPlugin(useGSAP);

interface DocumentAuditorPanelProps {
  node: GraphNode;
  demoMode: boolean;
  /** The citizen's original situation, helps the rule lookup pick the right office. */
  scenario?: string;
  onTriggerBlockerFromAudit: (nodeId: string, reason: string) => void;
}

interface UploadedPreview {
  fileName: string;
  mimeType: string;
  base64Data: string;
  sizeKb: number;
}

/** What the citizen told us about one required document. */
interface DocAnswer {
  has: "yes" | "no";
  file?: UploadedPreview;
}

/** "Aadhaar Card (original + photocopy)" -> "Aadhaar Card" */
function shortDocName(doc: string): string {
  const short = doc.replace(/\s*[([].*$/, "").trim();
  return short || doc;
}

function fileToDataUrl(file: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("Could not read that file."));
    reader.readAsDataURL(file);
  });
}

/**
 * Phone photos are often 5-10 MB. Shrink images to max 1600px JPEG so uploads stay
 * small and fast, while the text on an ID card is still sharp enough to read.
 */
async function prepareImage(file: File): Promise<UploadedPreview> {
  const original = await fileToDataUrl(file);
  const img = new Image();
  await new Promise<void>((resolve, reject) => {
    img.onload = () => resolve();
    img.onerror = () => reject(new Error("That image could not be opened."));
    img.src = original;
  });
  const scale = Math.min(1, 1600 / Math.max(img.width, img.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(img.width * scale);
  canvas.height = Math.round(img.height * scale);
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Image processing is not supported in this browser.");
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  const dataUrl = canvas.toDataURL("image/jpeg", 0.88);
  const bytes = Math.round((dataUrl.length - dataUrl.indexOf(",") - 1) * 0.75);
  return {
    fileName: file.name,
    mimeType: "image/jpeg",
    base64Data: dataUrl,
    sizeKb: Math.max(1, Math.round(bytes / 1024)),
  };
}

async function prepareFile(file: File): Promise<UploadedPreview> {
  if (file.type.startsWith("image/")) return prepareImage(file);
  if (file.type === "application/pdf") {
    if (file.size > MAX_AUDIT_FILE_BYTES) {
      throw new Error(`${file.name} is larger than 4 MB.`);
    }
    return {
      fileName: file.name,
      mimeType: "application/pdf",
      base64Data: await fileToDataUrl(file),
      sizeKb: Math.max(1, Math.round(file.size / 1024)),
    };
  }
  throw new Error("Please upload a photo (JPG, PNG, WebP) or a PDF.");
}

async function fetchPublicDoc(path: string, fileName: string): Promise<UploadedPreview> {
  const res = await fetch(path);
  const blob = await res.blob();
  return {
    fileName,
    mimeType: blob.type || "image/png",
    base64Data: await fileToDataUrl(blob),
    sizeKb: Math.max(1, Math.round(blob.size / 1024)),
  };
}

export function DocumentAuditorPanel({
  node,
  demoMode,
  scenario,
  onTriggerBlockerFromAudit,
}: DocumentAuditorPanelProps) {
  const docs = node.requiredDocs;
  const [rules, setRules] = useState<RequirementsResult | null>(null);
  const [rulesLoading, setRulesLoading] = useState(false);
  const [chosen, setChosen] = useState<Record<string, string>>({});
  const docsKey = docs.join("||");

  // Look up the current Bengaluru / Karnataka rules for this step's documents
  useEffect(() => {
    if (docs.length === 0) return;
    const ctrl = new AbortController();
    setRulesLoading(true);
    setRules(null);
    fetch("/api/docs/requirements", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: ctrl.signal,
      body: JSON.stringify({
        nodeLabel: node.label,
        requiredDocs: docs,
        scenario,
        demoMode,
      }),
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data && Array.isArray(data.requirements)) setRules(data as RequirementsResult);
      })
      .catch(() => {})
      .finally(() => {
        if (!ctrl.signal.aborted) setRulesLoading(false);
      });
    return () => ctrl.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [docsKey, node.label, demoMode]);

  const ruleFor = (doc: string): DocRequirement | undefined =>
    rules?.requirements.find((r) => r.document.toLowerCase() === doc.toLowerCase());
  const [answers, setAnswers] = useState<Record<string, DocAnswer>>({});
  const [reopened, setReopened] = useState<string | null>(null);
  const [cameraFor, setCameraFor] = useState<string | null>(null);
  const [busyDoc, setBusyDoc] = useState<string | null>(null);
  const [isAuditing, setIsAuditing] = useState(false);
  const [isLoadingSamples, setIsLoadingSamples] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<AuditResult | null>(null);
  const resultsRef = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      if (!result || !resultsRef.current) return;
      const alerts = resultsRef.current.querySelectorAll("[data-mismatch-alert='true']");
      if (alerts.length > 0) {
        gsap.fromTo(
          alerts,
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

  // A doc is "finished" once the citizen said No, or said Yes and attached a file.
  const isFinished = (doc: string) => {
    const a = answers[doc];
    return Boolean(a && (a.has === "no" || a.file));
  };
  const activeDoc = useMemo(() => {
    if (reopened && docs.includes(reopened)) return reopened;
    return docs.find((d) => !(answers[d] && (answers[d].has === "no" || answers[d].file))) ?? null;
  }, [docs, answers, reopened]);

  const uploaded = docs.filter((d) => answers[d]?.file);
  const missing = docs.filter((d) => answers[d]?.has === "no");
  const allAnswered = docs.length > 0 && docs.every(isFinished);

  const setAnswer = (doc: string, next: DocAnswer | null) => {
    setError(null);
    setResult(null);
    setAnswers((prev) => {
      const copy = { ...prev };
      if (next) copy[doc] = next;
      else delete copy[doc];
      return copy;
    });
  };

  const attachFile = async (doc: string, file: File | undefined) => {
    if (!file) return;
    setError(null);
    setBusyDoc(doc);
    try {
      const prepared = await prepareFile(file);
      setAnswer(doc, { has: "yes", file: prepared });
      setReopened(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not use that file.");
    } finally {
      setBusyDoc(null);
    }
  };

  const handleCameraCapture = (doc: string, dataUrl: string) => {
    setCameraFor(null);
    const bytes = Math.round((dataUrl.length - dataUrl.indexOf(",") - 1) * 0.75);
    setAnswer(doc, {
      has: "yes",
      file: {
        fileName: `${shortDocName(doc).replace(/\s+/g, "_")}_camera.jpg`,
        mimeType: "image/jpeg",
        base64Data: dataUrl,
        sizeKb: Math.max(1, Math.round(bytes / 1024)),
      },
    });
    setReopened(null);
  };

  const handleLoadSamples = async () => {
    setError(null);
    setResult(null);
    setIsLoadingSamples(true);
    try {
      const [a, b] = await Promise.all([
        fetchPublicDoc("/demo-docs/sample-aadhaar-rohan-kumar.png", "Aadhaar_Rohan_Kumar.png"),
        fetchPublicDoc("/demo-docs/sample-discharge-rohan-k.png", "Hospital_Summary_Rohan_K.png"),
      ]);
      const next: Record<string, DocAnswer> = {};
      docs.forEach((d, i) => {
        if (i === 0) next[d] = { has: "yes", file: a };
        else if (i === 1) next[d] = { has: "yes", file: b };
      });
      setAnswers(next);
      setReopened(null);
    } catch {
      setError("Could not load sample documents.");
    } finally {
      setIsLoadingSamples(false);
    }
  };

  const handleRunAudit = async () => {
    if (uploaded.length === 0 || isAuditing) return;
    setError(null);
    setIsAuditing(true);
    try {
      const payloadDocs: AuditDocumentPayload[] = uploaded.map((d) => ({
        label: shortDocName(d),
        chosenOption: chosen[d],
        fileName: answers[d].file!.fileName,
        mimeType: answers[d].file!.mimeType,
        base64Data: answers[d].file!.base64Data,
      }));

      const res = await fetch("/api/docs/audit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          nodeId: node.id,
          nodeLabel: node.label,
          requiredDocs: node.requiredDocs,
          documents: payloadDocs,
          scenario,
          demoMode,
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Document check failed.");
      setResult(data as AuditResult);
      incrementAuditCount();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Check failed.");
    } finally {
      setIsAuditing(false);
    }
  };

  const firstMismatch = result?.mismatches.find((m) => m.status === "MISMATCH");
  const wrongDocs =
    result?.documentChecks?.filter(
      (c) => !c.isExpectedType || !c.isReadable || c.meetsCurrentRules === false
    ) ?? [];

  return (
    <div className="space-y-4 rounded-2xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-950/70">
      <div>
        <h4 className="flex items-center gap-1.5 text-sm font-bold text-slate-900 dark:text-slate-100">
          <Sparkles className="h-4 w-4 text-sky-600 dark:text-sky-400" />
          Document Check
        </h4>
        <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
          Answer a few quick questions and add a photo of each document you have. We&apos;ll check
          that they are the right documents and that names, dates and addresses match before you
          submit.
        </p>
      </div>

      {cameraFor && (
        <CameraCapture
          onCapture={(url) => handleCameraCapture(cameraFor, url)}
          onClose={() => setCameraFor(null)}
        />
      )}

      <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-[11px] text-emerald-800 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-200">
        <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
        <span>
          <strong>Private &amp; temporary:</strong> Your photos are checked immediately and never
          saved to disk or cloud storage.
        </span>
      </div>

      {/* Where the rules come from */}
      {docs.length > 0 && (
        <div
          className={cn(
            "flex items-start gap-2 rounded-xl border px-3 py-2 text-[11px]",
            rules?.grounded
              ? "border-sky-200 bg-sky-50 text-sky-900 dark:border-sky-500/30 dark:bg-sky-500/10 dark:text-sky-100"
              : "border-slate-200 bg-white text-slate-700 dark:border-slate-700 dark:bg-slate-900/80 dark:text-slate-300"
          )}
        >
          {rulesLoading ? (
            <Loader2 className="mt-0.5 h-4 w-4 shrink-0 animate-spin text-sky-600 dark:text-sky-400" />
          ) : (
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-sky-600 dark:text-sky-400" />
          )}
          <div className="min-w-0 space-y-1">
            {rulesLoading ? (
              <p>Checking the current Bengaluru / Karnataka rules for these documents…</p>
            ) : rules ? (
              <>
                <p>
                  <strong>
                    {rules.grounded
                      ? `Live-checked for ${rules.jurisdiction}`
                      : "General guidance, not verified live"}
                  </strong>{" "}
                  · {new Date(rules.checkedAt).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}
                </p>
                {rules.notice && <p>{rules.notice}</p>}
                {rules.sources.length > 0 && (
                  <p className="flex flex-wrap gap-x-2 gap-y-0.5">
                    <span className="font-semibold">Sources:</span>
                    {rules.sources.map((src) => (
                      <a
                        key={src.uri}
                        href={src.uri}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-0.5 underline underline-offset-2"
                      >
                        {src.title.length > 28 ? `${src.title.slice(0, 28)}…` : src.title}
                        <ExternalLink className="h-2.5 w-2.5" />
                      </a>
                    ))}
                  </p>
                )}
                <p className="opacity-80">
                  Rules change. Always confirm with the office before paying fees or travelling.
                </p>
              </>
            ) : (
              <p>Could not load the rules right now. You can still upload and check your documents.</p>
            )}
          </div>
        </div>
      )}

      {/* Progress */}
      {docs.length > 0 && (
        <div className="flex items-center gap-1.5" aria-label="Progress">
          {docs.map((d) => (
            <span
              key={d}
              className={cn(
                "h-1.5 flex-1 rounded-full transition",
                answers[d]?.has === "no"
                  ? "bg-amber-400"
                  : answers[d]?.file
                    ? "bg-emerald-500"
                    : d === activeDoc
                      ? "bg-sky-500"
                      : "bg-slate-200 dark:bg-slate-700"
              )}
            />
          ))}
        </div>
      )}

      {/* One card per required document: question, then upload */}
      <ol className="space-y-2.5">
        {docs.map((doc, idx) => {
          const a = answers[doc];
          const isActive = doc === activeDoc;
          const name = shortDocName(doc);

          if (!isActive) {
            // Collapsed summary of an answered (or not yet reached) document
            return (
              <li
                key={doc}
                className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 dark:border-slate-800 dark:bg-slate-900/90"
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  {a?.file ? (
                    a.file.mimeType.startsWith("image/") ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={a.file.base64Data}
                        alt={name}
                        className="h-9 w-12 rounded border border-slate-200 object-cover dark:border-slate-700"
                      />
                    ) : (
                      <div className="flex h-9 w-12 items-center justify-center rounded border border-slate-200 bg-slate-100 text-[10px] font-bold text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
                        PDF
                      </div>
                    )
                  ) : (
                    <div
                      className={cn(
                        "flex h-9 w-12 items-center justify-center rounded border text-[11px] font-bold",
                        a?.has === "no"
                          ? "border-amber-300 bg-amber-50 text-amber-700 dark:border-amber-500/40 dark:bg-amber-500/10 dark:text-amber-300"
                          : "border-slate-200 bg-slate-100 text-slate-400 dark:border-slate-700 dark:bg-slate-800"
                      )}
                    >
                      {a?.has === "no" ? "None" : idx + 1}
                    </div>
                  )}
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold text-slate-800 dark:text-slate-200">
                      {name}
                    </p>
                    <p className="text-[11px] text-slate-500">
                      {a?.file
                        ? `${chosen[doc] ? `${chosen[doc]} · ` : ""}${a.file.sizeKb} KB · Ready to check`
                        : a?.has === "no"
                          ? "You don't have this yet"
                          : "Not asked yet"}
                    </p>
                  </div>
                </div>
                {a && (
                  <div className="flex shrink-0 items-center gap-1">
                    <button
                      type="button"
                      onClick={() => setReopened(doc)}
                      className="rounded-lg px-2 py-1 text-[11px] font-semibold text-sky-700 transition hover:bg-sky-50 dark:text-sky-300 dark:hover:bg-slate-800"
                    >
                      Change
                    </button>
                    <button
                      type="button"
                      aria-label={`Clear ${name}`}
                      onClick={() => {
                        setAnswer(doc, null);
                        setReopened(null);
                      }}
                      className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-rose-600 dark:hover:bg-slate-800 dark:hover:text-rose-400"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                )}
              </li>
            );
          }

          return (
            <li
              key={doc}
              className="space-y-3 rounded-xl border border-sky-300 bg-white p-3.5 shadow-sm dark:border-sky-500/50 dark:bg-slate-900"
            >
              <div>
                <p className="text-[11px] font-semibold tracking-wide text-sky-700 uppercase dark:text-sky-300">
                  Question {idx + 1} of {docs.length}
                </p>
                <p className="mt-0.5 text-sm font-bold text-slate-900 dark:text-slate-100">
                  Do you have your {name}?
                </p>
                {name !== doc && (
                  <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">{doc}</p>
                )}
              </div>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setAnswer(doc, { has: "yes", file: a?.file })}
                  className={cn(
                    "inline-flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition",
                    a?.has === "yes"
                      ? "border-sky-500 bg-sky-50 text-sky-800 dark:border-sky-400 dark:bg-sky-500/15 dark:text-sky-200"
                      : "border-slate-200 bg-white text-slate-700 hover:border-sky-400 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                  )}
                >
                  <ThumbsUp className="h-3.5 w-3.5" />
                  Yes, I have it
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAnswer(doc, { has: "no" });
                    setReopened(null);
                  }}
                  className={cn(
                    "inline-flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition",
                    a?.has === "no"
                      ? "border-amber-500 bg-amber-50 text-amber-800 dark:border-amber-400 dark:bg-amber-500/15 dark:text-amber-200"
                      : "border-slate-200 bg-white text-slate-700 hover:border-amber-400 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                  )}
                >
                  <ThumbsDown className="h-3.5 w-3.5" />
                  Not yet
                </button>
              </div>

              {(() => {
                const rule = ruleFor(doc);
                if (!rule) return null;
                const opts = rule.acceptedOptions;
                return (
                  <div className="space-y-2 rounded-lg border border-slate-200 bg-slate-50 p-2.5 text-[11px] leading-relaxed text-slate-700 dark:border-slate-700 dark:bg-slate-950/60 dark:text-slate-300">
                    {rule.purpose && <p>{rule.purpose}</p>}
                    {opts.length > 0 && (
                      <div>
                        <p className="mb-1 font-bold text-slate-800 dark:text-slate-100">
                          {a?.has === "no"
                            ? "Don't have it? These are also accepted:"
                            : opts.length > 1
                              ? "Accepted documents. Pick the one you are uploading:"
                              : "Accepted document:"}
                        </p>
                        <div className="flex flex-wrap gap-1.5">
                          {opts.map((o) => {
                            const on = chosen[doc] === o.name;
                            return (
                              <button
                                key={o.name}
                                type="button"
                                title={o.note}
                                onClick={() =>
                                  setChosen((prev) => ({ ...prev, [doc]: on ? "" : o.name }))
                                }
                                className={cn(
                                  "rounded-full border px-2.5 py-1 text-[11px] font-semibold transition",
                                  on
                                    ? "border-sky-500 bg-sky-100 text-sky-900 dark:border-sky-400 dark:bg-sky-500/20 dark:text-sky-100"
                                    : "border-slate-300 bg-white text-slate-700 hover:border-sky-400 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-200"
                                )}
                              >
                                {o.name}
                              </button>
                            );
                          })}
                        </div>
                        {chosen[doc] && (
                          <p className="mt-1 text-slate-600 dark:text-slate-400">
                            {opts.find((o) => o.name === chosen[doc])?.note}
                          </p>
                        )}
                      </div>
                    )}
                    {rule.validity && (
                      <p>
                        <strong>Validity:</strong> {rule.validity}
                      </p>
                    )}
                    {rule.format && (
                      <p>
                        <strong>Copies / format:</strong> {rule.format}
                      </p>
                    )}
                    {rule.pitfalls.length > 0 && (
                      <p>
                        <strong>Often rejected for:</strong> {rule.pitfalls.join("; ")}
                      </p>
                    )}
                    {rule.legalBasis && (
                      <p className="text-slate-500 dark:text-slate-400">
                        <strong>Basis:</strong> {rule.legalBasis}
                      </p>
                    )}
                  </div>
                );
              })()}

              {a?.has === "yes" && (
                <div className="space-y-2">
                  <p className="text-xs text-slate-600 dark:text-slate-300">
                    Great. Add a clear photo of your {name}. Keep all four corners in the frame and
                    avoid glare.
                  </p>
                  <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-slate-50 px-4 py-5 text-center transition hover:border-sky-400 dark:border-slate-700 dark:bg-slate-950/60 dark:hover:border-sky-400/70">
                    {busyDoc === doc ? (
                      <Loader2 className="mb-1.5 h-6 w-6 animate-spin text-sky-600 dark:text-sky-400" />
                    ) : (
                      <UploadCloud className="mb-1.5 h-6 w-6 text-sky-600 dark:text-sky-400" />
                    )}
                    <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                      Click to choose a photo or PDF
                    </span>
                    <span className="mt-0.5 text-[11px] text-slate-500">JPG, PNG, WebP or PDF</span>
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp,application/pdf"
                      disabled={busyDoc === doc || isAuditing}
                      onChange={(e) => {
                        void attachFile(doc, e.target.files?.[0]);
                        e.target.value = "";
                      }}
                      className="hidden"
                    />
                  </label>
                  <button
                    type="button"
                    disabled={busyDoc === doc || isAuditing}
                    onClick={() => setCameraFor(doc)}
                    className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition hover:border-sky-400 hover:text-sky-700 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:border-sky-400/70"
                  >
                    <Camera className="h-3.5 w-3.5" />
                    Take a photo with camera
                  </button>
                </div>
              )}
            </li>
          );
        })}
      </ol>

      {docs.length > 0 && !allAnswered && (
        <button
          type="button"
          disabled={isLoadingSamples || isAuditing}
          onClick={handleLoadSamples}
          className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-sky-200 bg-sky-50 px-3 py-2 text-xs font-semibold text-sky-700 transition hover:bg-sky-100 disabled:opacity-50 dark:border-sky-500/35 dark:bg-sky-500/10 dark:text-sky-300 dark:hover:bg-sky-500/20"
        >
          {isLoadingSamples ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <FileCheck2 className="h-3.5 w-3.5" />
          )}
          Try with Sample Documents (Name &amp; Address Mismatch)
        </button>
      )}

      {/* Missing documents */}
      {missing.length > 0 && (
        <div className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900 dark:border-amber-500/40 dark:bg-amber-500/10 dark:text-amber-100">
          <p className="mb-1 flex items-center gap-1.5 font-bold">
            <AlertTriangle className="h-3.5 w-3.5" />
            Still missing ({missing.length})
          </p>
          <ul className="list-disc space-y-0.5 pl-4">
            {missing.map((d) => (
              <li key={d}>{shortDocName(d)}</li>
            ))}
          </ul>
          <button
            type="button"
            onClick={() =>
              onTriggerBlockerFromAudit(
                node.id,
                `Missing document${missing.length > 1 ? "s" : ""}: ${missing.map(shortDocName).join(", ")}`
              )
            }
            className="mt-2 inline-flex items-center gap-1.5 rounded-lg border border-amber-400 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-amber-800 transition hover:bg-amber-100 dark:border-amber-400/50 dark:bg-slate-900 dark:text-amber-200 dark:hover:bg-slate-800"
          >
            <Compass className="h-3.5 w-3.5" />
            Add backup steps to get {missing.length > 1 ? "them" : "it"}
          </button>
        </div>
      )}

      {/* Run the check */}
      {uploaded.length > 0 && (
        <button
          type="button"
          disabled={isAuditing || !allAnswered}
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
              Check {uploaded.length} document{uploaded.length > 1 ? "s" : ""} for mismatches
            </>
          )}
        </button>
      )}
      {uploaded.length > 0 && !allAnswered && (
        <p className="-mt-2 text-center text-[11px] text-slate-500">
          Answer the remaining questions to run the check.
        </p>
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

          {/* Is each upload really the document it was meant to be? */}
          {result.documentChecks && result.documentChecks.length > 0 && (
            <div className="space-y-1.5">
              {result.documentChecks.map((c, i) => {
                const breaksRule = c.meetsCurrentRules === false;
                const bad = !c.isExpectedType || !c.isReadable || breaksRule;
                return (
                  <div
                    key={`${c.label}-${i}`}
                    data-mismatch-alert={bad ? "true" : "false"}
                    className={cn(
                      "flex items-start gap-2 rounded-xl border px-3 py-2 text-xs",
                      bad
                        ? "border-rose-300 bg-rose-50/70 dark:border-rose-500/50 dark:bg-rose-950/25"
                        : "border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900/80"
                    )}
                  >
                    {bad ? (
                      <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-600 dark:text-rose-400" />
                    ) : (
                      <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                    )}
                    <div className="min-w-0">
                      <p className="font-semibold text-slate-900 dark:text-slate-100">
                        {c.label}
                        {!c.isExpectedType && (
                          <span className="font-normal text-rose-700 dark:text-rose-300">
                            {" "}
                            · this looks like: {c.detectedType}
                          </span>
                        )}
                        {c.isExpectedType && c.isReadable && breaksRule && (
                          <span className="font-normal text-rose-700 dark:text-rose-300">
                            {" "}
                            · doesn&apos;t meet current rules
                          </span>
                        )}
                        {c.isExpectedType && !c.isReadable && (
                          <span className="font-normal text-rose-700 dark:text-rose-300">
                            {" "}
                            · hard to read
                          </span>
                        )}
                      </p>
                      <p className="text-[11px] leading-relaxed text-slate-600 dark:text-slate-400">
                        {c.note}
                      </p>
                      {breaksRule && c.ruleIssue && (
                        <p className="mt-0.5 text-[11px] font-medium text-rose-700 dark:text-rose-300">
                          Rule: {c.ruleIssue}
                        </p>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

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
                      <span className="block text-[10px] text-slate-500">
                        {item.doc1Name || "Document 1"}
                      </span>
                      <span className="font-medium text-slate-800 dark:text-slate-200">
                        {item.doc1Value}
                      </span>
                    </div>
                    <div className="rounded-lg bg-slate-100 px-2 py-1.5 dark:bg-slate-950/80">
                      <span className="block text-[10px] text-slate-500">
                        {item.doc2Name || "Document 2"}
                      </span>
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

          {result.rulesCheckedLive === false && !result.isDemoResponse && (
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Rule checks used general guidance (live lookup unavailable). Confirm with the office.
            </p>
          )}

          {(firstMismatch || wrongDocs.length > 0) && (
            <button
              type="button"
              onClick={() =>
                onTriggerBlockerFromAudit(
                  node.id,
                  firstMismatch
                    ? `${firstMismatch.field} mismatch (${firstMismatch.doc1Value} vs ${firstMismatch.doc2Value})`
                    : `Wrong, unreadable or non-compliant document: ${wrongDocs.map((d) => d.label).join(", ")}`
                )
              }
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-rose-300 bg-rose-50 px-3 py-2.5 text-xs font-semibold text-rose-700 transition hover:bg-rose-100 dark:border-rose-400/60 dark:bg-rose-500/15 dark:text-rose-200 dark:hover:bg-rose-500/25"
            >
              <Compass className="h-4 w-4 text-rose-600 dark:text-rose-400" />
              {firstMismatch
                ? `Add Backup Steps to Fix ${firstMismatch.field} Mismatch`
                : "Add Backup Steps to Fix These Documents"}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
