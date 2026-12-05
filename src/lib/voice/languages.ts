export interface VoiceLanguage {
  code: string;
  /** English name, also what the API routes use */
  name: string;
  native: string;
  /** BCP-47 tag for speech recognition and speech synthesis */
  speech: string;
}

export const VOICE_LANGUAGES: VoiceLanguage[] = [
  { code: "en", name: "English", native: "English", speech: "en-IN" },
  { code: "hi", name: "Hindi", native: "हिन्दी", speech: "hi-IN" },
  { code: "kn", name: "Kannada", native: "ಕನ್ನಡ", speech: "kn-IN" },
  { code: "ta", name: "Tamil", native: "தமிழ்", speech: "ta-IN" },
  { code: "te", name: "Telugu", native: "తెలుగు", speech: "te-IN" },
  { code: "ml", name: "Malayalam", native: "മലയാളം", speech: "ml-IN" },
  { code: "mr", name: "Marathi", native: "मराठी", speech: "mr-IN" },
  { code: "bn", name: "Bengali", native: "বাংলা", speech: "bn-IN" },
];

export const DEFAULT_LANGUAGE = VOICE_LANGUAGES[0];

export function findLanguage(code: string | null | undefined): VoiceLanguage {
  return VOICE_LANGUAGES.find((l) => l.code === code) ?? DEFAULT_LANGUAGE;
}

export function isSupportedLanguageName(name: string): boolean {
  return VOICE_LANGUAGES.some((l) => l.name === name);
}
