"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { DEFAULT_LANGUAGE, findLanguage, type VoiceLanguage } from "@/lib/voice/languages";

const KEY = "ctrlplan_voice_lang";

interface VoiceCtx {
  language: VoiceLanguage;
  setLanguage: (code: string) => void;
}

const Ctx = createContext<VoiceCtx>({ language: DEFAULT_LANGUAGE, setLanguage: () => undefined });

/** One shared language for voice input, translation and read-aloud across the whole app. */
export function VoiceProvider({ children }: { children: React.ReactNode }) {
  const [language, setLang] = useState<VoiceLanguage>(DEFAULT_LANGUAGE);

  useEffect(() => {
    try {
      setLang(findLanguage(window.localStorage.getItem(KEY)));
    } catch {
      /* storage unavailable */
    }
  }, []);

  const setLanguage = useCallback((code: string) => {
    setLang(findLanguage(code));
    try {
      window.localStorage.setItem(KEY, code);
    } catch {
      /* storage unavailable */
    }
  }, []);

  const value = useMemo(() => ({ language, setLanguage }), [language, setLanguage]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export const useVoiceLanguage = () => useContext(Ctx);
