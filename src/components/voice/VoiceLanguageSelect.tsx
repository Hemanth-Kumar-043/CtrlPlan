"use client";

import { Globe } from "lucide-react";
import { VOICE_LANGUAGES } from "@/lib/voice/languages";
import { useVoiceLanguage } from "@/components/providers/VoiceProvider";

export function VoiceLanguageSelect({ className = "" }: { className?: string }) {
  const { language, setLanguage } = useVoiceLanguage();
  return (
    <label
      className={`relative inline-flex items-center ${className}`}
      title="Language for voice input, translation and read-aloud"
    >
      <Globe className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-violet-600 dark:text-violet-300" />
      <span className="sr-only">Language</span>
      <select
        value={language.code}
        onChange={(e) => setLanguage(e.target.value)}
        className="h-8 w-full cursor-pointer appearance-none rounded-lg border border-violet-200 bg-white py-0 pr-7 pl-8 text-xs font-semibold text-slate-800 outline-none transition hover:border-violet-400 focus:border-violet-500 focus:ring-2 focus:ring-violet-300/40 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 [&>option]:bg-white [&>option]:text-slate-900 dark:[&>option]:bg-slate-900 dark:[&>option]:text-slate-100"
      >
        {VOICE_LANGUAGES.map((l) => (
          <option key={l.code} value={l.code}>
            {l.native}
            {l.code !== "en" ? ` (${l.name})` : ""}
          </option>
        ))}
      </select>
      <span className="pointer-events-none absolute right-2.5 text-[9px] text-slate-400">▾</span>
    </label>
  );
}
