"use client";

import { LogIn, LogOut, Moon, Sun } from "lucide-react";
import { useTheme } from "@/components/providers/ThemeProvider";
import { useAuth } from "@/components/providers/AuthProvider";

export function ThemeAndAuthControls() {
  const { theme, toggleTheme } = useTheme();
  const { user, openAuthModal, signOut } = useAuth();

  return (
    <div className="flex items-center gap-2">
      {/* Light / Dark Mode Toggle */}
      <button
        type="button"
        onClick={toggleTheme}
        aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
        title={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
        className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 shadow-xs transition hover:border-slate-300 hover:text-slate-900 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:border-slate-700 dark:hover:text-white"
      >
        {theme === "dark" ? (
          <Sun className="h-4 w-4 text-amber-400" />
        ) : (
          <Moon className="h-4 w-4 text-slate-700" />
        )}
      </button>

      {/* Login / Logout Controls */}
      {user ? (
        <div className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white py-1 pr-1.5 pl-2.5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <span className="flex h-6 w-6 items-center justify-center rounded-full bg-sky-600 text-[11px] font-bold text-white dark:bg-sky-500 dark:text-slate-950">
            {user.name.charAt(0).toUpperCase()}
          </span>
          <span className="hidden max-w-[110px] truncate text-xs font-semibold text-slate-700 sm:inline dark:text-slate-200">
            {user.name}
          </span>
          <button
            type="button"
            onClick={() => void signOut()}
            title="Log out"
            className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-slate-500 transition hover:bg-slate-100 hover:text-rose-600 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-rose-300"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span className="hidden md:inline">Log out</span>
          </button>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => openAuthModal("signin")}
          className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-700 shadow-xs transition hover:border-sky-400 hover:text-sky-700 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 dark:hover:border-sky-500/60 dark:hover:text-sky-300"
        >
          <LogIn className="h-3.5 w-3.5" />
          <span>Sign In</span>
        </button>
      )}
    </div>
  );
}
