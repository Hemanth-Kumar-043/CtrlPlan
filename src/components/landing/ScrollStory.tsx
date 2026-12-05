"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { motion, useInView } from "motion/react";
import { TOUR_VIDEO } from "@/lib/constants";

const fade = {
  initial: { opacity: 0, y: 36 },
  whileInView: { opacity: 1, y: 0 },
  viewport: { once: true, margin: "-15%" },
  transition: { duration: 0.7, ease: [0.22, 1, 0.36, 1] as const },
};

/* ---------- Scene 1: describe it, get a plan ---------- */
const PROMPT = "I was just discharged from the hospital and need to claim my insurance…";
const STEPS = [
  "Collect your discharge summary",
  "Get the itemized final bill",
  "Verify ID & address proof",
  "File the insurance claim",
];

function PromptVisual() {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { once: true, amount: 0.5 });
  const [typed, setTyped] = useState("");

  useEffect(() => {
    if (!inView) return;
    let i = 0;
    const id = setInterval(() => {
      i += 1;
      setTyped(PROMPT.slice(0, i));
      if (i >= PROMPT.length) clearInterval(id);
    }, 28);
    return () => clearInterval(id);
  }, [inView]);

  const done = typed.length === PROMPT.length;

  return (
    <div
      ref={ref}
      className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xl shadow-slate-900/5 dark:border-slate-700/80 dark:bg-slate-950/90"
    >
      <p className="mb-1.5 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
        What do you need to get done?
      </p>
      <div className="min-h-[84px] rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-800 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100">
        {typed}
        {!done && <span className="ml-0.5 inline-block w-px animate-pulse bg-sky-500">&nbsp;</span>}
      </div>
      <div className="mt-3 flex justify-end">
        <span className="rounded-lg bg-sky-600 px-3 py-1.5 text-xs font-semibold text-white dark:bg-sky-500 dark:text-slate-950">
          Create My Plan
        </span>
      </div>
      <ol className="mt-4 space-y-2">
        {STEPS.map((step, i) => (
          <motion.li
            key={step}
            initial={{ opacity: 0, x: -16 }}
            animate={done ? { opacity: 1, x: 0 } : {}}
            transition={{ delay: i * 0.18, duration: 0.4 }}
            className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200"
          >
            <span className="flex h-6 w-6 items-center justify-center rounded-full bg-sky-100 text-[11px] font-bold text-sky-700 dark:bg-sky-500/15 dark:text-sky-300">
              {i + 1}
            </span>
            {step}
          </motion.li>
        ))}
      </ol>
    </div>
  );
}

/* ---------- Scene 2: the map, and the backup route ---------- */
type Tone = "done" | "ready" | "blocked" | "backup" | "wait";
const TONES: Record<Tone, string> = {
  done: "fill-emerald-50 stroke-emerald-400 dark:fill-emerald-500/10 dark:stroke-emerald-400/70",
  ready: "fill-sky-50 stroke-sky-400 dark:fill-sky-500/10 dark:stroke-sky-400/70",
  blocked: "fill-rose-50 stroke-rose-400 dark:fill-rose-500/10 dark:stroke-rose-400/80",
  backup: "fill-emerald-50 stroke-emerald-500 dark:fill-emerald-500/10 dark:stroke-emerald-400",
  wait: "fill-white stroke-slate-300 dark:fill-slate-900 dark:stroke-slate-600",
};

const NODES: { x: number; y: number; title: string; status: string; tone: Tone }[] = [
  { x: 145, y: 12, title: "Discharge summary", status: "Done", tone: "done" },
  { x: 20, y: 112, title: "Verify ID proof", status: "Ready", tone: "ready" },
  { x: 270, y: 112, title: "Hospital stamp", status: "Needs fix", tone: "blocked" },
  { x: 270, y: 192, title: "Email stamped copy", status: "Backup route", tone: "backup" },
  { x: 145, y: 272, title: "File the claim", status: "Waiting", tone: "wait" },
];

const EDGES: { d: string; dashed?: boolean }[] = [
  { d: "M220 60 C220 90 95 90 95 112" },
  { d: "M220 60 C220 90 345 90 345 112" },
  { d: "M95 160 C95 250 100 296 145 296" },
  { d: "M345 160 L345 192", dashed: true },
  { d: "M345 240 C345 280 330 296 295 296", dashed: true },
];

function MapVisual() {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xl shadow-slate-900/5 dark:border-slate-700/80 dark:bg-slate-950/90">
      <svg viewBox="0 0 440 336" className="h-auto w-full" role="img" aria-label="Step map with a backup route around a blocked step">
        {EDGES.map((e, i) =>
          e.dashed ? (
            <motion.path
              key={i}
              d={e.d}
              fill="none"
              strokeWidth={2}
              strokeDasharray="5 5"
              className="stroke-emerald-500"
              initial={{ opacity: 0 }}
              whileInView={{ opacity: 1 }}
              viewport={{ once: true, amount: 0.6 }}
              transition={{ delay: 1.6 + i * 0.15 }}
            />
          ) : (
            <motion.path
              key={i}
              d={e.d}
              fill="none"
              strokeWidth={2}
              className="stroke-slate-300 dark:stroke-slate-600"
              initial={{ pathLength: 0 }}
              whileInView={{ pathLength: 1 }}
              viewport={{ once: true, amount: 0.6 }}
              transition={{ delay: 0.2 + i * 0.2, duration: 0.7 }}
            />
          )
        )}
        {NODES.map((n, i) => (
          <motion.g
            key={n.title}
            initial={{ opacity: 0, y: 10 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.6 }}
            transition={{ delay: (n.tone === "backup" ? 1.4 : i * 0.25), duration: 0.5 }}
          >
            <rect
              x={n.x}
              y={n.y}
              width={150}
              height={48}
              rx={12}
              strokeWidth={2}
              strokeDasharray={n.tone === "backup" ? "5 4" : undefined}
              className={`${TONES[n.tone]} ${n.tone === "blocked" ? "animate-pulse" : ""}`}
            />
            <text x={n.x + 14} y={n.y + 21} fontSize={12} fontWeight={600} className="fill-slate-800 dark:fill-slate-100">
              {n.title}
            </text>
            <text x={n.x + 14} y={n.y + 37} fontSize={10} fontWeight={600} className="fill-slate-500 dark:fill-slate-400">
              {n.status}
            </text>
          </motion.g>
        ))}
      </svg>
    </div>
  );
}

/* ---------- Scene 3: document check on a real sample ---------- */
function AuditVisual() {
  return (
    <div className="relative">
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white p-2.5 shadow-xl shadow-slate-900/5 dark:border-slate-700/80 dark:bg-slate-950/90">
        <div className="relative overflow-hidden rounded-xl">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/demo-docs/sample-discharge-rohan-k.png"
            alt="Sample hospital discharge summary being checked"
            className="block w-full"
          />
          <div className="scan-line pointer-events-none absolute inset-x-0 h-20 bg-gradient-to-b from-transparent via-sky-400/45 to-transparent" />
        </div>
      </div>
      <motion.span
        {...fade}
        transition={{ delay: 0.5, duration: 0.5 }}
        className="absolute top-[22%] -right-2 rounded-xl border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-800 shadow-lg sm:-right-6 dark:border-amber-400/50 dark:bg-amber-950 dark:text-amber-200"
      >
        Name differs from Aadhaar: “Rohan K.”
      </motion.span>
      <motion.span
        {...fade}
        transition={{ delay: 0.9, duration: 0.5 }}
        className="absolute bottom-[12%] -left-2 rounded-xl border border-rose-300 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-800 shadow-lg sm:-left-6 dark:border-rose-400/50 dark:bg-rose-950 dark:text-rose-200"
      >
        Hospital stamp missing
      </motion.span>
    </div>
  );
}

const SCENES: { n: string; title: string; body: string; visual: ReactNode }[] = [
  {
    n: "01",
    title: "Say it in your own words.",
    body: "No forms, no jargon. Describe what happened and CtrlPlan turns it into an ordered checklist of exactly what to do.",
    visual: <PromptVisual />,
  },
  {
    n: "02",
    title: "See the whole road ahead.",
    body: "Every step lives on one map. When something blocks you, CtrlPlan rewires the plan with a backup route instead of leaving you stuck.",
    visual: <MapVisual />,
  },
  {
    n: "03",
    title: "Catch mistakes before they cost you weeks.",
    body: "Drop in a document and it’s checked privately against what the next step needs: names that don’t match, missing stamps, wrong dates.",
    visual: <AuditVisual />,
  },
];

export function ScrollStory() {
  return (
    <section
      id="story"
      className="relative scroll-mt-16 border-t border-slate-200/80 bg-slate-50 py-24 lg:py-32 dark:border-slate-800/70 dark:bg-[#050814]"
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <motion.div {...fade} className="mx-auto max-w-2xl text-center">
          <p className="text-xs font-semibold tracking-wider text-sky-600 uppercase dark:text-sky-400">
            How it works
          </p>
          <h2 className="mt-2 text-3xl font-extrabold tracking-tight text-slate-900 sm:text-5xl dark:text-white">
            From “where do I even start?” to done.
          </h2>
        </motion.div>

        {TOUR_VIDEO.src && (
          <motion.div
            {...fade}
            className="mx-auto mt-14 max-w-4xl overflow-hidden rounded-3xl border border-slate-200 shadow-2xl dark:border-slate-700/80"
          >
            <video
              src={TOUR_VIDEO.src}
              poster={TOUR_VIDEO.poster || undefined}
              autoPlay
              muted
              loop
              playsInline
              className="block w-full"
            />
          </motion.div>
        )}

        <div className="mt-20 space-y-28 lg:mt-28 lg:space-y-40">
          {SCENES.map((scene, i) => (
            <div
              key={scene.n}
              className="grid items-center gap-10 lg:grid-cols-2 lg:gap-20"
            >
              <motion.div {...fade} className={i % 2 === 1 ? "lg:order-2" : ""}>
                <span className="font-mono text-sm font-bold text-sky-600 dark:text-sky-400">
                  {scene.n}
                </span>
                <h3 className="mt-2 text-3xl leading-tight font-extrabold tracking-tight text-slate-900 sm:text-4xl dark:text-white">
                  {scene.title}
                </h3>
                <p className="mt-4 max-w-md text-base leading-relaxed text-slate-600 sm:text-lg dark:text-slate-300">
                  {scene.body}
                </p>
              </motion.div>
              <motion.div {...fade} className="mx-auto w-full max-w-md lg:max-w-none">
                {scene.visual}
              </motion.div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
