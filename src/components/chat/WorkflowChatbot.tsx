"use client";

import { useEffect, useRef, useState } from "react";
import { Bot, Loader2, MessageCircle, Send, Square, Volume2, VolumeX, X } from "lucide-react";
import type { WorkflowData } from "@/types/graph";
import { useVoiceLanguage } from "@/components/providers/VoiceProvider";
import { VoiceDictation } from "@/components/voice/VoiceDictation";
import { VoiceLanguageSelect } from "@/components/voice/VoiceLanguageSelect";
import { SpeakButton } from "@/components/voice/SpeakButton";
import { speak, stopSpeaking, useSpeaking } from "@/lib/voice/speech";

interface Msg {
  role: "user" | "assistant";
  text: string;
  /** "notice" lines (stopped, no voice installed) are shown but never sent to the model. */
  kind?: "notice";
}

const SUGGESTIONS = ["What should I do first?", "Which documents do I need?", "Why is a step locked?"];

export function WorkflowChatbot({ workflow }: { workflow: WorkflowData }) {
  const { language } = useVoiceLanguage();
  const speaking = useSpeaking();
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [readAloud, setReadAloud] = useState(false);
  const [speakingIdx, setSpeakingIdx] = useState<number | null>(null);
  const [messages, setMessages] = useState<Msg[]>([
    {
      role: "assistant",
      text: "Hi! Ask me anything about this plan: what to do next, which documents you need, or why a step is locked. You can type, or tap Speak and ask in your own language.",
    },
  ]);
  const endRef = useRef<HTMLDivElement>(null);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages, open, busy]);

  // Closing the panel or leaving the page must stop everything.
  useEffect(
    () => () => {
      abortRef.current?.abort();
      stopSpeaking();
    },
    []
  );

  const notice = (text: string) => setMessages((m) => [...m, { role: "assistant", text, kind: "notice" }]);

  const speakText = (text: string, idx: number | null) => {
    const result = speak(text, language.speech, () => setSpeakingIdx(null));
    if (result === "ok") setSpeakingIdx(idx);
    else if (result === "no-voice")
      notice(`No ${language.name} voice is installed on this device, so I can't read this aloud. Add one in your system's speech settings.`);
    else notice("Reading aloud isn't supported in this browser.");
  };

  /** Stop everything right now: the request, and any speech. Nothing further is added. */
  const stopAll = () => {
    const wasBusy = Boolean(abortRef.current);
    abortRef.current?.abort();
    abortRef.current = null;
    stopSpeaking();
    setSpeakingIdx(null);
    if (wasBusy) {
      setBusy(false);
      notice("Stopped.");
    }
  };

  const send = async (text: string, viaVoice = false) => {
    const message = text.trim();
    if (!message || busy) return;
    stopSpeaking();
    setSpeakingIdx(null);
    const history = messages.filter((m, i) => i > 0 && m.kind !== "notice");
    setMessages((m) => [...m, { role: "user", text: message }]);
    setInput("");
    setBusy(true);
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        signal: ctrl.signal,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message,
          history,
          language: language.name,
          workflow: {
            title: workflow.title,
            nodes: workflow.nodes.map((n) => ({
              label: n.label,
              status: n.status,
              category: n.category,
              requiredDocs: n.requiredDocs,
              blockerReason: n.blockerReason,
            })),
          },
        }),
      });
      const data = (await res.json()) as { reply?: string; error?: string };
      if (ctrl.signal.aborted) return;
      if (!res.ok || !data.reply) throw new Error(data.error || "No reply.");
      const reply = data.reply;
      // user message sits at messages.length, the reply right after it
      const replyIdx = messages.length + 1;
      setMessages((m) => [...m, { role: "assistant", text: reply }]);
      if (viaVoice || readAloud) speakText(reply, replyIdx);
    } catch (err) {
      if (ctrl.signal.aborted || (err instanceof DOMException && err.name === "AbortError")) return;
      setMessages((m) => [
        ...m,
        { role: "assistant", text: err instanceof Error ? err.message : "Something went wrong.", kind: "notice" },
      ]);
    } finally {
      if (abortRef.current === ctrl) {
        abortRef.current = null;
        setBusy(false);
      }
    }
  };

  return (
    <>
      {!open && (
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label="Open plan assistant"
          className="fixed right-5 bottom-5 z-30 inline-flex h-12 items-center gap-2 rounded-full bg-gradient-to-r from-sky-600 to-violet-600 px-4 text-sm font-semibold text-white shadow-xl shadow-violet-500/30 transition hover:-translate-y-0.5 hover:brightness-110"
        >
          <MessageCircle className="h-5 w-5" />
          <span className="hidden sm:inline">Ask about this plan</span>
        </button>
      )}

      {open && (
        <div className="fixed right-5 bottom-5 z-40 flex h-[min(34rem,calc(100vh-6rem))] w-[min(23rem,calc(100vw-2.5rem))] flex-col overflow-hidden rounded-2xl border border-violet-200 bg-white shadow-2xl dark:border-slate-700 dark:bg-slate-900">
          <div className="flex items-center justify-between gap-2 border-b border-violet-100 bg-violet-50 px-3 py-2.5 dark:border-slate-800 dark:bg-slate-950">
            <div className="flex items-center gap-2 text-sm font-bold whitespace-nowrap text-slate-900 dark:text-white">
              <Bot className="h-4 w-4 text-violet-600 dark:text-violet-300" /> Plan Assistant
            </div>
            <div className="flex items-center gap-1.5">
              <VoiceLanguageSelect className="w-[7.5rem]" />
              <button
                type="button"
                onClick={() => {
                  if (readAloud) stopSpeaking();
                  setReadAloud((v) => !v);
                }}
                aria-pressed={readAloud}
                aria-label={readAloud ? "Turn off read-aloud" : "Read replies aloud"}
                title={readAloud ? "Read-aloud is on" : "Read replies aloud"}
                className={`rounded-lg p-1.5 transition ${
                  readAloud
                    ? "bg-violet-600 text-white"
                    : "text-slate-500 hover:bg-violet-100 dark:text-slate-400 dark:hover:bg-slate-800"
                }`}
              >
                {readAloud ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
              </button>
              <button
                type="button"
                onClick={() => {
                  stopAll();
                  setOpen(false);
                }}
                aria-label="Close assistant"
                className="rounded-lg p-1.5 text-slate-500 hover:bg-violet-100 dark:text-slate-400 dark:hover:bg-slate-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div data-lenis-prevent className="flex-1 space-y-3 overflow-y-auto px-4 py-3">
            {messages.map((m, i) =>
              m.kind === "notice" ? (
                <p key={i} className="text-center text-[11px] text-slate-500 italic dark:text-slate-400">
                  {m.text}
                </p>
              ) : (
                <div key={i} className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}>
                  <div className="max-w-[88%]">
                    <div
                      className={`rounded-2xl px-3.5 py-2 text-[13px] leading-relaxed whitespace-pre-wrap ${
                        m.role === "user"
                          ? "bg-gradient-to-r from-sky-600 to-violet-600 text-white"
                          : "bg-violet-50 text-slate-800 dark:bg-slate-800 dark:text-slate-100"
                      }`}
                    >
                      {m.text}
                    </div>
                    {m.role === "assistant" && i > 0 && (
                      <SpeakButton
                        className="mt-1"
                        speaking={speaking && speakingIdx === i}
                        onClick={() => (speaking && speakingIdx === i ? (stopSpeaking(), setSpeakingIdx(null)) : speakText(m.text, i))}
                      />
                    )}
                  </div>
                </div>
              )
            )}
            {busy && (
              <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                <Loader2 className="h-3.5 w-3.5 animate-spin" /> Thinking…
              </div>
            )}
            {messages.length === 1 && (
              <div className="flex flex-wrap gap-1.5 pt-1">
                {SUGGESTIONS.map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => void send(s)}
                    className="rounded-full border border-violet-200 bg-white px-3 py-1 text-[11px] font-semibold text-slate-700 hover:border-violet-400 hover:text-violet-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                  >
                    {s}
                  </button>
                ))}
              </div>
            )}
            <div ref={endRef} />
          </div>

          {(busy || speaking) && (
            <div className="flex items-center justify-between border-t border-rose-100 bg-rose-50 px-3 py-1.5 dark:border-rose-500/20 dark:bg-rose-500/10">
              <span className="text-[11px] font-medium text-rose-700 dark:text-rose-200">
                {busy ? "Working on your answer…" : "Reading aloud…"}
              </span>
              <button
                type="button"
                onClick={stopAll}
                className="inline-flex items-center gap-1.5 rounded-lg bg-rose-600 px-2.5 py-1 text-[11px] font-semibold text-white transition hover:bg-rose-500"
              >
                <Square className="h-3 w-3 fill-current" /> Stop
              </button>
            </div>
          )}

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void send(input);
            }}
            className="flex items-center gap-2 border-t border-violet-100 p-3 dark:border-slate-800"
          >
            <VoiceDictation
              showLanguage={false}
              singleUtterance
              disabled={busy}
              onTranscript={(text) => void send(text, true)}
            />
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask a question…"
              maxLength={1000}
              className="min-w-0 flex-1 rounded-xl border border-violet-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none placeholder:text-slate-400 focus:border-violet-500 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
            <button
              type="submit"
              disabled={!input.trim() || busy}
              aria-label="Send"
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-r from-sky-600 to-violet-600 text-white transition hover:brightness-110 disabled:opacity-50"
            >
              <Send className="h-4 w-4" />
            </button>
          </form>
        </div>
      )}
    </>
  );
}
