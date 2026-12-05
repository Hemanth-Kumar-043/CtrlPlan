import { NextResponse } from "next/server";
import { PROJECT_NAME } from "@/lib/constants";
import { GEMINI_MODEL, getGeminiClient, isGeminiConfigured } from "@/lib/gemini/client";

interface ChatTurn {
  role: "user" | "assistant";
  text: string;
}

interface ChatRequest {
  message: string;
  /** Language the user speaks/reads, e.g. "Kannada". Reply is written in it. */
  language?: string;
  history?: ChatTurn[];
  workflow?: {
    title: string;
    nodes: {
      label: string;
      status: string;
      category: string;
      requiredDocs: string[];
      blockerReason?: string;
    }[];
  };
}

function offlineReply(body: ChatRequest): string {
  const nodes = body.workflow?.nodes ?? [];
  const ready = nodes.filter((n) => n.status === "ready");
  const blocked = nodes.filter((n) => n.status === "blocked");
  if (blocked.length) {
    return `Right now "${blocked[0].label}" needs a fix${
      blocked[0].blockerReason ? ` (${blocked[0].blockerReason})` : ""
    }. Use "Report a problem" on that step and ${PROJECT_NAME} will add a backup route.`;
  }
  if (ready.length) {
    const first = ready[0];
    return `Your next step is "${first.label}" (${first.category}). You'll need: ${
      first.requiredDocs.join(", ") || "no special documents"
    }. Mark it done to unlock what comes after.\n\n(Live AI answers are off because no GEMINI_API_KEY is configured.)`;
  }
  return "All steps are complete or waiting on prerequisites. Finish a ready step to unlock the next one.";
}

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as ChatRequest;
    const message = (body.message || "").trim();
    if (!message) {
      return NextResponse.json({ error: "Message is required." }, { status: 400 });
    }
    if (message.length > 1000) {
      return NextResponse.json({ error: "Please keep questions under 1,000 characters." }, { status: 400 });
    }

    if (!isGeminiConfigured()) {
      return NextResponse.json({ reply: offlineReply(body), source: "offline" });
    }

    const planContext = body.workflow
      ? `Plan: ${body.workflow.title}\n` +
        body.workflow.nodes
          .map(
            (n) =>
              `- [${n.status}] ${n.label} (${n.category}); docs: ${n.requiredDocs.join(", ") || "none"}${
                n.blockerReason ? `; blocker: ${n.blockerReason}` : ""
              }`
          )
          .join("\n")
      : "No plan context.";

    const system = `You are the ${PROJECT_NAME} assistant, embedded in a user's step-by-step Indian civic/paperwork action plan.
Answer ONLY questions about this plan, its steps, required documents, and Indian government/insurance/banking paperwork it involves.
Be concise (under 120 words), practical and friendly. Never claim to submit anything for the user. If unsure about a fee, deadline or rule, say it needs verification with the official office.
If the question is unrelated, politely steer back to the plan.
${body.language && body.language !== "English" ? `Reply ONLY in ${body.language} (the user may also write in it). Keep official document names in English in brackets.` : ""}

${planContext}`;

    const history = (body.history ?? []).slice(-8);
    const contents = [
      ...history.map((t) => ({
        role: t.role === "assistant" ? "model" : "user",
        parts: [{ text: t.text }],
      })),
      { role: "user", parts: [{ text: message }] },
    ];

    const ai = getGeminiClient();
    const result = await ai.models.generateContent({
      model: GEMINI_MODEL,
      contents,
      config: { systemInstruction: system, temperature: 0.3, abortSignal: req.signal },
    });
    if (req.signal.aborted) return new NextResponse(null, { status: 499 });

    const reply = result.text?.trim();
    if (!reply) throw new Error("Empty response from Gemini.");
    return NextResponse.json({ reply, source: "gemini" });
  } catch (error) {
    if (req.signal.aborted) return new NextResponse(null, { status: 499 });
    console.error("[API /api/chat] Error:", error);
    return NextResponse.json(
      { error: "The assistant is unavailable right now. Please try again in a moment." },
      { status: 500 }
    );
  }
}
