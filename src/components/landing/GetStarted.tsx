"use client";

import { useState } from "react";
import { motion } from "motion/react";
import { ArrowDown, LogIn, Mail } from "lucide-react";
import { useAuth } from "@/components/providers/AuthProvider";
import { GoogleIcon } from "@/components/auth/GoogleIcon";
import { PROJECT_NAME } from "@/lib/constants";

export function GetStarted() {
  const { user, isLoading, openAuthModal, signInWithGoogle } = useAuth();
  const [error, setError] = useState<string | null>(null);

  if (isLoading) return null;

  // Already signed in: skip the pitch and point at the planner.
  if (user) {
    return (
      <section id="get-started" className="border-t border-slate-200/80 bg-slate-50 py-14 text-center dark:border-slate-800/70 dark:bg-[#050814]">
        <p className="text-lg font-semibold text-slate-800 dark:text-slate-100">
          Welcome back, {user.name.split(" ")[0]}.
        </p>
        <a
          href="#planner"
          className="mt-4 inline-flex items-center gap-2 rounded-xl bg-sky-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-sky-500 dark:bg-sky-500 dark:text-slate-950"
        >
          Start a new plan <ArrowDown className="h-4 w-4" />
        </a>
      </section>
    );
  }

  const handleGoogle = async () => {
    setError(null);
    const res = await signInWithGoogle();
    if (res.error) setError(res.error);
  };

  return (
    <section
      id="get-started"
      className="relative scroll-mt-16 overflow-hidden border-t border-slate-200/80 bg-slate-50 py-24 lg:py-32 dark:border-slate-800/70 dark:bg-[#050814]"
    >
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(14,165,233,0.14),transparent_65%)] dark:bg-[radial-gradient(ellipse_at_center,rgba(56,189,248,0.18),transparent_65%)]" />

      <motion.div
        initial={{ opacity: 0, y: 36 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, margin: "-15%" }}
        transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
        className="relative mx-auto max-w-xl px-4 text-center sm:px-6"
      >
        <h2 className="text-3xl font-extrabold tracking-tight text-slate-900 sm:text-5xl dark:text-white">
          Your first plan takes two minutes.
        </h2>
        <p className="mt-4 text-base text-slate-600 sm:text-lg dark:text-slate-300">
          Create a free {PROJECT_NAME} account to save your plans, progress and drafted letters.
        </p>

        <div className="mx-auto mt-9 flex max-w-sm flex-col gap-3">
          <button
            type="button"
            onClick={() => void handleGoogle()}
            className="flex items-center justify-center gap-2.5 rounded-xl border border-slate-200 bg-white px-5 py-3 text-sm font-semibold text-slate-800 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
          >
            <GoogleIcon className="h-4 w-4" />
            Continue with Google
          </button>
          <button
            type="button"
            onClick={() => openAuthModal("signup")}
            className="flex items-center justify-center gap-2.5 rounded-xl bg-sky-600 px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:-translate-y-0.5 hover:bg-sky-500 dark:bg-sky-500 dark:text-slate-950 dark:hover:bg-sky-400"
          >
            <Mail className="h-4 w-4" />
            Sign up with email
          </button>
          <button
            type="button"
            onClick={() => openAuthModal("signin")}
            className="flex items-center justify-center gap-2.5 rounded-xl px-5 py-3 text-sm font-semibold text-slate-700 transition hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800/70"
          >
            <LogIn className="h-4 w-4" />
            I already have an account
          </button>
        </div>

        {error && (
          <p className="mt-3 text-xs font-medium text-rose-600 dark:text-rose-400">{error}</p>
        )}

        <a
          href="#planner"
          className="mt-8 inline-flex items-center gap-1.5 text-sm font-semibold text-sky-600 hover:underline dark:text-sky-300"
        >
          or try a sample plan first, no account needed <ArrowDown className="h-4 w-4" />
        </a>
      </motion.div>
    </section>
  );
}
