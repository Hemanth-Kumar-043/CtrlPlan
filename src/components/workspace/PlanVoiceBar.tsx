"use client";

import { Languages, Loader2, Square, Undo2, Volume2 } from "lucide-react";
import { useVoiceLanguage } from "@/components/providers/VoiceProvider";
import { VoiceLanguageSelect } from "@/components/voice/VoiceLanguageSelect";

interface PlanVoiceBarProps {
  translated: boolean;
  translating: boolean;
  error: string | null;
  speaking: boolean;
  /** true while a step is waiting for translation before it is read aloud */
  preparingSpeech: boolean;
  onTranslate: () => void;
  onShowOriginal: () => void;
  onStopTranslating: () => void;
  onListenNext: () => void;
  onStopSpeaking: () => void;
}

/** Slim toolbar under the workspace header: language, translate, listen, stop. */
export function PlanVoiceBar({
  translated,
  translating,
  error,
  speaking,
  preparingSpeech,
  onTranslate,
  onShowOriginal,
  onStopTranslating,
  onListenNext,
  onStopSpeaking,
}: PlanVoiceBarProps) {
  const { language } = useVoiceLanguage();
  const isEnglish = language.code === "en";
  const busy = translating || preparingSpeech;

  const pill =
    "inline-flex h-8 items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold transition disabled:cursor-not-allowed disabled:opacity-50";
  const soft =
    "border-violet-200 bg-white text-violet-700 hover:border-violet-400 hover:bg-violet-50 dark:border-slate-700 dark:bg-slate-900 dark:text-violet-300 dark:hover:bg-slate-800";
  const stopCls =
    "border-rose-300 bg-rose-600 text-white hover:bg-rose-500 dark:border-rose-400/50";

  return (
    <div className="flex flex-wrap items-center gap-2 border-b border-violet-100 bg-white/60 px-4 py-2 backdrop-blur-md lg:px-6 dark:border-slate-800/80 dark:bg-slate-950/50">
      <VoiceLanguageSelect />

      {translating ? (
        <button type="button" onClick={onStopTranslating} className={`${pill} ${stopCls}`}>
          <Loader2 className="h-3.5 w-3.5 animate-spin" /> Translating… <Square className="h-3 w-3 fill-current" /> Stop
        </button>
      ) : translated ? (
        <button type="button" onClick={onShowOriginal} className={`${pill} ${soft}`}>
          <Undo2 className="h-3.5 w-3.5" /> Show original (now in {language.native})
        </button>
      ) : (
        <button
          type="button"
          onClick={onTranslate}
          disabled={isEnglish}
          title={isEnglish ? "Pick a language to translate this plan" : `Translate this plan into ${language.name}`}
          className={`${pill} ${soft}`}
        >
          <Languages className="h-3.5 w-3.5" /> Translate plan
        </button>
      )}

      {speaking ? (
        <button type="button" onClick={onStopSpeaking} className={`${pill} ${stopCls}`}>
          <Square className="h-3 w-3 fill-current" /> Stop reading
        </button>
      ) : (
        <button type="button" onClick={onListenNext} disabled={busy} className={`${pill} ${soft}`}>
          {preparingSpeech ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Volume2 className="h-3.5 w-3.5" />}
          Listen to next step
        </button>
      )}

      {error && <span className="text-[11px] font-medium text-amber-700 dark:text-amber-300">{error}</span>}
    </div>
  );
}
