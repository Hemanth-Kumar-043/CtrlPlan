"use client";

import { useEffect, useState } from "react";
import { ArrowLeft, Eye, EyeOff, KeyRound, Loader2, Lock, Mail, User, X } from "lucide-react";
import { PROJECT_NAME } from "@/lib/constants";
import { useAuth } from "@/components/providers/AuthProvider";

type View = "signin" | "signup" | "forgot" | "reset";

const inputClass =
  "w-full rounded-xl border border-violet-200 bg-white py-2.5 pr-3 pl-9 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-violet-500 focus:ring-2 focus:ring-violet-300/50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:focus:border-violet-400 dark:focus:ring-violet-500/30";

const labelClass = "mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300";

function PasswordField({
  label,
  value,
  onChange,
  placeholder,
  autoComplete,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder: string;
  autoComplete: string;
}) {
  const [visible, setVisible] = useState(false);
  return (
    <div>
      <label className={labelClass}>{label}</label>
      <div className="relative">
        <Lock className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
        <input
          type={visible ? "text" : "password"}
          required
          minLength={6}
          autoComplete={autoComplete}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          className={`${inputClass} pr-10`}
        />
        <button
          type="button"
          onClick={() => setVisible((v) => !v)}
          aria-label={visible ? "Hide password" : "Show password"}
          aria-pressed={visible}
          className="absolute top-1/2 right-2 -translate-y-1/2 rounded-lg p-1.5 text-slate-400 transition hover:bg-violet-50 hover:text-violet-700 dark:hover:bg-slate-800 dark:hover:text-violet-300"
        >
          {visible ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
        </button>
      </div>
    </div>
  );
}

export function AuthModal() {
  const { isAuthModalOpen, authMode, closeAuthModal, signIn, signUp, resetPassword, updatePassword } =
    useAuth();
  const [view, setView] = useState<View>("signin");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Open on whichever view the opener asked for (Log in / Sign up / password recovery link).
  useEffect(() => {
    if (isAuthModalOpen) {
      setView(authMode);
      setError(null);
      setNotice(null);
      setPassword("");
    }
  }, [isAuthModalOpen, authMode]);

  if (!isAuthModalOpen) return null;

  const go = (next: View) => {
    setView(next);
    setError(null);
    setNotice(null);
    setPassword("");
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setIsSubmitting(true);
    try {
      if (view === "signin") {
        const res = await signIn(email, password);
        if (res.error) setError(res.error);
      } else if (view === "signup") {
        const res = await signUp(name, email, password);
        if (res.error) setError(res.error);
        if (res.notice) setNotice(res.notice);
      } else if (view === "forgot") {
        const res = await resetPassword(email);
        if (res.error) setError(res.error);
        if (res.notice) setNotice(res.notice);
      } else {
        const res = await updatePassword(password);
        if (res.error) setError(res.error);
        else {
          setNotice(res.notice ?? "Password updated.");
          setTimeout(closeAuthModal, 1400);
        }
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const heading: Record<View, string> = {
    signin: `Sign in to ${PROJECT_NAME}`,
    signup: `Create your ${PROJECT_NAME} account`,
    forgot: "Reset your password",
    reset: "Choose a new password",
  };
  const sub: Record<View, string> = {
    signin: "Save your action plans, checklist progress, and drafted letters.",
    signup: "Save your action plans, checklist progress, and drafted letters.",
    forgot: "Enter your email and we will send you a link to set a new password.",
    reset: "Pick a new password for your account.",
  };
  const submitLabel: Record<View, string> = {
    signin: "Sign In",
    signup: "Create Account",
    forgot: "Send Reset Link",
    reset: "Update Password",
  };
  const showTabs = view === "signin" || view === "signup";

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm"
      onClick={() => !isSubmitting && closeAuthModal()}
    >
      <div
        className="relative w-full max-w-md overflow-hidden rounded-2xl border border-violet-200 bg-white p-6 shadow-2xl dark:border-slate-700 dark:bg-slate-900"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="pointer-events-none absolute inset-x-0 top-0 h-1.5 bg-gradient-to-r from-sky-500 via-violet-500 to-fuchsia-500" />

        <div className="mb-5 flex items-start justify-between">
          <div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">{heading[view]}</h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">{sub[view]}</p>
          </div>
          <button
            type="button"
            onClick={closeAuthModal}
            aria-label="Close"
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {showTabs && (
          <div className="mb-5 grid grid-cols-2 rounded-xl bg-violet-50 p-1 dark:bg-slate-950">
            {(["signin", "signup"] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => go(t)}
                className={`rounded-lg py-1.5 text-xs font-semibold transition ${
                  view === t
                    ? "bg-white text-violet-700 shadow-sm dark:bg-slate-800 dark:text-white"
                    : "text-slate-500 hover:text-slate-700 dark:text-slate-400"
                }`}
              >
                {t === "signin" ? "Sign In" : "Create Account"}
              </button>
            ))}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3.5">
          {view === "signup" && (
            <div>
              <label className={labelClass}>Full Name</label>
              <div className="relative">
                <User className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  required
                  autoComplete="name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Rohan Kumar"
                  className={inputClass}
                />
              </div>
            </div>
          )}

          {view !== "reset" && (
            <div>
              <label className={labelClass}>Email Address</label>
              <div className="relative">
                <Mail className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className={inputClass}
                />
              </div>
            </div>
          )}

          {view !== "forgot" && (
            <PasswordField
              label={view === "reset" ? "New Password" : "Password"}
              value={password}
              onChange={setPassword}
              placeholder="Minimum 6 characters"
              autoComplete={view === "signin" ? "current-password" : "new-password"}
            />
          )}

          {view === "signin" && (
            <div className="-mt-1 text-right">
              <button
                type="button"
                onClick={() => go("forgot")}
                className="text-xs font-semibold text-violet-600 hover:underline dark:text-violet-300"
              >
                Forgot password?
              </button>
            </div>
          )}

          {error && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700 dark:border-rose-500/40 dark:bg-rose-500/10 dark:text-rose-200">
              {error}
            </div>
          )}

          {notice && (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-700 dark:border-emerald-500/40 dark:bg-emerald-500/10 dark:text-emerald-200">
              {notice}
            </div>
          )}

          <button
            type="submit"
            disabled={isSubmitting}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-sky-600 to-violet-600 px-4 py-2.5 text-sm font-semibold text-white shadow-md shadow-violet-500/25 transition hover:brightness-110 disabled:opacity-50"
          >
            {isSubmitting ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : view === "forgot" || view === "reset" ? (
              <KeyRound className="h-4 w-4" />
            ) : null}
            {submitLabel[view]}
          </button>

          {view === "forgot" && (
            <button
              type="button"
              onClick={() => go("signin")}
              className="flex w-full items-center justify-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-violet-700 dark:text-slate-400 dark:hover:text-violet-300"
            >
              <ArrowLeft className="h-3.5 w-3.5" /> Back to sign in
            </button>
          )}
        </form>
      </div>
    </div>
  );
}
