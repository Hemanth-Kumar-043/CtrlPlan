"use client";

import { useRef, type HTMLAttributes, type ReactNode } from "react";
import {
  motion,
  useMotionTemplate,
  useMotionValue,
  useReducedMotion,
  useSpring,
  useTransform,
} from "motion/react";

type SceneCardProps = Omit<HTMLAttributes<HTMLDivElement>, "onDrag" | "onDragStart" | "onDragEnd" | "onAnimationStart"> & {
  /** Path of an illustrated scene in /public/scenes */
  image: string;
  children: ReactNode;
  /** Max tilt in degrees */
  tilt?: number;
  /** Colour of the cursor-following glow */
  glow?: string;
  /** Extra classes for the inner padded content wrapper */
  contentClassName?: string;
};

/**
 * Card with an illustrated background that reacts to the pointer:
 * the card tilts in 3D, the scene drifts the opposite way (parallax),
 * a coloured glow follows the cursor, and on hover the frosted overlay
 * lifts so more of the artwork shows through.
 */
export function SceneCard({
  image,
  children,
  className = "",
  contentClassName = "p-5",
  tilt = 5,
  glow = "rgba(167,139,250,0.45)",
  ...rest
}: SceneCardProps) {
  const reduce = useReducedMotion();
  const ref = useRef<HTMLDivElement>(null);
  const px = useMotionValue(0);
  const py = useMotionValue(0);
  const sx = useSpring(px, { stiffness: 150, damping: 18 });
  const sy = useSpring(py, { stiffness: 150, damping: 18 });

  const rotateY = useTransform(sx, (v) => v * tilt * 2);
  const rotateX = useTransform(sy, (v) => v * -tilt * 2);
  const bgX = useTransform(sx, (v) => v * -30);
  const bgY = useTransform(sy, (v) => v * -30);
  const gx = useTransform(sx, (v) => `${(v + 0.5) * 100}%`);
  const gy = useTransform(sy, (v) => `${(v + 0.5) * 100}%`);
  const glowBg = useMotionTemplate`radial-gradient(380px circle at ${gx} ${gy}, ${glow}, transparent 62%)`;

  const onMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (reduce || e.pointerType === "touch" || !ref.current) return;
    const r = ref.current.getBoundingClientRect();
    px.set((e.clientX - r.left) / r.width - 0.5);
    py.set((e.clientY - r.top) / r.height - 0.5);
  };
  const onLeave = () => {
    px.set(0);
    py.set(0);
  };

  return (
    <div style={{ perspective: 1200 }} className={className}>
      <motion.div
        ref={ref}
        onPointerMove={onMove}
        onPointerLeave={onLeave}
        style={reduce ? undefined : { rotateX, rotateY, transformStyle: "preserve-3d" }}
        className="group relative h-full overflow-hidden rounded-3xl border border-white/70 shadow-xl shadow-violet-900/10 ring-1 ring-violet-200/60 transition-shadow duration-300 hover:shadow-2xl hover:shadow-violet-500/25 dark:border-slate-700/70 dark:shadow-black/40 dark:ring-white/5 dark:hover:shadow-violet-500/20"
        {...rest}
      >
        {/* Artwork */}
        <motion.div
          aria-hidden
          style={{ backgroundImage: `url(${image})`, x: reduce ? 0 : bgX, y: reduce ? 0 : bgY }}
          className="absolute -inset-[8%] bg-cover bg-center transition-transform duration-700 ease-out group-hover:scale-110"
        />
        {/* Frosted overlay: lifts on hover so more of the scene shows */}
        <div
          aria-hidden
          className="absolute inset-0 bg-white/72 backdrop-blur-[1.5px] transition-all duration-500 group-hover:bg-white/45 group-hover:backdrop-blur-0 dark:bg-slate-950/72 dark:group-hover:bg-slate-950/45"
        />
        {/* Cursor glow */}
        <motion.div
          aria-hidden
          style={{ background: glowBg }}
          className="pointer-events-none absolute inset-0 opacity-0 mix-blend-soft-light transition-opacity duration-300 group-hover:opacity-100"
        />
        <div className={`relative z-10 ${contentClassName}`}>{children}</div>
      </motion.div>
    </div>
  );
}
