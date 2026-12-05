"use client";

import { useEffect, useRef, type ReactNode } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";
import { ChevronDown } from "lucide-react";
import { useTheme } from "@/components/providers/ThemeProvider";
import DotGrid from "@/components/react-bits/DotGrid";

gsap.registerPlugin(ScrollTrigger, useGSAP);

/**
 * Full-screen "CtrlPlan" wordmark. The letters are a window onto the site; as you scroll,
 * they zoom past the camera until the window fills the screen and the real hero is revealed.
 *
 * How: an SVG <mask> punches the letters out of a solid cover. GSAP scales the letters
 * around the stem of the "l" (guaranteed solid), so the hole grows to cover everything.
 */
export function IntroReveal({ children }: { children: ReactNode }) {
  const { theme } = useTheme();
  const root = useRef<HTMLElement>(null);
  const svg = useRef<SVGSVGElement>(null);
  const word = useRef<SVGGElement>(null);
  const firstLine = useRef<SVGTextElement>(null);
  const cover = useRef<SVGGElement>(null);
  const cue = useRef<HTMLDivElement>(null);
  const backdrop = useRef<HTMLDivElement>(null);
  const gradient = useRef<HTMLDivElement>(null);
  const content = useRef<HTMLDivElement>(null);

  // On tall/narrow screens crop the viewBox to the wordmark so it fills the width.
  useEffect(() => {
    const mq = window.matchMedia("(max-aspect-ratio: 4/5)");
    const apply = () =>
      svg.current?.setAttribute("viewBox", mq.matches ? "150 60 700 570" : "0 0 1000 700");
    apply();
    mq.addEventListener("change", apply);
    return () => mq.removeEventListener("change", apply);
  }, []);

  useGSAP(
    () => {
      const mm = gsap.matchMedia();

      mm.add("(prefers-reduced-motion: no-preference)", () => {
        // Centre of the "l" in "Ctrl" (char index 3), in SVG user units.
        const stemCenter = () => {
          try {
            const r = firstLine.current!.getExtentOfChar(3);
            return `${r.x + r.width / 2} ${r.y + r.height * 0.55}`;
          } catch {
            return "500 200";
          }
        };

        const tl = gsap.timeline({
          defaults: { ease: "none" },
          scrollTrigger: {
            trigger: root.current,
            start: "top top",
            end: "bottom bottom",
            scrub: 0.6,
            invalidateOnRefresh: true,
          },
        });

        tl.to(cue.current, { opacity: 0, duration: 0.08 }, 0)
          .to(
            word.current,
            { scale: 45, svgOrigin: stemCenter, ease: "power2.in", duration: 0.8 },
            0
          )
          .fromTo(backdrop.current, { scale: 1.18 }, { scale: 1, duration: 1 }, 0)
          // The gaps between letters zoom too, so dissolve the cover instead of waiting for it to clear.
          .to(cover.current, { opacity: 0, duration: 0.25 }, 0.5)
          .to(gradient.current, { opacity: 0, duration: 0.3 }, 0.65)
          .fromTo(
            content.current,
            { opacity: 0, y: 40 },
            { opacity: 1, y: 0, duration: 0.3, ease: "power2.out" },
            0.7
          );
      });

      mm.add("(prefers-reduced-motion: reduce)", () => {
        gsap.set([cover.current, gradient.current, cue.current], { display: "none" });
        gsap.set(content.current, { opacity: 1 });
      });

      return () => mm.revert();
    },
    { scope: root }
  );

  return (
    <section ref={root} id="top-hero" className="relative h-[300vh] motion-reduce:h-screen">
      <div className="sticky top-0 h-screen overflow-hidden">
        {/* What shows through the letters, then becomes the hero */}
        <div className="absolute inset-0 bg-slate-50 dark:bg-[#050814]" />
        <div ref={backdrop} className="absolute inset-0 will-change-transform">
          <div className="pointer-events-none absolute inset-0 opacity-70">
            <DotGrid
              dotSize={4}
              gap={26}
              baseColor={theme === "dark" ? "#1e293b" : "#cbd5e1"}
              activeColor={theme === "dark" ? "#38bdf8" : "#0284c7"}
              proximity={130}
              opacity={theme === "dark" ? 0.9 : 0.75}
              fade={0.75}
              className="h-full w-full"
            />
          </div>
          <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top,rgba(14,165,233,0.10),transparent_60%)] dark:bg-[radial-gradient(ellipse_at_top,rgba(56,189,248,0.14),transparent_62%)]" />
          <div
            ref={gradient}
            className="absolute inset-0 bg-gradient-to-br from-sky-500 via-cyan-400 to-emerald-400"
          />
          <div
            ref={content}
            className="relative z-10 flex h-full flex-col items-center justify-center px-4 text-center"
          >
            {children}
          </div>
        </div>

        {/* Cover with the letters punched out */}
        <svg
          ref={svg}
          className="pointer-events-none absolute inset-0 z-20 h-full w-full overflow-visible font-sans"
          viewBox="0 0 1000 700"
          preserveAspectRatio="xMidYMid meet"
          role="img"
          aria-label="CtrlPlan"
        >
          <defs>
            <mask
              id="ctrlplan-hole"
              maskUnits="userSpaceOnUse"
              x="-20000"
              y="-20000"
              width="40000"
              height="40000"
            >
              <rect x="-20000" y="-20000" width="40000" height="40000" fill="white" />
              <g ref={word}>
                <text
                  ref={firstLine}
                  x="500"
                  y="327"
                  textAnchor="middle"
                  fontSize="320"
                  fontWeight="900"
                  letterSpacing="-12"
                  fill="black"
                >
                  Ctrl
                </text>
                <text
                  x="500"
                  y="612"
                  textAnchor="middle"
                  fontSize="320"
                  fontWeight="900"
                  letterSpacing="-12"
                  fill="black"
                >
                  Plan
                </text>
              </g>
            </mask>
          </defs>
          <g ref={cover}>
            <rect
              x="-20000"
              y="-20000"
              width="40000"
              height="40000"
              mask="url(#ctrlplan-hole)"
              className="fill-slate-50 dark:fill-[#050814]"
            />
          </g>
        </svg>

        <div
          ref={cue}
          className="absolute bottom-8 left-1/2 z-30 flex -translate-x-1/2 flex-col items-center gap-1 text-[11px] font-semibold tracking-[0.25em] text-slate-500 uppercase dark:text-slate-400"
        >
          Scroll
          <ChevronDown className="h-4 w-4 animate-bounce" />
        </div>
      </div>
    </section>
  );
}
