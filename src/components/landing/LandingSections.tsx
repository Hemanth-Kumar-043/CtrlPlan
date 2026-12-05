"use client";

import { useState } from "react";
import { motion } from "motion/react";
import {
  ArrowRight,
  CheckCircle2,
  FileSearch,
  Lock,
  LogIn,
  MessageSquareText,
  Network,
  RotateCcw,
  ScanLine,
  ShieldCheck,
  Sparkles,
  Unlock,
  XCircle,
  Route,
} from "lucide-react";
import { PROJECT_NAME } from "@/lib/constants";
import { useTheme } from "@/components/providers/ThemeProvider";
import { useAuth } from "@/components/providers/AuthProvider";
import SpotlightCard from "@/components/react-bits/SpotlightCard";
import DecryptedText from "@/components/react-bits/DecryptedText";
import CountUp from "@/components/react-bits/CountUp";
import DotGrid from "@/components/react-bits/DotGrid";

const reveal = {
  initial: { opacity: 0, y: 32 },
  whileInView: { opacity: 1, y: 0 },
  viewport: { once: true, margin: "-12%" },
  transition: { duration: 0.65, ease: [0.22, 1, 0.36, 1] as const },
};

function SectionHeading({
  eyebrow,
  title,
  body,
}: {
  eyebrow: string;
  title: string;
  body?: string;
}) {
  return (
    <div className="mx-auto mb-12 max-w-2xl text-center">
      <p className="text-xs font-semibold tracking-wider text-sky-600 uppercase dark:text-sky-400">
        <DecryptedText
          text={eyebrow}
          speed={32}
          sequential
          animateOn="view"
          className="font-mono"
          encryptedClassName="text-slate-400 dark:text-slate-500"
        />
      </p>
      <h2 className="mt-2 text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl dark:text-white">
        {title}
      </h2>
      {body && (
        <p className="mt-3 text-base text-slate-600 dark:text-slate-300">{body}</p>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 1. Interactive node-unlock preview                                  */
/* ------------------------------------------------------------------ */
type PreviewNode = { id: string; title: string; dept: string; needs: string[] };

const PREVIEW_NODES: PreviewNode[] = [
  { id: "discharge", title: "Collect stamped discharge summary", dept: "Hospital MRD", needs: [] },
  { id: "idproof", title: "Verify ID & address proof", dept: "UIDAI", needs: [] },
  { id: "bill", title: "Get itemized final bill", dept: "Hospital Billing", needs: ["discharge"] },
  { id: "claim", title: "File the insurance claim", dept: "Insurance TPA", needs: ["bill", "idproof"] },
];

function NodeUnlockPreview() {
  const [done, setDone] = useState<string[]>([]);

  const statusOf = (n: PreviewNode): "done" | "ready" | "locked" => {
    if (done.includes(n.id)) return "done";
    return n.needs.every((d) => done.includes(d)) ? "ready" : "locked";
  };
  const pct = Math.round((done.length / PREVIEW_NODES.length) * 100);

  return (
    <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-xl shadow-slate-900/5 dark:border-slate-700/80 dark:bg-slate-950/90">
      <div className="mb-4 flex items-center justify-between">
        <div className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
          <Network className="h-4 w-4 text-sky-600 dark:text-sky-400" />
          Try it: unlock the next step
        </div>
        <button
          type="button"
          onClick={() => setDone([])}
          className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold text-slate-500 hover:bg-slate-100 hover:text-slate-800 dark:text-slate-400 dark:hover:bg-slate-800"
        >
          <RotateCcw className="h-3 w-3" /> Reset
        </button>
      </div>

      <ul className="space-y-2.5">
        {PREVIEW_NODES.map((n) => {
          const status = statusOf(n);
          const waitingOn = n.needs
            .filter((d) => !done.includes(d))
            .map((d) => PREVIEW_NODES.find((x) => x.id === d)?.dept)
            .join(" + ");
          return (
            <motion.li
              key={n.id}
              layout
              className={`flex items-center gap-3 rounded-2xl border px-3.5 py-3 transition-colors ${
                status === "done"
                  ? "border-emerald-300 bg-emerald-50 dark:border-emerald-400/50 dark:bg-emerald-500/10"
                  : status === "ready"
                    ? "border-sky-300 bg-sky-50 shadow-[0_6px_20px_rgba(14,165,233,0.15)] dark:border-sky-400/60 dark:bg-sky-500/10"
                    : "border-slate-200 bg-slate-50 opacity-75 dark:border-slate-800 dark:bg-slate-900"
              }`}
            >
              <span className="shrink-0">
                {status === "done" ? (
                  <CheckCircle2 className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
                ) : status === "ready" ? (
                  <Unlock className="h-5 w-5 text-sky-600 dark:text-sky-300" />
                ) : (
                  <Lock className="h-5 w-5 text-slate-400 dark:text-slate-500" />
                )}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-semibold text-slate-900 dark:text-slate-100">
                  {n.title}
                </span>
                <span className="block text-[11px] text-slate-500 dark:text-slate-400">
                  {status === "locked" ? `Waiting on: ${waitingOn}` : n.dept}
                </span>
              </span>
              {status === "ready" && (
                <button
                  type="button"
                  onClick={() => setDone((d) => [...d, n.id])}
                  className="shrink-0 rounded-lg bg-sky-600 px-3 py-1.5 text-[11px] font-semibold text-white transition hover:bg-sky-500 dark:bg-sky-500 dark:text-slate-950"
                >
                  Mark done
                </button>
              )}
              {status === "done" && (
                <span className="shrink-0 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
                  Done
                </span>
              )}
            </motion.li>
          );
        })}
      </ul>

      <div className="mt-4 flex items-center gap-3">
        <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
          <motion.div
            className="h-full rounded-full bg-gradient-to-r from-sky-500 to-emerald-500"
            animate={{ width: `${pct}%` }}
            transition={{ duration: 0.5 }}
          />
        </div>
        <span className="text-xs font-bold text-slate-700 dark:text-slate-200">
          <CountUp key={pct} to={pct} from={0} suffix="%" duration={0.6} trigger="load" /> ready
        </span>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 2. Document mismatch comparison graphic                             */
/* ------------------------------------------------------------------ */
const MISMATCH_ROWS = [
  { field: "Name", a: "Rohan Kumar", b: "Rohan K.", ok: false },
  { field: "Date of birth", a: "14 / 03 / 1998", b: "14 / 03 / 1998", ok: true },
  { field: "Address", a: "HSR Layout, Bengaluru", b: "Indiranagar, Bengaluru", ok: false },
  { field: "Hospital stamp", a: "—", b: "Missing", ok: false },
];

function DocMismatchGraphic() {
  return (
    <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-xl shadow-slate-900/5 dark:border-slate-700/80 dark:bg-slate-950/90">
      <div className="mb-4 flex items-center justify-between">
        <div className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
          <FileSearch className="h-4 w-4 text-sky-600 dark:text-sky-400" />
          Pre-flight document check
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-rose-200 bg-rose-50 px-2.5 py-1 text-[11px] font-bold text-rose-700 dark:border-rose-400/40 dark:bg-rose-500/10 dark:text-rose-300">
          Risk <CountUp to={72} duration={1.2} trigger="view" />/100
        </span>
      </div>

      <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-x-2 gap-y-0 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
        <span className="px-3 pb-1.5">Aadhaar card</span>
        <span />
        <span className="px-3 pb-1.5">Discharge summary</span>
      </div>

      <div className="relative space-y-2">
        <div className="scan-line pointer-events-none absolute inset-x-0 z-10 h-10 bg-gradient-to-b from-transparent via-sky-400/20 to-transparent" />
        {MISMATCH_ROWS.map((r) => (
          <div key={r.field} className="grid grid-cols-[1fr_auto_1fr] items-stretch gap-2">
            <div
              className={`rounded-xl border px-3 py-2 text-xs font-medium ${
                r.ok
                  ? "border-slate-200 bg-slate-50 text-slate-800 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100"
                  : "border-rose-300 bg-rose-50 text-rose-900 dark:border-rose-400/50 dark:bg-rose-500/10 dark:text-rose-100"
              }`}
            >
              <span className="block text-[10px] font-semibold tracking-wide text-slate-500 uppercase dark:text-slate-400">
                {r.field}
              </span>
              {r.a}
            </div>
            <div className="flex items-center">
              {r.ok ? (
                <CheckCircle2 className="h-4 w-4 text-emerald-500" />
              ) : (
                <XCircle className="h-4 w-4 text-rose-500" />
              )}
            </div>
            <div
              className={`rounded-xl border px-3 py-2 text-xs font-medium ${
                r.ok
                  ? "border-slate-200 bg-slate-50 text-slate-800 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100"
                  : "border-rose-300 bg-rose-50 text-rose-900 dark:border-rose-400/50 dark:bg-rose-500/10 dark:text-rose-100"
              }`}
            >
              <span className="block text-[10px] font-semibold tracking-wide text-slate-500 uppercase dark:text-slate-400">
                {r.field}
              </span>
              {r.b}
            </div>
          </div>
        ))}
      </div>

      <p className="mt-4 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] leading-relaxed text-amber-900 dark:border-amber-400/30 dark:bg-amber-500/10 dark:text-amber-200">
        Caught before filing: this claim would have been rejected. CtrlPlan adds a backup route to fix the
        mismatch first.
      </p>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 3. Step-by-step visual cards                                        */
/* ------------------------------------------------------------------ */
const STEP_CARDS = [
  {
    n: "01",
    icon: MessageSquareText,
    title: "Describe it in plain words",
    body: "Tell CtrlPlan what you need to get done. No forms, no jargon.",
    tint: "#0ea5e9",
  },
  {
    n: "02",
    icon: Route,
    title: "Get a dependency-aware map",
    body: "Every step, in the right order, with what unlocks what and the documents each needs.",
    tint: "#10b981",
  },
  {
    n: "03",
    icon: ScanLine,
    title: "Check documents before you file",
    body: "Scan or upload papers. Mismatches are flagged and a backup route is injected instantly.",
    tint: "#f59e0b",
  },
];

function StepCards() {
  const { theme } = useTheme();
  return (
    <div className="grid gap-5 md:grid-cols-3">
      {STEP_CARDS.map((s, i) => (
        <motion.div key={s.n} {...reveal} transition={{ ...reveal.transition, delay: i * 0.1 }}>
          <SpotlightCard
            theme={theme}
            spotlightColor={s.tint}
            intensity={theme === "dark" ? 0.2 : 0.14}
            borderGlow={0.8}
            className="h-full rounded-3xl border border-slate-200 !bg-white !p-6 shadow-sm dark:border-slate-800/90 dark:!bg-slate-900/90"
          >
            <div className="flex items-center justify-between">
              <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-slate-100 dark:bg-slate-800">
                <s.icon className="h-5 w-5" style={{ color: s.tint }} />
              </span>
              <span className="font-mono text-2xl font-black text-slate-200 dark:text-slate-700">
                {s.n}
              </span>
            </div>
            <h3 className="mt-5 text-lg font-bold text-slate-900 dark:text-white">{s.title}</h3>
            <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-400">{s.body}</p>
          </SpotlightCard>
        </motion.div>
      ))}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Section: Live Capabilities  (#capabilities)                         */
/* ------------------------------------------------------------------ */
export function CapabilitiesSection() {
  const { theme } = useTheme();
  return (
    <section
      id="capabilities"
      className="relative scroll-mt-16 overflow-hidden border-t border-slate-200/80 bg-slate-50 py-20 lg:py-28 dark:border-slate-800/70 dark:bg-[#050814]"
    >
      <div className="pointer-events-none absolute inset-0 opacity-50 dark:opacity-60">
        <DotGrid
          dotSize={3}
          gap={30}
          baseColor={theme === "dark" ? "#1e293b" : "#cbd5e1"}
          activeColor={theme === "dark" ? "#38bdf8" : "#0284c7"}
          proximity={120}
          opacity={0.7}
          fade={0.8}
          className="h-full w-full"
        />
      </div>

      <div className="relative mx-auto max-w-6xl px-4 sm:px-6">
        <SectionHeading
          eyebrow="LIVE CAPABILITIES"
          title="See the engine work, right here."
          body="These previews are interactive. Poke them: this is what happens inside every plan."
        />

        <StepCards />

        <div className="mt-14 grid items-start gap-8 lg:grid-cols-2">
          <motion.div {...reveal}>
            <h3 className="mb-1 text-xl font-bold text-slate-900 dark:text-white">
              Steps that unlock themselves
            </h3>
            <p className="mb-4 text-sm text-slate-600 dark:text-slate-400">
              Finish a prerequisite and everything that depended on it opens up. Nothing is ever out of order.
            </p>
            <NodeUnlockPreview />
          </motion.div>
          <motion.div {...reveal} transition={{ ...reveal.transition, delay: 0.1 }}>
            <h3 className="mb-1 text-xl font-bold text-slate-900 dark:text-white">
              Mismatches caught before they cost weeks
            </h3>
            <p className="mb-4 text-sm text-slate-600 dark:text-slate-400">
              Two documents, side by side. Anything that disagrees is flagged before you submit.
            </p>
            <DocMismatchGraphic />
          </motion.div>
        </div>

        <div className="mx-auto mt-14 grid max-w-2xl grid-cols-3 gap-4 text-center">
          {[
            { to: 19, suffix: " days", label: "Average time saved", tone: "text-sky-600 dark:text-sky-300" },
            { to: 7, suffix: " steps", label: "Typical roadmap", tone: "text-emerald-600 dark:text-emerald-300" },
            { to: 2, suffix: " min", label: "To build your plan", tone: "text-amber-600 dark:text-amber-300" },
          ].map((m) => (
            <div
              key={m.label}
              className="rounded-2xl border border-slate-200/90 bg-white/85 px-4 py-3 shadow-xs backdrop-blur-md dark:border-slate-800/80 dark:bg-slate-950/75"
            >
              <div className={`text-2xl font-extrabold ${m.tone}`}>
                <CountUp to={m.to} suffix={m.suffix} duration={1.1} trigger="view" />
              </div>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">{m.label}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Section: Privacy & Security  (#privacy)                             */
/* ------------------------------------------------------------------ */
const PRIVACY_ITEMS = [
  {
    icon: ShieldCheck,
    title: "Zero-PII document audits",
    body: "Files are checked in memory and never written to disk or cloud storage.",
  },
  {
    icon: Lock,
    title: "You stay in control",
    body: "CtrlPlan suggests and drafts. It never files or submits anything on your behalf.",
  },
  {
    icon: Sparkles,
    title: "Transparent AI",
    body: "Plans are AI-generated and labelled as such. Verify requirements with the official office.",
  },
];

export function PrivacySection() {
  const { theme } = useTheme();
  return (
    <section
      id="privacy"
      className="scroll-mt-16 border-t border-slate-200/80 bg-white py-20 lg:py-24 dark:border-slate-800/70 dark:bg-slate-950/60"
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <SectionHeading
          eyebrow="PRIVACY & SECURITY"
          title="Built so your paperwork stays yours."
        />
        <div className="grid gap-5 md:grid-cols-3">
          {PRIVACY_ITEMS.map((p, i) => (
            <motion.div key={p.title} {...reveal} transition={{ ...reveal.transition, delay: i * 0.08 }}>
              <SpotlightCard
                theme={theme}
                spotlightColor="#10b981"
                intensity={theme === "dark" ? 0.18 : 0.12}
                borderGlow={0.7}
                className="h-full rounded-3xl border border-slate-200 !bg-slate-50 !p-6 dark:border-slate-800/90 dark:!bg-slate-900/90"
              >
                <p.icon className="h-6 w-6 text-emerald-600 dark:text-emerald-400" />
                <h3 className="mt-4 text-base font-bold text-slate-900 dark:text-white">{p.title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-600 dark:text-slate-400">{p.body}</p>
              </SpotlightCard>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Bottom closing CTA                                                  */
/* ------------------------------------------------------------------ */
export function ClosingCTA() {
  const { openAuthModal } = useAuth();
  return (
    <section
      id="closing-cta"
      className="relative scroll-mt-16 overflow-hidden bg-slate-950 py-24 text-white lg:py-32"
    >
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top,rgba(56,189,248,0.28),transparent_60%),radial-gradient(ellipse_at_bottom_right,rgba(16,185,129,0.22),transparent_55%)]" />
      <motion.div
        {...reveal}
        className="relative mx-auto max-w-3xl px-4 text-center sm:px-6"
      >
        <h2 className="text-4xl font-extrabold tracking-tight sm:text-5xl">
          Your first plan takes two minutes.
        </h2>
        <p className="mx-auto mt-4 max-w-xl text-base text-slate-300 sm:text-lg">
          Create a free {PROJECT_NAME} account to save your plans, track your readiness score and keep every
          drafted letter in one place.
        </p>
        <div className="mt-9 flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => openAuthModal("signup")}
            className="inline-flex items-center gap-2 rounded-xl bg-sky-400 px-7 py-3.5 text-sm font-bold text-slate-950 shadow-lg shadow-sky-500/25 transition hover:-translate-y-0.5 hover:bg-sky-300"
          >
            Create Free Plan / Sign Up <ArrowRight className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => openAuthModal("signin")}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-600 bg-white/5 px-7 py-3.5 text-sm font-bold text-white backdrop-blur transition hover:-translate-y-0.5 hover:border-sky-400 hover:bg-white/10"
          >
            <LogIn className="h-4 w-4" /> Log In
          </button>
        </div>
        <a
          href="#planner"
          className="mt-7 inline-block text-sm font-semibold text-sky-300 hover:underline"
        >
          or try a sample plan first, no account needed
        </a>
      </motion.div>
    </section>
  );
}
