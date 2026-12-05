"use client";

import { useSyncExternalStore } from "react";

/**
 * Text-to-speech through the browser's speechSynthesis (free, on-device voices).
 * stopSpeaking() cancels immediately: nothing else is spoken afterwards.
 */

let speaking = false;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

function setSpeaking(next: boolean) {
  if (speaking !== next) {
    speaking = next;
    emit();
  }
}

export function ttsSupported(): boolean {
  return typeof window !== "undefined" && "speechSynthesis" in window;
}

function pickVoice(lang: string): SpeechSynthesisVoice | null {
  const voices = window.speechSynthesis.getVoices();
  const base = lang.split("-")[0].toLowerCase();
  return (
    voices.find((v) => v.lang.toLowerCase() === lang.toLowerCase()) ??
    voices.find((v) => v.lang.toLowerCase().startsWith(base)) ??
    null
  );
}

export type SpeakResult = "ok" | "no-voice" | "unsupported";

export function speak(text: string, lang: string, onEnd?: () => void): SpeakResult {
  if (!ttsSupported()) return "unsupported";
  const synth = window.speechSynthesis;
  synth.cancel();
  const clean = text.replace(/\s+/g, " ").trim();
  if (!clean) return "ok";

  const voice = pickVoice(lang);
  // Reading Kannada/Tamil/etc. with an English voice is unintelligible, so refuse.
  if (!voice && !lang.toLowerCase().startsWith("en")) return "no-voice";

  const utter = new SpeechSynthesisUtterance(clean);
  utter.lang = lang;
  if (voice) utter.voice = voice;
  utter.rate = 0.95;
  utter.onstart = () => setSpeaking(true);
  const done = () => {
    setSpeaking(false);
    onEnd?.();
  };
  utter.onend = done;
  utter.onerror = done;
  setSpeaking(true);
  synth.speak(utter);
  return "ok";
}

export function stopSpeaking() {
  if (!ttsSupported()) return;
  window.speechSynthesis.cancel();
  setSpeaking(false);
}

export function useSpeaking(): boolean {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    () => speaking,
    () => false
  );
}
