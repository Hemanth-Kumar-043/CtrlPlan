/**
 * Cheap, deterministic "silly input" gate that runs BEFORE any Gemini call.
 * The model is also told to refuse (isValidRequest=false), so this only has to catch
 * obvious junk: keyboard mashing, single words, emoji/number spam, repeated filler.
 */
export interface PromptCheck {
  valid: boolean;
  reason?: string;
}

const MASH = /(asdf|qwer|zxcv|hjkl|lorem ipsum|blah blah|test test|aaaa|xxxx)/i;

export function checkPlanPrompt(raw: string): PromptCheck {
  const text = raw.trim();
  const fail = (reason: string): PromptCheck => ({ valid: false, reason });

  if (text.length < 12) {
    return fail("That's too short to build a plan from. Describe what you need to get done in a sentence or two.");
  }
  if (text.length > 1500) {
    return fail("That's a bit long. Please summarise your situation in under 1,500 characters.");
  }

  const letters = (text.match(/\p{L}/gu) ?? []).length;
  if (letters / text.length < 0.6) {
    return fail("That doesn't look like a real request. Please describe your situation in words.");
  }

  const words = text.toLowerCase().split(/\s+/).filter(Boolean);
  if (words.length < 3) {
    return fail("Please use at least a few words, e.g. “I need to claim insurance after a hospital stay”.");
  }
  if (new Set(words).size / words.length < 0.4) {
    return fail("That looks like repeated text. Please describe what you actually need to get done.");
  }
  if (MASH.test(text)) {
    return fail("That doesn't look like a real life situation. Try something like “I moved to Bengaluru for a new job”.");
  }

  // Latin-script gibberish: long words with no vowels (e.g. "kjhgfds")
  const latinWords = words.filter((w) => /^[a-z]{4,}$/.test(w));
  if (latinWords.length >= 2) {
    const vowelless = latinWords.filter((w) => !/[aeiouy]/.test(w)).length;
    if (vowelless / latinWords.length > 0.4) {
      return fail("I couldn't understand that. Please describe your situation in plain words.");
    }
  }

  return { valid: true };
}
