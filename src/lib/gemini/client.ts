import { GoogleGenAI } from "@google/genai";

let aiClient: GoogleGenAI | null = null;

export const GEMINI_MODEL = "gemini-3.5-flash-lite";

export function isGeminiConfigured(): boolean {
  return Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY.trim().length > 0);
}

/**
 * Server-only GoogleGenAI singleton.
 * Reads GEMINI_API_KEY from server environment variables.
 */
export function getGeminiClient(): GoogleGenAI {
  if (!isGeminiConfigured()) {
    throw new Error("GEMINI_API_KEY is not configured in server environment.");
  }
  if (!aiClient) {
    aiClient = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY! });
  }
  return aiClient;
}
