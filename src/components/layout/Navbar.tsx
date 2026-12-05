"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Compass, Menu, X } from "lucide-react";
import { PROJECT_NAME } from "@/lib/constants";
import { useAuth } from "@/components/providers/AuthProvider";
import { ThemeAndAuthControls } from "@/components/layout/ThemeAndAuthControls";

const GUEST_LINKS = [
  { label: "How It Works", href: "#story" },
  { label: "Live Capabilities", href: "#capabilities" },
  { label: "Privacy & Security", href: "#privacy" },
];

const MEMBER_LINKS = [
  { label: "Dashboard", href: "/" },
  { label: "New Plan", href: "/#new-plan" },
];

const linkClass =
  "rounded-lg px-3 py-1.5 text-sm font-semibold text-slate-600 transition hover:bg-slate-100 hover:text-sky-700 dark:text-slate-300 dark:hover:bg-slate-800/70 dark:hover:text-sky-300";

/**
 * Persistent top navigation. Hidden on /workspace/* where the workspace header
 * (which re-uses the same ThemeAndAuthControls) takes over.
 */
export function Navbar() {
  const pathname = usePathname();
  const { user } = useAuth();
  const [open, setOpen] = useState(false);

  if (pathname?.startsWith("/workspace")) return null;

  const links = user ? MEMBER_LINKS : GUEST_LINKS;

  return (
    <header className="fixed inset-x-0 top-0 z-40 border-b border-violet-200/70 bg-white/70 backdrop-blur-xl dark:border-slate-800/70 dark:bg-[#050814]/75">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <Link href="/" className="flex items-center gap-2.5" aria-label={`${PROJECT_NAME} home`}>
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-sky-600 text-white shadow-sm dark:border dark:border-sky-400/40 dark:bg-sky-500/15 dark:text-sky-300">
            <Compass className="h-5 w-5" />
          </span>
          <span className="text-base font-bold tracking-tight text-slate-900 dark:text-white">
            {PROJECT_NAME}
          </span>
        </Link>

        <nav className="hidden items-center gap-1 md:flex" aria-label="Primary">
          {links.map((l) =>
            l.href.startsWith("#") ? (
              <a key={l.href} href={l.href} className={linkClass}>
                {l.label}
              </a>
            ) : (
              <Link key={l.href} href={l.href} className={linkClass}>
                {l.label}
              </Link>
            )
          )}
        </nav>

        <div className="flex items-center gap-2">
          <ThemeAndAuthControls />
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            aria-label="Toggle menu"
            className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 md:hidden dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200"
          >
            {open ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {open && (
        <nav
          className="flex flex-col gap-1 border-t border-slate-200/80 px-4 py-3 md:hidden dark:border-slate-800/70"
          aria-label="Mobile"
        >
          {links.map((l) => (
            <a key={l.href} href={l.href} onClick={() => setOpen(false)} className={linkClass}>
              {l.label}
            </a>
          ))}
        </nav>
      )}
    </header>
  );
}
