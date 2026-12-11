import { NextResponse } from "next/server";
import type { AuditDocsRequest, AuditResult } from "@/types/graph";
import { MAX_AUDIT_FILES } from "@/lib/constants";
import { GEMINI_MODEL, getGeminiClient, isGeminiConfigured } from "@/lib/gemini/client";
import { auditDocsSchema } from "@/lib/gemini/schemas";
import { getCachedAuditResult } from "@/lib/demo/presets";
import {
  JURISDICTION,
  getDocumentRequirements,
  requirementsToPromptText,
} from "@/lib/gemini/requirements";

/**
 * POST /api/docs/audit
 * Strictly IN-MEMORY multimodal Vision cross-document auditor.
 * Zero disk writes and zero cloud storage persistence for citizen PII safety.
 */
export const maxDuration = 60;

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as AuditDocsRequest;
    const {
      nodeLabel = "Document Verification Step",
      requiredDocs = [],
      documents = [],
      scenario,
      demoMode = false,
    } = body;

    if (!Array.isArray(documents) || documents.length === 0) {
      return NextResponse.json(
        { error: "Please upload 1 or 2 sample document images/PDFs to audit." },
        { status: 400 }
      );
    }

    if (documents.length > MAX_AUDIT_FILES) {
      return NextResponse.json(
        { error: `Maximum ${MAX_AUDIT_FILES} documents can be audited simultaneously.` },
        { status: 400 }
      );
    }

    const fileNames = documents.map((d) => d.fileName);
    const labels = documents.map((d, i) => d.label?.trim() || `Document ${i + 1}`);

    // 1. Offline / Cached Demo Mode OR fallback when GEMINI_API_KEY is absent
    if (demoMode || !isGeminiConfigured()) {
      const demoAudit = getCachedAuditResult(nodeLabel, fileNames, labels);
      return NextResponse.json(demoAudit);
    }

    // 2. Live Gemini Vision Multimodal Pre-Flight Audit (strictly in-memory base64)
    const ai = getGeminiClient();

    // Current Bengaluru / Karnataka rules for these documents (Google Search grounded, cached 6h)
    const rules = await getDocumentRequirements({ nodeLabel, requiredDocs, scenario });

    const parts: Array<
      | { text: string }
      | { inlineData: { data: string; mimeType: string } }
    > = [
      {
        text: `You are an expert Indian Civic, Insurance TPA, and Public Service Document Pre-Flight Auditor.
Inspect the uploaded document(s) in memory for workflow step: "${nodeLabel}".
Expected required documents for this step: ${requiredDocs.join(", ") || "Government ID & Supporting Certificate"}.

The citizen was asked "Do you have <document>?" for each item and uploaded one image per document they have. Each image is preceded by a line naming the document they SAY it is.

Step A, for every uploaded image, fill documentChecks[]: what the image actually is (detectedType), whether that matches the document they said it was (isExpectedType; a PAN card uploaded as "Aadhaar Card" is false), and whether it is readable (isReadable; blurry, cropped, glare, or cut-off edges are false). Never invent details of an image you cannot read.

Step B, cross-check every pair of readable documents on ALL 4 fields:
1. Name (detect even subtle spelling variations or initial abbreviations like "Rohan K." vs "Rohan Kumar")
2. DOB (Date of Birth / Age consistency)
3. Address (locality, city, PIN code consistency)
4. Expiry (validity dates, missing stamps/signatures, or expired certificates)

Step C, judge each upload against the CURRENT rules for ${JURISDICTION} listed below. For every documentChecks[] entry set meetsCurrentRules and, when false, put the exact rule broken in ruleIssue (e.g. a bill older than the allowed age, a missing attestation, an expired ID, a document type the office does not accept). Only apply a rule that appears below or is plainly visible on the document. If no rule is listed for something, do NOT invent one; say it could not be verified.
${rules.grounded ? "These rules were looked up live from official sources today:" : "These rules are general guidance and were NOT verified live, so say 'confirm with the office' rather than asserting a hard rule:"}
${requirementsToPromptText(rules)}

Be strict and realistic like an Indian government portal or TPA adjudication desk. Return one mismatches[] entry per field, plus an extra entry for any other pair that conflicts. In each entry set doc1Name and doc2Name to the two document labels exactly as given. When only one readable document is available, say so in the summary and mark the comparison fields MISSING instead of guessing. If a document is the wrong type or unreadable, raise riskLevel accordingly and say what to re-upload in recommendedActions.`,
      },
    ];

    for (const [i, doc] of documents.entries()) {
      const chosen = doc.chosenOption?.trim();
      parts.push({
        text: `Document ${i + 1}, the citizen says this is: "${labels[i]}"${
          chosen ? `, submitted as: "${chosen}"` : ""
        } (file ${doc.fileName})`,
      });
      const cleanBase64 = doc.base64Data.includes(",")
        ? doc.base64Data.split(",")[1]
        : doc.base64Data;

      parts.push({
        inlineData: {
          data: cleanBase64,
          mimeType: doc.mimeType || "image/png",
        },
      });
    }

    const result = await ai.models.generateContent({
      model: GEMINI_MODEL,
      contents: [{ role: "user", parts }],
      config: {
        responseMimeType: "application/json",
        responseSchema: auditDocsSchema,
        temperature: 0.1,
      },
    });

    const rawText = result.text?.trim();
    if (!rawText) {
      throw new Error("Empty Vision response from Gemini.");
    }

    const parsed = JSON.parse(rawText) as AuditResult;
    const response: AuditResult = {
      ...parsed,
      riskScore: Math.min(100, Math.max(0, Number(parsed.riskScore) || 0)),
      ruleSources: rules.sources,
      rulesCheckedLive: rules.grounded,
      auditedAt: new Date().toISOString(),
      isDemoResponse: false,
    };

    return NextResponse.json(response);
  } catch (error) {
    console.error("[API /api/docs/audit] Error:", error);
    // Fallback to cached audit result with error notice flag so stage demos never stall
    const fallback = getCachedAuditResult("Pre-Flight Audit (Fallback)", [
      "Document_1",
      "Document_2",
    ]);
    return NextResponse.json(fallback);
  }
}
