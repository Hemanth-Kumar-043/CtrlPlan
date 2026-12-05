/** Client helper for POST /api/translate (batched, cancellable). */
export async function translateTexts(
  texts: string[],
  target: string,
  signal?: AbortSignal
): Promise<{ translations: string[]; offline: boolean }> {
  const out: string[] = [];
  let offline = false;
  const CHUNK = 40;
  for (let i = 0; i < texts.length; i += CHUNK) {
    const part = texts.slice(i, i + CHUNK);
    const res = await fetch("/api/translate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ texts: part, target }),
      signal,
    });
    const data = (await res.json()) as { translations?: string[]; source?: string; error?: string };
    if (!res.ok || !data.translations) throw new Error(data.error || "Translation failed.");
    if (data.source === "offline") offline = true;
    out.push(...data.translations);
  }
  return { translations: out, offline };
}
