import { Type } from "@google/genai";

/**
 * Strict Gemini responseSchema for POST /api/graph/generate
 */
export const generateGraphSchema = {
  type: Type.OBJECT,
  properties: {
    isValidRequest: {
      type: Type.BOOLEAN,
      description:
        "false ONLY if the input is gibberish, keyboard mashing, offensive/abusive, or completely meaningless. true for ANY genuine planning goal: travel, events, weddings, study/exam prep, career/job search, startups/projects, moving/relocation, fitness/health, personal finance, home projects, or administrative/paperwork tasks. When false, return empty nodes and edges.",
    },
    rejectionReason: {
      type: Type.STRING,
      description: "One friendly sentence telling the user what to enter instead. Only when isValidRequest is false.",
    },
    workflowTitle: {
      type: Type.STRING,
      description: "Concise, clear title for the action plan.",
    },
    estimatedDaysSaved: {
      type: Type.INTEGER,
      description: "Estimated days saved via structured sequencing and avoiding common mistakes (3 to 30).",
    },
    nodes: {
      type: Type.ARRAY,
      description: "6 to 8 concrete, actionable steps forming a valid Directed Acyclic Graph (DAG) for the user's goal.",
      items: {
        type: Type.OBJECT,
        properties: {
          id: {
            type: Type.STRING,
            description: "Unique kebab-case identifier (e.g., 'set-budget-and-dates').",
          },
          label: {
            type: Type.STRING,
            description: "Clear imperative step title (4-8 words).",
          },
          description: {
            type: Type.STRING,
            description: "Actionable 1-2 sentence practical guidance tailored to the user's exact goal.",
          },
          category: {
            type: Type.STRING,
            description: "Short phase, domain, or desk label (e.g., 'Budget & Research', 'Bookings', 'Prep', 'Outreach', 'Execution', 'Hospital Desk', 'Paperwork').",
          },
          requiredDocs: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
            description: "2 to 4 concrete checklist items, documents, bookings, tools, or inputs needed for this step.",
          },
          estDays: {
            type: Type.INTEGER,
            description: "Realistic estimated days to complete this step (1 to 14).",
          },
          draftedTemplate: {
            type: Type.STRING,
            description: "Complete, ready-to-use message, email, checklist, itinerary/schedule snippet, brief, or formal letter tailored to this step with [PLACEHOLDER] tokens.",
          },
          alternative: {
            type: Type.OBJECT,
            description:
              "A genuinely easier, faster, OR lower-cost way to complete this same step (e.g. free tool, DIY approach, online portal, off-peak booking, or digital shortcut). Always provide one.",
            properties: {
              title: { type: Type.STRING, description: "Short name of the alternative (3-7 words)." },
              details: { type: Type.STRING, description: "1-2 sentences on how to do it this way." },
              savings: { type: Type.STRING, description: "Estimated money saved (e.g. 'about ₹2,000', 'about $50', or 'Free')." },
              effort: { type: Type.STRING, description: "Effort or time saved, e.g. 'Saves 2 hours' or 'No in-person visit'." },
            },
            required: ["title", "details", "savings", "effort"],
          },
        },
        required: [
          "id",
          "label",
          "description",
          "category",
          "requiredDocs",
          "estDays",
          "draftedTemplate",
        ],
      },
    },
    edges: {
      type: Type.ARRAY,
      description: "Directed prerequisite edges (source -> target). Must form a strict DAG with zero cycles.",
      items: {
        type: Type.OBJECT,
        properties: {
          id: { type: Type.STRING, description: "Unique edge ID (e.g., 'e-node1-node2')." },
          source: { type: Type.STRING, description: "Prerequisite node id." },
          target: { type: Type.STRING, description: "Downstream dependent node id." },
          reason: {
            type: Type.STRING,
            description: "Short 3-6 word dependency label explaining why source unlocks target.",
          },
        },
        required: ["id", "source", "target", "reason"],
      },
    },
  },
  required: ["isValidRequest", "workflowTitle", "estimatedDaysSaved", "nodes", "edges"],
};

/**
 * Strict Gemini responseSchema for POST /api/graph/reroute
 */
export const rerouteGraphSchema = {
  type: Type.OBJECT,
  properties: {
    explanation: {
      type: Type.STRING,
      description: "1-2 sentence summary of the backup recovery steps added to get the user unstuck.",
    },
    recoveryNodes: {
      type: Type.ARRAY,
      description: "1 to 3 concrete backup/recovery steps tailored to the user's blocker (alternate vendor/booking, schedule recovery, budget adjustment, workaround, or alternate document/affidavit).",
      items: {
        type: Type.OBJECT,
        properties: {
          id: {
            type: Type.STRING,
            description: "Unique kebab-case recovery node ID prefixed with 'rec-'.",
          },
          label: { type: Type.STRING },
          description: { type: Type.STRING },
          category: {
            type: Type.STRING,
            description: "Use 'Backup Step' or the relevant phase/authority.",
          },
          requiredDocs: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          },
          estDays: { type: Type.INTEGER },
          draftedTemplate: {
            type: Type.STRING,
            description: "Ready-to-copy backup checklist, outreach email, schedule adjustment, or formal request letter.",
          },
        },
        required: [
          "id",
          "label",
          "description",
          "category",
          "requiredDocs",
          "estDays",
          "draftedTemplate",
        ],
      },
    },
    newEdges: {
      type: Type.ARRAY,
      description: "Directed edges wiring recoveryNodes in sequence and connecting the final recovery node into the blockedNodeId.",
      items: {
        type: Type.OBJECT,
        properties: {
          id: { type: Type.STRING },
          source: { type: Type.STRING },
          target: { type: Type.STRING },
          reason: { type: Type.STRING },
        },
        required: ["id", "source", "target", "reason"],
      },
    },
    removedEdgeIds: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: "Optional existing edge IDs superseded by the recovery path (usually empty).",
    },
  },
  required: ["explanation", "recoveryNodes", "newEdges", "removedEdgeIds"],
};

/**
 * Strict Gemini Vision responseSchema for POST /api/docs/audit
 */
export const auditDocsSchema = {
  type: Type.OBJECT,
  properties: {
    riskLevel: {
      type: Type.STRING,
      enum: ["LOW", "MEDIUM", "HIGH", "CRITICAL"],
      description: "Overall rejection risk level if submitted as-is.",
    },
    riskScore: {
      type: Type.INTEGER,
      description: "Numeric rejection probability from 0 (safe) to 100 (guaranteed rejection).",
    },
    summary: {
      type: Type.STRING,
      description: "Concise 2-sentence executive summary of cross-document findings.",
    },
    mismatches: {
      type: Type.ARRAY,
      description: "Structured comparisons across Name, DOB, Address, and Expiry/Validity.",
      items: {
        type: Type.OBJECT,
        properties: {
          field: {
            type: Type.STRING,
            description: "Field compared: 'Name', 'DOB', 'Address', or 'Expiry'.",
          },
          status: {
            type: Type.STRING,
            enum: ["MATCH", "MISMATCH", "MISSING"],
          },
          doc1Value: {
            type: Type.STRING,
            description: "Extracted value from Document 1 (or 'Not visible').",
          },
          doc2Value: {
            type: Type.STRING,
            description: "Extracted value from Document 2 (or 'Not provided / N/A').",
          },
          severity: {
            type: Type.STRING,
            enum: ["LOW", "MEDIUM", "HIGH", "CRITICAL"],
          },
          note: {
            type: Type.STRING,
            description: "Specific institutional rejection implication for Indian civic/insurance portals.",
          },
          doc1Name: {
            type: Type.STRING,
            description: "Label of the document doc1Value came from, exactly as given in the request.",
          },
          doc2Name: {
            type: Type.STRING,
            description: "Label of the document doc2Value came from, exactly as given in the request.",
          },
        },
        required: ["field", "status", "doc1Value", "doc2Value", "severity", "note", "doc1Name", "doc2Name"],
      },
    },
    documentChecks: {
      type: Type.ARRAY,
      description: "One entry per uploaded document, in the same order as uploaded.",
      items: {
        type: Type.OBJECT,
        properties: {
          label: { type: Type.STRING, description: "The document the user said this was." },
          detectedType: {
            type: Type.STRING,
            description: "What the image actually is (e.g. 'PAN Card', 'Aadhaar Card', 'Unreadable photo').",
          },
          isExpectedType: {
            type: Type.BOOLEAN,
            description: "True only if the image really is the document named in label.",
          },
          isReadable: {
            type: Type.BOOLEAN,
            description: "False if blurry, cropped, glare-covered or otherwise unreadable.",
          },
          note: { type: Type.STRING, description: "One short sentence the citizen can act on." },
          meetsCurrentRules: {
            type: Type.BOOLEAN,
            description:
              "True if this upload satisfies the current Bengaluru/Karnataka rules supplied in the prompt (accepted type, validity, attestation). Never invent a rule.",
          },
          ruleIssue: {
            type: Type.STRING,
            description: "The specific rule it breaks, or an empty string when it passes or cannot be verified.",
          },
        },
        required: ["label", "detectedType", "isExpectedType", "isReadable", "note", "meetsCurrentRules", "ruleIssue"],
      },
    },
    recommendedActions: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: "2 to 4 concrete remediation actions to eliminate rejection risk.",
    },
  },
  required: ["riskLevel", "riskScore", "summary", "mismatches", "documentChecks", "recommendedActions"],
};
