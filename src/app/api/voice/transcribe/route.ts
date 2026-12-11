import { NextResponse } from "next/server";
import { GEMINI_MODEL, getGeminiClient, isGeminiConfigured } from "@/lib/gemini/client";
import { isSupportedLanguageName } from "@/lib/voice/languages";

// ~60 s of compressed speech is well under this.
const MAX_BASE64_CHARS = 6_000_000;

export const maxDuration = 60;

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as { audioBase64?: unknown; mimeType?: unknown; language?: unknown };
    const audio = typeof body.audioBase64 === "string" ? body.audioBase64 : "";
    const mimeType = typeof body.mimeType === "string" ? body.mimeType.split(";")[0] : "";
    const language = typeof body.language === "string" ? body.language : "";

    if (!audio || !mimeType.startsWith("audio/")) {
      return NextResponse.json({ error: "No audio received." }, { status: 400 });
    }
    if (audio.length > MAX_BASE64_CHARS) {
      return NextResponse.json({ error: "That recording is too long. Keep it under a minute." }, { status: 413 });
    }
    if (!isSupportedLanguageName(language)) {
      return NextResponse.json({ error: "Unsupported language." }, { status: 400 });
    }
    if (!isGeminiConfigured()) {
      return NextResponse.json(
        { error: "Voice transcription needs a GEMINI_API_KEY. Try Chrome, Edge or Safari, which transcribe on-device." },
        { status: 503 }
      );
    }

    const ai = getGeminiClient();
    const result = await ai.models.generateContent({
      model: GEMINI_MODEL,
      contents: [
        {
          role: "user",
          parts: [
            { inlineData: { mimeType, data: audio } },
            {
              text: `Transcribe the speech in this audio exactly as spoken. The speaker is most likely using ${language}. Output only the transcript text in the language spoken, with no commentary. If there is no speech, output nothing.`,
            },
          ],
        },
      ],
      config: { temperature: 0, abortSignal: req.signal },
    });

    if (req.signal.aborted) return new NextResponse(null, { status: 499 });
    return NextResponse.json({ text: result.text?.trim() ?? "" });
  } catch (error) {
    if (req.signal.aborted) return new NextResponse(null, { status: 499 });
    console.error("[API /api/voice/transcribe] Error:", error);
    return NextResponse.json({ error: "Transcription is unavailable right now. Please try again." }, { status: 500 });
  }
}
