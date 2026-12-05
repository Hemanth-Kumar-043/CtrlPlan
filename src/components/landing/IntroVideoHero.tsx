"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { ArrowRight, Network, RotateCcw, ScanSearch, Volume2, VolumeX } from "lucide-react";

gsap.registerPlugin(useGSAP);

const SEEN_KEY = "ctrlplan_intro_seen";
const FALLBACK_MS = 5000; // auto-dock if /intro.mp4 is missing or never starts playing
const DOCK_SECONDS = 1.6;
const DOCKED_RADIUS_PX = 16; // Tailwind rounded-2xl

type Phase = "checking" | "intro" | "docking" | "docked";

interface LenisLike {
  start: () => void;
  stop: () => void;
  scrollTo: (
    target: number,
    opts?: { immediate?: boolean; duration?: number; easing?: (t: number) => number }
  ) => void;
}

function getLenis(): LenisLike | null {
  return (window as unknown as { __lenis?: LenisLike }).__lenis ?? null;
}

interface IntroVideoHeroProps {
  /** id of the empty element in the hero where the video finally docks */
  slotId: string;
  /** id of the scroll-reveal hero section; used to scroll the slot into view while docking */
  heroId?: string;
  src?: string;
}

/**
 * Full-viewport intro video that shrinks (GSAP) into the landing hero showcase slot.
 *
 * Implementation notes
 * - The video lives in ONE imperative DOM host that React renders into via a portal.
 *   Docking just re-parents that host from <body> into the slot, so the <video> element
 *   (and its React state) is never remounted.
 * - Shown once per tab session: sessionStorage["ctrlplan_intro_seen"].
 * - If the file is missing or never starts, a 5 s timer docks it anyway.
 */
export function IntroVideoHero({ slotId, heroId = "top-hero", src = "/intro.mp4" }: IntroVideoHeroProps) {
  const [phase, setPhase] = useState<Phase>("checking");
  const [host, setHost] = useState<HTMLDivElement | null>(null);
  const [muted, setMuted] = useState(true);
  const [videoFailed, setVideoFailed] = useState(false);

  const videoRef = useRef<HTMLVideoElement>(null);
  const dockingRef = useRef(false);
  const fallbackTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const safetyTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const tweenRef = useRef<gsap.core.Tween | null>(null);

  const clearTimers = useCallback(() => {
    if (fallbackTimer.current) clearTimeout(fallbackTimer.current);
    if (safetyTimer.current) clearTimeout(safetyTimer.current);
    fallbackTimer.current = null;
    safetyTimer.current = null;
  }, []);

  /* 1. Create the host element and decide intro vs. already-docked. */
  useEffect(() => {
    const el = document.createElement("div");
    el.setAttribute("data-intro-video-host", "true");
    setHost(el);

    let seen = false;
    try {
      seen = window.sessionStorage.getItem(SEEN_KEY) === "true";
    } catch {
      seen = false;
    }
    setPhase(seen ? "docked" : "intro");

    return () => {
      clearTimers();
      tweenRef.current?.kill();
      getLenis()?.start();
      el.remove();
    };
  }, [clearTimers]);

  /* 2. Place the host: fullscreen on <body> (intro) or inside the hero slot (docked). */
  useEffect(() => {
    if (!host) return;

    if (phase === "intro") {
      document.body.appendChild(host);
      Object.assign(host.style, {
        position: "fixed",
        top: "0px",
        left: "0px",
        width: "100vw",
        height: "100dvh",
        zIndex: "50",
        background: "#020617", // slate-950
        borderRadius: "0px",
        boxShadow: "none",
        overflow: "hidden",
      });
      // Start (or restart, when Replay was pressed) the clip once from the top, no loop.
      const iv = videoRef.current;
      if (iv) {
        iv.loop = false;
        iv.currentTime = 0;
        void iv.play().catch(() => undefined);
      }
      window.scrollTo(0, 0);
      const lenis = getLenis();
      lenis?.scrollTo(0, { immediate: true });
      lenis?.stop();
    }

    if (phase === "docked") {
      const slot = document.getElementById(slotId);
      if (slot && host.parentElement !== slot) {
        slot.appendChild(host);
      }
      Object.assign(host.style, {
        position: "absolute",
        top: "0px",
        left: "0px",
        width: "100%",
        height: "100%",
        zIndex: "1",
        background: "transparent",
        borderRadius: `${DOCKED_RADIUS_PX}px`,
        overflow: "visible", // floating badges sit outside the frame
      });
      getLenis()?.start();
      // The looping hero clip is always silent; sound is only for the fullscreen intro.
      setMuted(true);
      const v = videoRef.current;
      if (v) {
        v.muted = true;
        v.loop = true;
        void v.play().catch(() => undefined);
      }
    }
  }, [host, phase, slotId]);

  useEffect(() => {
    if (videoRef.current) videoRef.current.muted = muted;
  }, [muted, phase, host]);

  /* 3. Dock: shrink + round + fly into the hero slot while the page scrolls to it. */
  const dock = useCallback(() => {
    if (dockingRef.current || !host) return;
    dockingRef.current = true;
    clearTimers();

    try {
      window.sessionStorage.setItem(SEEN_KEY, "true");
    } catch {
      /* private mode: just replay next load */
    }

    const slot = document.getElementById(slotId);
    const finish = () => {
      setPhase("docked");
    };
    if (!slot) {
      finish();
      return;
    }

    setPhase("docking");

    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const vw = window.innerWidth;
    const vh = window.innerHeight;

    // Freeze the host at its current pixel box so we can interpolate numerically.
    Object.assign(host.style, {
      width: `${vw}px`,
      height: `${vh}px`,
      top: "0px",
      left: "0px",
    });

    // Scroll to the end of the scroll-reveal section (hero fully revealed).
    const hero = document.getElementById(heroId);
    let targetY = 0;
    if (hero) {
      const top = hero.getBoundingClientRect().top + window.scrollY;
      targetY = Math.max(0, top + hero.offsetHeight - vh);
    }
    const lenis = getLenis();
    lenis?.start();
    if (reduce || targetY === 0) {
      lenis?.scrollTo(targetY, { immediate: true });
    } else if (lenis) {
      lenis.scrollTo(targetY, {
        duration: DOCK_SECONDS,
        easing: (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
      });
    } else {
      window.scrollTo(0, targetY);
    }

    // The slot keeps moving (scroll + parallax scale), so re-read its rect every frame.
    const state = { p: 0 };
    tweenRef.current = gsap.to(state, {
      p: 1,
      duration: reduce ? 0.01 : DOCK_SECONDS,
      ease: "power3.inOut",
      onUpdate: () => {
        const r = slot.getBoundingClientRect();
        const p = state.p;
        host.style.top = `${r.top * p}px`;
        host.style.left = `${r.left * p}px`;
        host.style.width = `${vw + (r.width - vw) * p}px`;
        host.style.height = `${vh + (r.height - vh) * p}px`;
        host.style.borderRadius = `${DOCKED_RADIUS_PX * p}px`;
        host.style.boxShadow = `0 ${24 * p}px ${70 * p}px rgba(2,6,23,${0.45 * p})`;
      },
      onComplete: finish,
    });
  }, [host, slotId, heroId, clearTimers]);

  /* 4. Fallback timer: dock after 5 s unless the video actually starts playing. */
  useEffect(() => {
    if (phase !== "intro") return;
    fallbackTimer.current = setTimeout(dock, FALLBACK_MS);
    return () => {
      if (fallbackTimer.current) clearTimeout(fallbackTimer.current);
    };
  }, [phase, dock]);

  /* Entrance for the intro chrome (skip button, wordmark). */
  const chromeRef = useRef<HTMLDivElement>(null);
  useGSAP(
    () => {
      if (phase !== "intro" || !chromeRef.current) return;
      gsap.fromTo(
        chromeRef.current.querySelectorAll("[data-intro-chrome]"),
        { opacity: 0, y: -8 },
        { opacity: 1, y: 0, duration: 0.6, stagger: 0.1, ease: "power2.out", delay: 0.3 }
      );
    },
    { dependencies: [phase, host], scope: chromeRef }
  );

  const handlePlaying = () => {
    if (phase !== "intro") return;
    // Real video is playing: cancel the 5 s fallback and add a safety net for stalls.
    if (fallbackTimer.current) clearTimeout(fallbackTimer.current);
    const duration = videoRef.current?.duration;
    const ms = (Number.isFinite(duration) && duration ? duration : 30) * 1000 + 2500;
    if (safetyTimer.current) clearTimeout(safetyTimer.current);
    safetyTimer.current = setTimeout(dock, ms);
  };

  const handleEnded = () => {
    if (phase === "intro") dock();
  };

  // Replay the whole intro: fullscreen again (with sound, since the click is a user gesture),
  // then it flies back into the hero slot. The intro phase effect restarts the clip.
  const replay = () => {
    if (!videoRef.current || phase !== "docked") return;
    tweenRef.current?.kill();
    clearTimers();
    dockingRef.current = false;
    setVideoFailed(false);
    setMuted(false);
    if (videoRef.current) videoRef.current.muted = false;
    setPhase("intro");
  };

  if (!host || phase === "checking") return null;

  const isIntro = phase === "intro";
  const isDocked = phase === "docked";

  return createPortal(
    <div ref={chromeRef} className="group relative h-full w-full">
      {/* Frame: clips the video; inherits the host's animated corner radius */}
      <div
        className={`absolute inset-0 overflow-hidden bg-slate-950 ${
          isDocked ? "rounded-2xl border border-slate-700/70 shadow-2xl shadow-sky-900/30" : ""
        }`}
        style={isDocked ? undefined : { borderRadius: "inherit" }}
      >
        {!videoFailed ? (
          <video
            ref={videoRef}
            src={src}
            autoPlay
            muted={muted}
            playsInline
            preload="auto"
            onPlaying={handlePlaying}
            onEnded={handleEnded}
            onError={() => setVideoFailed(true)}
            className="h-full w-full object-cover"
          />
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center gap-2 bg-gradient-to-br from-slate-950 via-sky-950 to-emerald-950 text-center">
            <span className="text-3xl font-extrabold tracking-tight text-white sm:text-5xl">
              CtrlPlan
            </span>
            <span className="text-xs font-medium text-sky-300">
              Add your video at /public/intro.mp4
            </span>
          </div>
        )}

        {/* Intro-only chrome */}
        {(isIntro || phase === "docking") && (
          <>
            <div
              data-intro-chrome
              className="pointer-events-none absolute top-5 left-5 text-sm font-bold tracking-tight text-white/90"
            >
              CtrlPlan
            </div>
            {isIntro && (
              <div data-intro-chrome className="absolute top-5 right-5 flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setMuted((m) => !m)}
                  aria-label={muted ? "Unmute video" : "Mute video"}
                  className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-white/25 bg-white/10 text-white backdrop-blur-md transition hover:bg-white/20"
                >
                  {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
                </button>
                <button
                  type="button"
                  onClick={dock}
                  className="inline-flex items-center gap-1.5 rounded-full border border-white/25 bg-white/10 px-4 py-2 text-xs font-semibold text-white backdrop-blur-md transition hover:bg-white/20"
                >
                  Skip Intro <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            )}
          </>
        )}

        {/* Docked controls: Replay / Mute */}
        {isDocked && (
          <div className="absolute bottom-3 left-3 flex items-center gap-1.5 opacity-80 transition-opacity group-hover:opacity-100">
            <button
              type="button"
              onClick={replay}
              aria-label="Replay video"
              title="Replay the intro"
              className="inline-flex h-8 items-center gap-1.5 rounded-full border border-white/20 bg-slate-950/60 px-3 text-[11px] font-semibold text-white backdrop-blur-md transition hover:bg-slate-900/80"
            >
              <RotateCcw className="h-3.5 w-3.5" /> Replay
            </button>
            <button
              type="button"
              onClick={() => setMuted((m) => !m)}
              aria-label={muted ? "Unmute video" : "Mute video"}
              title={muted ? "Unmute" : "Mute"}
              className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-white/20 bg-slate-950/60 text-white backdrop-blur-md transition hover:bg-slate-900/80"
            >
              {muted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
            </button>
          </div>
        )}
      </div>

      {/* Floating live status badges around the docked frame */}
      {isDocked && (
        <>
          <div className="float-badge pointer-events-none absolute -top-3 -left-2 z-10 inline-flex items-center gap-2 rounded-full border border-emerald-300 bg-white px-3 py-1.5 text-[11px] font-semibold text-emerald-800 shadow-lg sm:-left-5 dark:border-emerald-400/40 dark:bg-slate-900 dark:text-emerald-300">
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
            </span>
            <Network className="h-3.5 w-3.5" />
            DAG Engine Active
          </div>
          <div className="float-badge-delay pointer-events-none absolute -right-2 -bottom-3 z-10 inline-flex items-center gap-2 rounded-full border border-sky-300 bg-white px-3 py-1.5 text-[11px] font-semibold text-sky-800 shadow-lg sm:-right-5 dark:border-sky-400/40 dark:bg-slate-900 dark:text-sky-300">
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-sky-400 opacity-75" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-sky-500" />
            </span>
            <ScanSearch className="h-3.5 w-3.5" />
            Zero-PII Vision Audit
          </div>
        </>
      )}
    </div>,
    host
  );
}
