"use client";

import { useEffect, type ReactNode } from "react";
import Lenis from "lenis";
import gsap from "gsap";

interface SmoothScrollProviderProps {
  children: ReactNode;
}

/**
 * Synchronizes Lenis (autoRaf: false) with gsap.ticker so page scrolling
 * and GSAP animations share a single RAF loop.
 * React Flow canvas wraps itself with `data-lenis-prevent` to keep wheel zoom isolated.
 */
export function SmoothScrollProvider({ children }: SmoothScrollProviderProps) {
  useEffect(() => {
    const lenis = new Lenis({
      autoRaf: false,
      lerp: 0.1,
      smoothWheel: true,
    });

    const onTick = (time: number) => {
      lenis.raf(time * 1000);
    };

    gsap.ticker.add(onTick);
    gsap.ticker.lagSmoothing(0);

    return () => {
      gsap.ticker.remove(onTick);
      lenis.destroy();
    };
  }, []);

  return <>{children}</>;
}
