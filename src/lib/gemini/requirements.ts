import type {
  DocRequirement,
  RequirementSource,
  RequirementsResult,
} from "@/types/graph";
import { GEMINI_MODEL, getGeminiClient, isGeminiConfigured } from "@/lib/gemini/client";

export const JURISDICTION = "Bengaluru, Karnataka, India";

const CACHE_TTL_MS = 6 * 60 * 60 * 1000; // rules change slowly; re-check every 6 hours
const cache = new Map<string, { at: number; value: RequirementsResult }>();

function cacheKey(nodeLabel: string, docs: string[]): string {
  return `${nodeLabel.toLowerCase()}::${[...docs].sort().join("|").toLowerCase()}`;
}

function extractJson(text: string): unknown {
  const cleaned = text.replace(/```json|```/gi, "").trim();
  const start = cleaned.indexOf("{");
  const end = cleaned.lastIndexOf("}");
  if (start === -1 || end === -1 || end < start) throw new Error("No JSON in grounded response.");
  return JSON.parse(cleaned.slice(start, end + 1));
}

function asString(v: unknown): string {
  return typeof v === "string" ? v.trim() : "";
}

function normalise(raw: unknown, requiredDocs: string[]): DocRequirement[] {
  const list = (raw as { requirements?: unknown[] } | null)?.requirements;
  if (!Array.isArray(list)) return [];
  const out: DocRequirement[] = [];
  for (const item of list) {
    const r = item as Record<string, unknown>;
    const document = asString(r.document);
    if (!document) continue;
    const opts = Array.isArray(r.acceptedOptions) ? r.acceptedOptions : [];
    out.push({
      // Snap to the exact requiredDocs string so the UI can match by key
      document:
        requiredDocs.find((d) => d.toLowerCase() === document.toLowerCase()) ?? document,
      purpose: asString(r.purpose),
      acceptedOptions: opts
        .map((o) => {
          const oo = o as Record<string, unknown>;
          return { name: asString(oo.name), note: asString(oo.note) };
        })
        .filter((o) => o.name),
      validity: asString(r.validity),
      format: asString(r.format),
      pitfalls: Array.isArray(r.pitfalls)
        ? r.pitfalls.map(asString).filter(Boolean).slice(0, 4)
        : [],
      legalBasis: asString(r.legalBasis),
    });
  }
  return out;
}

/**
 * Conservative offline baseline. Only used when there is no Gemini key or the live lookup fails.
 * It is deliberately generic and is ALWAYS flagged "not verified live" in the UI.
 */
function baselineFor(requiredDocs: string[]): DocRequirement[] {
  const idProofs = [
    { name: "Aadhaar Card", note: "Original; e-Aadhaar / masked Aadhaar from UIDAI is usually fine" },
    { name: "Passport", note: "Valid passport" },
    { name: "Voter ID (EPIC)", note: "Election Commission card" },
    { name: "Driving Licence", note: "Valid licence" },
    { name: "PAN Card", note: "Accepted as identity proof by most offices" },
  ];
  return requiredDocs.map((doc) => {
    const d = doc.toLowerCase();
    const isId = /aadhaar|identity|id proof|photo id|kyc/.test(d);
    const isAddress = /address|residence|utility|rent/.test(d);
    return {
      document: doc,
      purpose: "Needed for this step.",
      acceptedOptions: isId
        ? idProofs
        : isAddress
          ? [
              ...idProofs.slice(0, 2),
              { name: "Recent utility bill (BESCOM / BWSSB / gas)", note: "Usually must be recent; confirm the age limit with the office" },
              { name: "Registered rent agreement", note: "Check that it is registered and in your name" },
            ]
          : [{ name: doc, note: "Original plus a clear copy" }],
      validity: "Not verified live. Confirm with the issuing office.",
      format: "Original plus a self-attested photocopy is the usual default.",
      pitfalls: ["Name spelled differently from your other documents", "Blurry, cropped or expired copy"],
      legalBasis: "",
    };
  });
}

/**
 * Looks up the CURRENT document rules for this step in Bengaluru / Karnataka using Gemini with
 * Google Search grounding, so answers come from live official pages rather than model memory.
 * Grounding cannot be combined with a JSON response schema, so we ask for JSON in text and parse it.
 */
export async function getDocumentRequirements(opts: {
  nodeLabel: string;
  requiredDocs: string[];
  scenario?: string;
  forceOffline?: boolean;
}): Promise<RequirementsResult> {
  const { nodeLabel, requiredDocs, scenario, forceOffline } = opts;
  const checkedAt = new Date().toISOString();

  const offline = (notice: string): RequirementsResult => ({
    requirements: baselineFor(requiredDocs),
    sources: [],
    grounded: false,
    checkedAt,
    jurisdiction: JURISDICTION,
    notice,
  });

  if (requiredDocs.length === 0) return offline("This step lists no documents.");
  if (forceOffline || !isGeminiConfigured()) {
    return offline(
      "General guidance only. Live rule lookup needs the Gemini key, so confirm details with the office."
    );
  }

  const key = cacheKey(nodeLabel, requiredDocs);
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < CACHE_TTL_MS) return hit.value;

  const today = new Date().toLocaleDateString("en-IN", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });

  const prompt = `Today is ${today}. You are researching the CURRENT, real document requirements that apply in ${JURISDICTION}.

Use Google Search and prefer official sources: karnataka.gov.in, Seva Sindhu (sevasindhu.karnataka.gov.in), Kaveri (kaveri.karnataka.gov.in), BBMP / Bruhat Bengaluru Mahanagara Palike, BESCOM, BWSSB, UIDAI (uidai.gov.in), Income Tax / NSDL, Regional Transport Office, Regional Passport Office Bengaluru, IRDAI and the insurer/TPA's own published requirements.

Workflow step: "${nodeLabel}"
${scenario ? `Citizen's situation: ${scenario}\n` : ""}Documents this step asks for:
${requiredDocs.map((d, i) => `${i + 1}. ${d}`).join("\n")}

For EACH document above, report what the relevant office in Bengaluru / Karnataka really accepts today. Rules:
- acceptedOptions = every alternative document the office accepts for that slot (the citizen's choices), each with a practical note on original/copy/attestation. Only list ones you found support for. 2 to 6 options.
- validity = any age or expiry rule that applies (e.g. maximum age of a bill) with the number, or "" if you found none. Never guess a number.
- format = copies, attestation, notarisation, stamp-paper value, size or online-upload format actually required, or "".
- pitfalls = up to 3 real reasons these get rejected.
- legalBasis = the Act, rule, circular or portal the rule comes from (e.g. "Karnataka Stamp Act", "UIDAI notification"), or "" if unsure.
- If you cannot confirm something, leave it empty rather than inventing it. Do not make up fees, stamp amounts or timelines.

Reply with ONLY one JSON object, no prose, no markdown fences, in exactly this shape:
{"requirements":[{"document":"<exact text from the list above>","purpose":"<one sentence>","acceptedOptions":[{"name":"","note":""}],"validity":"","format":"","pitfalls":[""],"legalBasis":""}]}`;

  try {
    const ai = getGeminiClient();
    const result = await ai.models.generateContent({
      model: GEMINI_MODEL,
      contents: prompt,
      config: {
        tools: [{ googleSearch: {} }],
        temperature: 0.1,
      },
    });

    const text = result.text?.trim();
    if (!text) throw new Error("Empty grounded response.");

    const requirements = normalise(extractJson(text), requiredDocs);
    if (requirements.length === 0) throw new Error("No requirements parsed.");

    // Make sure every requested document has an entry, even if the model skipped one.
    const have = new Set(requirements.map((r) => r.document.toLowerCase()));
    const missing = requiredDocs.filter((d) => !have.has(d.toLowerCase()));
    if (missing.length) requirements.push(...baselineFor(missing));

    const chunks = result.candidates?.[0]?.groundingMetadata?.groundingChunks ?? [];
    const seen = new Set<string>();
    const sources: RequirementSource[] = [];
    for (const c of chunks) {
      const uri = c.web?.uri;
      if (!uri || seen.has(uri)) continue;
      seen.add(uri);
      sources.push({ title: c.web?.title || uri, uri });
      if (sources.length >= 6) break;
    }

    const value: RequirementsResult = {
      requirements,
      sources,
      // Only call it live-verified if Google Search actually returned sources
      grounded: sources.length > 0,
      checkedAt,
      jurisdiction: JURISDICTION,
      notice:
        sources.length > 0
          ? undefined
          : "Search returned no citable pages, so treat this as general guidance and confirm with the office.",
    };
    cache.set(key, { at: Date.now(), value });
    return value;
  } catch (err) {
    console.error("[requirements] grounded lookup failed:", err);
    return offline("Live lookup failed just now, showing general guidance. Confirm with the office.");
  }
}

/** Compact text version for injecting into the audit prompt. */
export function requirementsToPromptText(r: RequirementsResult): string {
  return r.requirements
    .map(
      (q) =>
        `- ${q.document}: accepted = ${q.acceptedOptions.map((o) => o.name).join(" / ") || "n/a"}; ` +
        `validity = ${q.validity || "no rule found"}; format = ${q.format || "none found"}; ` +
        `basis = ${q.legalBasis || "n/a"}`
    )
    .join("\n");
}
