"use client";

import { useRef, useState } from "react";
import { Loader2, Mic, Square } from "lucide-react";
import { useVoiceLanguage } from "@/components/providers/VoiceProvider";
import { useSpeechToText } from "@/lib/voice/useSpeechToText";
import { translateTexts } from "@/lib/voice/translateClient";
import { VoiceLanguageSelect } from "@/components/voice/VoiceLanguageSelect";

interface VoiceDictationProps {
  /** Called with the final text. If `translateTo` is set and differs from the spoken language, it is the translation. */
  onTranscript: (text: string, meta: { original: string; translated: boolean }) => void;
  /** e.g. "English". Omit to deliver exactly what was said. */
  translateTo?: string;
  disabled?: boolean;
  showLanguage?: boolean;
  className?: string;
  /** Send automatically when the speaker pauses, instead of waiting for Stop. */
  singleUtterance?: boolean;
}

/**
 * Language picker + microphone. One button does it all:
 *   idle -> Mic (start)   listening -> Stop (freezes the transcript exactly here)
 *   translating -> Stop (cancels and discards)
 */
export function VoiceDictation({
  onTranscript,
  translateTo,
  disabled,
  showLanguage = true,
  className = "",
  singleUtterance,
}: VoiceDictationProps) {
  const { language } = useVoiceLanguage();
  const [translating, setTranslating] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const handleFinal = async (text: string) => {
    setMessage(null);
    if (!translateTo || language.name === translateTo) {
      onTranscript(text, { original: text, translated: false });
      return;
    }
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    setTranslating(true);
    try {
      const { translations, offline } = await translateTexts([text], translateTo, ctrl.signal);
      if (ctrl.signal.aborted) return;
      if (offline) setMessage(`Translation needs a GEMINI_API_KEY, so your ${language.name} text was used as is.`);
      onTranscript(translations[0] ?? text, { original: text, translated: !offline });
    } catch (err) {
      if (ctrl.signal.aborted || (err instanceof DOMException && err.name === "AbortError")) return;
      setMessage("Could not translate that. Your original words were used instead.");
      onTranscript(text, { original: text, translated: false });
    } finally {
      setTranslating(false);
      abortRef.current = null;
    }
  };

  const stt = useSpeechToText({
    speechLang: language.speech,
    apiLang: language.name,
    onFinal: (t) => void handleFinal(t),
    onError: (m) => setMessage(m),
    singleUtterance,
  });

  const listening = stt.status === "listening";
  const working = stt.status === "transcribing" || translating;
  const active = listening || working;

  const onClick = () => {
    setMessage(null);
    if (listening) stt.stop();
    else if (working) {
      stt.cancel();
      abortRef.current?.abort();
      setTranslating(false);
    } else stt.start();
  };

  const label = listening
    ? "Stop listening"
    : working
      ? "Cancel"
      : stt.supported
        ? `Speak in ${language.name}`
        : "Voice input is not supported in this browser";

  return (
    <div className={`flex flex-wrap items-center gap-2 ${className}`}>
      {showLanguage && <VoiceLanguageSelect />}
      <button
        type="button"
        onClick={onClick}
        disabled={disabled || (!stt.supported && !active)}
        aria-label={label}
        title={label}
        className={`relative inline-flex h-8 items-center gap-1.5 rounded-lg px-3 text-xs font-semibold transition disabled:cursor-not-allowed disabled:opacity-50 ${
          active
            ? "bg-rose-600 text-white shadow-md shadow-rose-500/30 hover:bg-rose-500"
            : "border border-violet-200 bg-white text-violet-700 hover:border-violet-400 hover:bg-violet-50 dark:border-slate-700 dark:bg-slate-900 dark:text-violet-300 dark:hover:bg-slate-800"
        }`}
      >
        {listening && (
          <span className="absolute -inset-0.5 animate-ping rounded-lg bg-rose-500/40" aria-hidden />
        )}
        <span className="relative inline-flex items-center gap-1.5">
          {working ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : listening ? (
            <Square className="h-3.5 w-3.5 fill-current" />
          ) : (
            <Mic className="h-3.5 w-3.5" />
          )}
          {listening ? "Stop" : working ? "Cancel" : "Speak"}
        </span>
      </button>
      {listening && stt.interim && (
        <span className="max-w-[16rem] truncate text-[11px] text-slate-500 italic dark:text-slate-400">
          {stt.interim}
        </span>
      )}
      {message && <span className="w-full text-[11px] text-amber-700 dark:text-amber-300">{message}</span>}
    </div>
  );
}
