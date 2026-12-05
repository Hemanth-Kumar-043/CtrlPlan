"use client";

import { useCallback, useEffect, useRef, useState } from "react";

/**
 * Voice-to-text.
 *  1. Browsers with the Web Speech API (Chrome, Edge, Safari): live dictation, free.
 *  2. Everything else (e.g. Firefox): record with MediaRecorder and transcribe with Gemini
 *     through POST /api/voice/transcribe.
 *
 * stop()   freezes the transcript at exactly what was heard when pressed and delivers it.
 *          Anything the engine would still have added afterwards is dropped.
 * cancel() throws the whole capture away.
 */

interface SRAlternative {
  transcript: string;
}
interface SRResult {
  isFinal: boolean;
  [index: number]: SRAlternative;
}
interface SREvent {
  results: ArrayLike<SRResult>;
}
interface SRInstance {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((e: SREvent) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  start(): void;
  abort(): void;
}
type SRCtor = new () => SRInstance;

function getSR(): SRCtor | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as { SpeechRecognition?: SRCtor; webkitSpeechRecognition?: SRCtor };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

export type SttStatus = "idle" | "listening" | "transcribing";

interface Options {
  speechLang: string;
  apiLang: string;
  onFinal: (text: string) => void;
  onError?: (message: string) => void;
  /** Finish by itself after the speaker pauses (chat). Default is continuous dictation (planner). */
  singleUtterance?: boolean;
}

const MAX_RECORD_MS = 60_000;

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(",")[1] ?? "");
    reader.onerror = () => reject(new Error("Could not read the recording."));
    reader.readAsDataURL(blob);
  });
}

export function useSpeechToText({ speechLang, apiLang, onFinal, onError, singleUtterance }: Options) {
  const [status, setStatus] = useState<SttStatus>("idle");
  const [interim, setInterim] = useState("");
  const [supported, setSupported] = useState(true);

  const onFinalRef = useRef(onFinal);
  const onErrorRef = useRef(onError);
  useEffect(() => {
    onFinalRef.current = onFinal;
    onErrorRef.current = onError;
  });

  const recRef = useRef<SRInstance | null>(null);
  const frozenRef = useRef(false);
  const finalTextRef = useRef("");
  const interimTextRef = useRef("");
  const mediaRef = useRef<{ rec: MediaRecorder; discard: boolean; timer: ReturnType<typeof setTimeout> } | null>(null);
  const fetchAbortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    setSupported(
      Boolean(getSR()) ||
        (typeof MediaRecorder !== "undefined" && Boolean(navigator.mediaDevices?.getUserMedia))
    );
  }, []);

  const deliver = useCallback(() => {
    const text = `${finalTextRef.current} ${interimTextRef.current}`.replace(/\s+/g, " ").trim();
    frozenRef.current = true;
    recRef.current = null;
    setStatus("idle");
    setInterim("");
    if (text) onFinalRef.current(text);
  }, []);

  const startMediaFallback = useCallback(async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const rec = new MediaRecorder(stream);
      const chunks: Blob[] = [];
      rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
      const timer = setTimeout(() => rec.state === "recording" && rec.stop(), MAX_RECORD_MS);
      mediaRef.current = { rec, discard: false, timer };
      rec.onstop = async () => {
        clearTimeout(timer);
        stream.getTracks().forEach((t) => t.stop());
        const discard = mediaRef.current?.discard;
        mediaRef.current = null;
        if (discard || !chunks.length) {
          setStatus("idle");
          return;
        }
        setStatus("transcribing");
        const ctrl = new AbortController();
        fetchAbortRef.current = ctrl;
        try {
          const blob = new Blob(chunks, { type: rec.mimeType || "audio/webm" });
          const audioBase64 = await blobToBase64(blob);
          const res = await fetch("/api/voice/transcribe", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ audioBase64, mimeType: blob.type, language: apiLang }),
            signal: ctrl.signal,
          });
          const data = (await res.json()) as { text?: string; error?: string };
          if (!res.ok) throw new Error(data.error || "Could not transcribe that.");
          setStatus("idle");
          if (data.text?.trim()) onFinalRef.current(data.text.trim());
        } catch (err) {
          setStatus("idle");
          if (err instanceof DOMException && err.name === "AbortError") return;
          onErrorRef.current?.(err instanceof Error ? err.message : "Could not transcribe that.");
        } finally {
          fetchAbortRef.current = null;
        }
      };
      rec.start();
      setStatus("listening");
    } catch {
      setStatus("idle");
      onErrorRef.current?.("Microphone permission was blocked. Allow it in your browser's address bar and try again.");
    }
  }, [apiLang]);

  const start = useCallback(() => {
    if (status !== "idle") return;
    finalTextRef.current = "";
    interimTextRef.current = "";
    frozenRef.current = false;
    setInterim("");

    const SR = getSR();
    if (!SR) {
      void startMediaFallback();
      return;
    }
    const rec = new SR();
    rec.lang = speechLang;
    rec.continuous = !singleUtterance;
    rec.interimResults = true;
    rec.onresult = (e) => {
      if (frozenRef.current) return;
      let fin = "";
      let itm = "";
      for (let i = 0; i < e.results.length; i++) {
        const r = e.results[i];
        if (r.isFinal) fin += r[0].transcript;
        else itm += r[0].transcript;
      }
      finalTextRef.current = fin;
      interimTextRef.current = itm;
      setInterim(itm);
    };
    rec.onerror = (e) => {
      if (frozenRef.current) return;
      if (e.error === "no-speech" || e.error === "aborted") return;
      frozenRef.current = true;
      recRef.current = null;
      setStatus("idle");
      setInterim("");
      onErrorRef.current?.(
        e.error === "not-allowed" || e.error === "service-not-allowed"
          ? "Microphone permission was blocked. Allow it in your browser's address bar and try again."
          : `Voice input stopped (${e.error}). Please try again.`
      );
    };
    // The engine ended on its own (long silence): keep what was heard.
    rec.onend = () => {
      if (!frozenRef.current) deliver();
    };
    recRef.current = rec;
    setStatus("listening");
    try {
      rec.start();
    } catch {
      recRef.current = null;
      setStatus("idle");
    }
  }, [status, speechLang, singleUtterance, startMediaFallback, deliver]);

  /** Stop exactly here and keep what was heard so far. */
  const stop = useCallback(() => {
    if (recRef.current) {
      const rec = recRef.current;
      // Snapshot first, then abort so late engine results cannot extend the text.
      const text = `${finalTextRef.current} ${interimTextRef.current}`.replace(/\s+/g, " ").trim();
      frozenRef.current = true;
      recRef.current = null;
      try {
        rec.abort();
      } catch {
        /* already stopped */
      }
      setStatus("idle");
      setInterim("");
      if (text) onFinalRef.current(text);
      return;
    }
    if (mediaRef.current?.rec.state === "recording") mediaRef.current.rec.stop();
  }, []);

  /** Stop and discard everything, including an in-flight transcription. */
  const cancel = useCallback(() => {
    frozenRef.current = true;
    if (recRef.current) {
      try {
        recRef.current.abort();
      } catch {
        /* already stopped */
      }
      recRef.current = null;
    }
    if (mediaRef.current) {
      mediaRef.current.discard = true;
      if (mediaRef.current.rec.state === "recording") mediaRef.current.rec.stop();
    }
    fetchAbortRef.current?.abort();
    setStatus("idle");
    setInterim("");
  }, []);

  useEffect(() => () => cancel(), [cancel]);

  return { status, interim, supported, start, stop, cancel };
}
