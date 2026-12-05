"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { GraphNode } from "@/types/graph";
import { useVoiceLanguage } from "@/components/providers/VoiceProvider";
import { translateTexts } from "@/lib/voice/translateClient";
import { collectStrings, translateNode, type Dict } from "@/lib/voice/planText";

const EMPTY: Dict = {};

/**
 * Shows the plan in the selected language. Translation is on demand, cached per
 * language, and only requests strings it does not already have (so a new recovery
 * step costs one tiny request). Stop cancels the request and turns the view back to original.
 */
export function usePlanTranslation(title: string, nodes: GraphNode[]) {
  const { language } = useVoiceLanguage();
  const [dicts, setDicts] = useState<Record<string, Dict>>({});
  const [enabled, setEnabled] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const active = enabled && language.code !== "en";
  const dict = dicts[language.code] ?? EMPTY;

  const missing = useMemo(
    () => (active ? collectStrings(title, nodes).filter((s) => !(s in dict)) : []),
    [active, title, nodes, dict]
  );
  const missingKey = missing.join("\u0000");

  useEffect(() => {
    if (!active || !missing.length) {
      setLoading(false);
      return;
    }
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    const code = language.code;
    setLoading(true);
    setError(null);
    translateTexts(missing, language.name, ctrl.signal)
      .then(({ translations, offline }) => {
        if (ctrl.signal.aborted) return;
        if (offline) {
          setError("Translation needs a GEMINI_API_KEY on the server.");
          setEnabled(false);
          return;
        }
        const add: Dict = {};
        missing.forEach((s, i) => (add[s] = translations[i] ?? s));
        setDicts((prev) => ({ ...prev, [code]: { ...prev[code], ...add } }));
      })
      .catch((err) => {
        if (ctrl.signal.aborted || (err instanceof DOMException && err.name === "AbortError")) return;
        setError(err instanceof Error ? err.message : "Translation failed.");
        setEnabled(false);
      })
      .finally(() => {
        if (abortRef.current === ctrl) setLoading(false);
      });
    return () => ctrl.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, missingKey, language.code]);

  const displayNodes = useMemo(
    () => (active ? nodes.map((n) => translateNode(n, dict)) : nodes),
    [active, nodes, dict]
  );
  const displayTitle = active ? (dict[title.trim()] ?? title) : title;

  const enable = useCallback(() => {
    setError(null);
    setEnabled(true);
  }, []);
  const disable = useCallback(() => setEnabled(false), []);
  /** Cancel an in-flight translation right now and go back to the original text. */
  const stop = useCallback(() => {
    abortRef.current?.abort();
    setLoading(false);
    setEnabled(false);
  }, []);

  return {
    active,
    loading,
    error,
    /** true when every string for the current language is translated */
    ready: language.code === "en" || (active && !loading && missing.length === 0),
    displayNodes,
    displayTitle,
    enable,
    disable,
    stop,
  };
}
