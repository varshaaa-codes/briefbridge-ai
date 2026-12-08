import "dotenv/config";
import express, {
  type NextFunction,
  type Request,
  type Response,
} from "express";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import {
  GoogleGenAI,
  ThinkingLevel,
  Type,
  type GenerateContentResponse,
} from "@google/genai";
import {
  DEMO_ANALYSES_BY_SCENARIO_ID,
  SAMPLE_SCENARIOS,
} from "./src/data/sampleRequests.ts";
import type {
  AnalyzeBriefResponse,
  BriefAnalysisResult,
  ClarificationQuestion,
  ConfirmedRequirement,
  MissingDetail,
  StructuredProjectBrief,
} from "./src/types/brief.ts";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const MODEL_NAME = "gemini-4-hydrogen";

function getConfiguredApiKey(): string | null {
  const key = process.env.GEMINI_API_KEY?.trim();
  if (!key || key === "MY_GEMINI_API_KEY") {
    return null;
  }
  return key;
}

function createGeminiClient(apiKey: string): GoogleGenAI {
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        "User-Agent": "aistudio-build",
      },
    },
  });
}

const BRIEF_RESPONSE_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    confirmedRequirements: {
      type: Type.ARRAY,
      description:
        "Facts and requirements explicitly stated by the client in their text, with no invented additions.",
      items: {
        type: Type.OBJECT,
        properties: {
          requirement: {
            type: Type.STRING,
            description:
              "Clear statement of a requirement explicitly mentioned by the client.",
          },
          sourceQuote: {
            type: Type.STRING,
            description:
              "Short verbatim excerpt from the client request supporting this requirement.",
          },
        },
        required: ["requirement", "sourceQuote"],
      },
    },
    missingDetails: {
      type: Type.ARRAY,
      description:
        "Critical project details that are unstated, vague, or ambiguous in the client request.",
      items: {
        type: Type.OBJECT,
        properties: {
          area: {
            type: Type.STRING,
            description:
              "Short category name such as Timeline, Budget, Integrations, Target Users, or Success Criteria.",
          },
          detail: {
            type: Type.STRING,
            description: "What is missing or ambiguous in the request.",
          },
          impact: {
            type: Type.STRING,
            description:
              "Why this gap matters for scoping, architecture, or delivery.",
          },
        },
        required: ["area", "detail", "impact"],
      },
    },
    clientQuestions: {
      type: Type.ARRAY,
      description:
        "Actionable, polite clarification questions to send directly to the client.",
      items: {
        type: Type.OBJECT,
        properties: {
          question: {
            type: Type.STRING,
            description: "Direct question to ask the client.",
          },
          reason: {
            type: Type.STRING,
            description: "Brief explanation of what decision this question unlocks.",
          },
          priority: {
            type: Type.STRING,
            description: 'Must be either "High" or "Medium".',
          },
        },
        required: ["question", "reason", "priority"],
      },
    },
    projectBrief: {
      type: Type.OBJECT,
      description:
        "A clean, factual project brief with all six sections populated strictly from the client's request and identified missing details.",
      properties: {
        projectTitle: {
          type: Type.STRING,
          description:
            "Concise, specific project title derived directly from the client's request.",
        },
        executiveSummary: {
          type: Type.STRING,
          description:
            "2-3 sentence summary based strictly on the client's stated goals and requirements.",
        },
        confirmedScope: {
          type: Type.STRING,
          description:
            "Bullet-pointed list (using •) containing ONLY explicitly confirmed requirements from the client's input.",
        },
        openUnknownsAndConstraints: {
          type: Type.STRING,
          description:
            "Bullet-pointed list (using •) summarizing the missing or unclear details prefixed with [To be confirmed].",
        },
        targetAudienceAndStakeholders: {
          type: Type.STRING,
          description:
            "Target audience and stakeholders ONLY if explicitly supported by the client input; otherwise clearly state 'Unspecified in client request'.",
        },
        recommendedNextSteps: {
          type: Type.STRING,
          description:
            "Numbered list (1., 2., 3.) of practical immediate next steps based on the discovery gaps and questions.",
        },
      },
      required: [
        "projectTitle",
        "executiveSummary",
        "confirmedScope",
        "openUnknownsAndConstraints",
        "targetAudienceAndStakeholders",
        "recommendedNextSteps",
      ],
    },
  },
  required: [
    "confirmedRequirements",
    "missingDetails",
    "clientQuestions",
    "projectBrief",
  ],
};

const SYSTEM_INSTRUCTION = `You are BriefBridge AI, a senior technical producer and project strategist.
Your job is to transform a vague client project request into a structured, factual discovery analysis.

STRICT RULES:
1. Return valid JSON matching the requested schema with top-level keys: "confirmedRequirements", "missingDetails", "clientQuestions", and "projectBrief".
2. NEVER invent requirements, features, technologies, budgets, deadlines, or user roles that the client did not state.
3. Clearly separate facts from assumptions:
   - "confirmedRequirements" must ONLY include items explicitly stated in the client's text, paired with an exact or near-exact verbatim "sourceQuote" from the input.
   - If the client expresses uncertainty (e.g., "not sure about budget", "maybe launch in fall"), treat the uncertainty itself as a missing detail rather than a firm commitment.
4. "missingDetails" must identify concrete ambiguities and omissions (such as exact timeline, budget, technical integrations, compliance, success criteria, ownership, or content readiness) without guessing answers.
5. "clientQuestions" must provide 4 to 7 clear, concise, non-jargon clarification questions directly tied to the missing details, with priority set strictly to "High" or "Medium".
6. "projectBrief" MUST populate ALL SIX fields with actual non-empty text (never empty strings):
   - "projectTitle": Concise title derived directly from the client's request.
   - "executiveSummary": 2-3 factual sentences summarizing only what the client asked for.
   - "confirmedScope": Bullet-pointed list (using •) derived strictly from confirmedRequirements.
   - "openUnknownsAndConstraints": Bullet-pointed list (using •) derived from missingDetails, each prefixed with "[To be confirmed]".
   - "targetAudienceAndStakeholders": Mention target users/stakeholders ONLY if supported by the client input; otherwise explicitly write "Unspecified in client request — confirm target audience and key stakeholders during discovery."
   - "recommendedNextSteps": Numbered list (1., 2., 3.) of practical discovery actions tied to the open questions and gaps.
7. Keep all copy crisp, professional, and ready to share with a delivery team or client.`;

function isNonEmptyString(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

function extractResponseText(response: GenerateContentResponse): string {
  if (typeof response.text === "string" && response.text.trim().length > 0) {
    return response.text.trim();
  }

  const parts = response.candidates?.[0]?.content?.parts;
  if (Array.isArray(parts)) {
    const combined = parts
      .map((part) => (typeof part.text === "string" ? part.text : ""))
      .join("")
      .trim();
    if (combined.length > 0) {
      return combined;
    }
  }

  return "";
}

function stripMarkdownCodeFences(rawText: string): string {
  let cleaned = rawText.trim();
  const fencedMatch = cleaned.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  if (fencedMatch && fencedMatch[1]) {
    cleaned = fencedMatch[1].trim();
  }
  return cleaned;
}

function parseGeminiJson(rawText: string): unknown {
  const cleaned = stripMarkdownCodeFences(rawText);

  try {
    return JSON.parse(cleaned);
  } catch (directError) {
    // Fallback: extract the outermost JSON object if extra commentary surrounds it
    const firstBrace = cleaned.indexOf("{");
    const lastBrace = cleaned.lastIndexOf("}");

    if (firstBrace !== -1 && lastBrace > firstBrace) {
      const candidate = cleaned.slice(firstBrace, lastBrace + 1);
      try {
        return JSON.parse(candidate);
      } catch (sliceError) {
        console.error(
          "[BriefBridge] Failed to parse extracted JSON substring from Gemini:",
          {
            error:
              sliceError instanceof Error
                ? sliceError.message
                : String(sliceError),
            rawPreview: cleaned.slice(0, 400),
          }
        );
        throw new Error("Gemini returned invalid JSON formatting.");
      }
    }

    console.error("[BriefBridge] Failed to parse raw Gemini response as JSON:", {
      error:
        directError instanceof Error
          ? directError.message
          : String(directError),
      rawPreview: cleaned.slice(0, 400),
    });
    throw new Error("Gemini returned invalid JSON formatting.");
  }
}

function normalizeBriefTextField(
  value: unknown,
  style: "plain" | "bullets" | "numbered" = "plain"
): string {
  if (isNonEmptyString(value)) {
    let text = value.trim();
    if (style === "bullets") {
      text = text.replace(/\s+•\s+/g, "\n• ");
    } else if (style === "numbered") {
      text = text.replace(/\s+(?=\d+\.\s)/g, "\n");
    }
    return text;
  }
  if (Array.isArray(value)) {
    const items = value
      .map((entry) => {
        if (isNonEmptyString(entry)) return entry.trim();
        if (entry && typeof entry === "object") {
          const firstStr = Object.values(entry).find((v) => isNonEmptyString(v));
          return isNonEmptyString(firstStr) ? firstStr.trim() : "";
        }
        return "";
      })
      .filter((entry) => entry.length > 0);
    if (items.length === 0) return "";
    if (style === "bullets") {
      return items
        .map((item) => (item.startsWith("•") || item.startsWith("-") ? item : `• ${item}`))
        .join("\n");
    }
    if (style === "numbered") {
      return items
        .map((item, idx) =>
          /^\d+[.)]\s/.test(item) ? item : `${idx + 1}. ${item}`
        )
        .join("\n");
    }
    return items.join("\n");
  }
  return "";
}

function pickBriefField(
  raw: Record<string, unknown>,
  keys: string[],
  style: "plain" | "bullets" | "numbered" = "plain"
): string {
  for (const key of keys) {
    if (key in raw) {
      const normalized = normalizeBriefTextField(raw[key], style);
      if (normalized) return normalized;
    }
  }
  return "";
}

function deriveTitleFromRequest(requestText: string): string {
  const cleaned = requestText
    .replace(/\s+/g, " ")
    .replace(/^(hi|hello|hey)(\s+team)?[,!.\s]+/i, "")
    .replace(
      /^(we\s+need(\s+to)?|i\s+need(\s+to)?|looking\s+to\s+build|looking\s+for|we\s+want(\s+to)?|need)\s+(a|an|to)?\s*/i,
      ""
    )
    .trim();

  const firstClause = cleaned.split(/[.!?\n]/)[0]?.trim() || cleaned;
  const words = firstClause.split(/\s+/).slice(0, 10);
  const title = words.join(" ").replace(/[,:;.\-]+$/, "").trim();
  if (title.length >= 6) {
    return title.charAt(0).toUpperCase() + title.slice(1);
  }
  return "Client Project Discovery Brief";
}

function detectAudienceFromText(requestText: string): string {
  const patterns: Array<{ regex: RegExp; label: string }> = [
    { regex: /\bcustomers?\b/i, label: "Customers" },
    { regex: /\bbuyers?\b|\bwholesalers?\b/i, label: "Buyers / Wholesalers" },
    { regex: /\bpatients?\b/i, label: "Patients" },
    { regex: /\bclients?\b/i, label: "Clients" },
    { regex: /\bstudents?\b|\blearners?\b/i, label: "Students / Learners" },
    { regex: /\bmembers?\b|\bsubscribers?\b/i, label: "Members / Subscribers" },
    { regex: /\bvisitors?\b|\bguests?\b/i, label: "Website Visitors" },
    { regex: /\bstaff\b|\bemployees?\b|\bfront desk\b|\bteam\b/i, label: "Internal Staff / Team" },
    { regex: /\bexecutives?\b|\bleadership\b|\bboard\b|\bmanagers?\b|\bdepartment leads?\b/i, label: "Leadership / Department Leads" },
    { regex: /\bsales\s+reps?\b/i, label: "Sales Representatives" },
    { regex: /\badmins?\b|\badministrators?\b/i, label: "Administrators" },
  ];

  const found = patterns
    .filter((entry) => entry.regex.test(requestText))
    .map((entry) => entry.label);

  if (found.length === 0) {
    return "Unspecified in client request — confirm target audience and key stakeholders during discovery.";
  }

  return `Explicitly referenced in client request: ${found.join(", ")}. Confirm any additional roles or approval stakeholders during discovery.`;
}

function buildFallbackBriefSections(
  requestText: string,
  confirmedRequirements: ConfirmedRequirement[],
  missingDetails: MissingDetail[],
  clientQuestions: ClarificationQuestion[]
): StructuredProjectBrief {
  const projectTitle = deriveTitleFromRequest(requestText);

  const statedItems = confirmedRequirements.map((item) =>
    item.requirement.replace(/^Client explicitly stated:\s*/i, "").replace(/\.$/, "")
  );

  const executiveSummary =
    statedItems.length > 0
      ? `The client requested a project covering ${statedItems.slice(0, 2).join("; ").toLowerCase()}. This brief captures only explicitly stated requirements while flagging ${missingDetails.length} open details for discovery before scoping.`
      : "Initial discovery brief based on the client's submitted note. Key goals, constraints, and technical details remain to be confirmed prior to execution.";

  const confirmedScope =
    statedItems.length > 0
      ? statedItems.map((item) => `• ${item}`).join("\n")
      : "• No concrete scope items confirmed yet; client request requires initial scoping clarification.";

  const openUnknownsAndConstraints =
    missingDetails.length > 0
      ? missingDetails
          .map((gap) => `• [To be confirmed] ${gap.area}: ${gap.detail}`)
          .join("\n")
      : "• [To be confirmed] Target timeline, budget range, and technical constraints.";

  const targetAudienceAndStakeholders = detectAudienceFromText(requestText);

  const topQuestions = clientQuestions.slice(0, 2).map((q) => q.question);
  const recommendedNextSteps = [
    topQuestions.length > 0
      ? `1. Send the ${clientQuestions.length} clarification questions to the client (starting with: "${topQuestions[0]}").`
      : "1. Schedule a discovery call to clarify open scope and timeline questions.",
    missingDetails.length > 0
      ? `2. Confirm the primary open unknowns (${missingDetails.slice(0, 2).map((g) => g.area).join(" and ")}) before finalizing estimates.`
      : "2. Confirm budget, launch deadline, and technical dependencies.",
    "3. Review and lock the updated scope brief with stakeholders prior to design or development.",
  ].join("\n");

  return {
    projectTitle,
    executiveSummary,
    confirmedScope,
    openUnknownsAndConstraints,
    targetAudienceAndStakeholders,
    recommendedNextSteps,
  };
}

function validateAndNormalizeAnalysis(
  raw: unknown,
  requestText = ""
): BriefAnalysisResult {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    console.error("[BriefBridge] Parsed Gemini payload is not an object:", {
      payloadType: Array.isArray(raw) ? "array" : typeof raw,
    });
    throw new Error("Model response was not a valid JSON object.");
  }

  const data = raw as Record<string, unknown>;

  const rawConfirmed =
    data.confirmedRequirements ?? data.confirmed_requirements;
  const rawMissing =
    data.missingDetails ?? data.missing_details ?? data.missingOrUnclearDetails;
  const rawQuestions =
    data.clientQuestions ?? data.client_questions ?? data.questionsToAskClient;
  let rawBrief =
    data.projectBrief ?? data.project_brief ?? data.structuredProjectBrief;

  if (typeof rawBrief === "string") {
    try {
      rawBrief = JSON.parse(stripMarkdownCodeFences(rawBrief));
    } catch {
      rawBrief = {};
    }
  }

  if (
    !Array.isArray(rawConfirmed) ||
    !Array.isArray(rawMissing) ||
    !Array.isArray(rawQuestions)
  ) {
    console.error("[BriefBridge] Model response missing expected array keys:", {
      receivedKeys: Object.keys(data),
      hasConfirmedRequirements: Array.isArray(rawConfirmed),
      hasMissingDetails: Array.isArray(rawMissing),
      hasClientQuestions: Array.isArray(rawQuestions),
    });
    throw new Error(
      "Model response was missing one or more required brief sections."
    );
  }

  const confirmedRequirements: ConfirmedRequirement[] = rawConfirmed
    .map((item): ConfirmedRequirement | null => {
      if (isNonEmptyString(item)) {
        return { requirement: item.trim(), sourceQuote: "" };
      }
      if (item && typeof item === "object") {
        const record = item as Record<string, unknown>;
        const requirement = isNonEmptyString(record.requirement)
          ? record.requirement.trim()
          : "";
        if (!requirement) return null;
        return {
          requirement,
          sourceQuote: isNonEmptyString(record.sourceQuote)
            ? record.sourceQuote.trim()
            : "",
        };
      }
      return null;
    })
    .filter((item): item is ConfirmedRequirement => item !== null);

  const missingDetails: MissingDetail[] = rawMissing
    .map((item): MissingDetail | null => {
      if (isNonEmptyString(item)) {
        return {
          area: "General Scope",
          detail: item.trim(),
          impact: "Needed before locking scope and estimates.",
        };
      }
      if (item && typeof item === "object") {
        const record = item as Record<string, unknown>;
        const detail = isNonEmptyString(record.detail)
          ? record.detail.trim()
          : "";
        if (!detail) return null;
        return {
          area: isNonEmptyString(record.area)
            ? record.area.trim()
            : "General Scope",
          detail,
          impact: isNonEmptyString(record.impact)
            ? record.impact.trim()
            : "Needed before locking scope and estimates.",
        };
      }
      return null;
    })
    .filter((item): item is MissingDetail => item !== null);

  const clientQuestions: ClarificationQuestion[] = rawQuestions
    .map((item): ClarificationQuestion | null => {
      if (isNonEmptyString(item)) {
        return {
          question: item.trim(),
          reason: "Clarifies project boundaries before execution.",
          priority: "Medium",
        };
      }
      if (item && typeof item === "object") {
        const record = item as Record<string, unknown>;
        const question = isNonEmptyString(record.question)
          ? record.question.trim()
          : "";
        if (!question) return null;
        const priority: "High" | "Medium" =
          record.priority === "High" ? "High" : "Medium";
        return {
          question,
          reason: isNonEmptyString(record.reason)
            ? record.reason.trim()
            : "Clarifies project boundaries before execution.",
          priority,
        };
      }
      return null;
    })
    .filter((item): item is ClarificationQuestion => item !== null);

  if (missingDetails.length === 0 || clientQuestions.length === 0) {
    console.error("[BriefBridge] Normalized Gemini payload had empty analysis arrays:", {
      confirmedCount: confirmedRequirements.length,
      missingCount: missingDetails.length,
      questionsCount: clientQuestions.length,
    });
    throw new Error(
      "Model response returned incomplete brief fields. Please try analyzing again."
    );
  }

  const briefRaw =
    rawBrief && typeof rawBrief === "object" && !Array.isArray(rawBrief)
      ? (rawBrief as Record<string, unknown>)
      : {};

  const fallbackBrief = buildFallbackBriefSections(
    requestText,
    confirmedRequirements,
    missingDetails,
    clientQuestions
  );

  const projectBrief: StructuredProjectBrief = {
    projectTitle:
      pickBriefField(briefRaw, ["projectTitle", "project_title", "title"]) ||
      fallbackBrief.projectTitle,
    executiveSummary:
      pickBriefField(briefRaw, [
        "executiveSummary",
        "executive_summary",
        "summary",
      ]) || fallbackBrief.executiveSummary,
    confirmedScope:
      pickBriefField(
        briefRaw,
        ["confirmedScope", "confirmed_scope", "scope"],
        "bullets"
      ) || fallbackBrief.confirmedScope,
    openUnknownsAndConstraints:
      pickBriefField(
        briefRaw,
        [
          "openUnknownsAndConstraints",
          "open_unknowns_and_constraints",
          "openUnknowns",
          "open_unknowns",
          "unknowns",
          "constraints",
        ],
        "bullets"
      ) || fallbackBrief.openUnknownsAndConstraints,
    targetAudienceAndStakeholders:
      pickBriefField(briefRaw, [
        "targetAudienceAndStakeholders",
        "target_audience_and_stakeholders",
        "targetAudience",
        "target_audience",
        "stakeholders",
      ]) || fallbackBrief.targetAudienceAndStakeholders,
    recommendedNextSteps:
      pickBriefField(
        briefRaw,
        [
          "recommendedNextSteps",
          "recommended_next_steps",
          "nextSteps",
          "next_steps",
        ],
        "numbered"
      ) || fallbackBrief.recommendedNextSteps,
  };

  return {
    confirmedRequirements,
    missingDetails,
    clientQuestions,
    projectBrief,
  };
}

function buildDemoAnalysis(requestText: string): BriefAnalysisResult {
  const normalizedInput = requestText.trim().toLowerCase();
  const matchedScenario = SAMPLE_SCENARIOS.find(
    (scenario) => scenario.requestText.trim().toLowerCase() === normalizedInput
  );

  if (matchedScenario && DEMO_ANALYSES_BY_SCENARIO_ID[matchedScenario.id]) {
    return DEMO_ANALYSES_BY_SCENARIO_ID[matchedScenario.id];
  }

  // Deterministic grounded extraction for custom text when running in Demo Mode
  const allSentences = requestText
    .split(/(?<=[.!?])\s+|\n+/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 10);

  const uncertaintyPattern =
    /\b(not sure|unsure|haven't decided|don't know|maybe|undecided|unclear|tbd)\b/i;

  const confirmedSentences = allSentences
    .filter((s) => !uncertaintyPattern.test(s))
    .slice(0, 6);

  const confirmedRequirements: ConfirmedRequirement[] =
    confirmedSentences.length > 0
      ? confirmedSentences.map((sentence) => {
          const cleanedSentence = sentence
            .replace(/^(hi|hello|hey)(\s+team)?[,!.\s]+/i, "")
            .trim();
          const formatted =
            cleanedSentence.charAt(0).toUpperCase() + cleanedSentence.slice(1);
          return {
            requirement: formatted.replace(/[.!?]+$/, "") + ".",
            sourceQuote:
              sentence.length > 120
                ? `${sentence.slice(0, 117)}...`
                : sentence,
          };
        })
      : [
          {
            requirement: "Client submitted an initial exploratory project note.",
            sourceQuote: requestText.trim().slice(0, 100),
          },
        ];

  const missingDetails: MissingDetail[] = [
    {
      area: "Target Timeline & Launch Date",
      detail:
        "No concrete launch date, review checkpoints, or milestone dates are confirmed in the request.",
      impact: "Prevents building an accurate delivery schedule or launch plan.",
    },
    {
      area: "Budget & Commercial Constraints",
      detail:
        "Approved budget range or investment boundaries are not specified.",
      impact:
        "Determines platform choices, custom development scope, and phasing options.",
    },
    {
      area: "Technical, Content & Integration Needs",
      detail:
        "Specific platform preferences, payment/ordering tools, and existing content or branding assets are unstated.",
      impact: "Directly governs architecture, third-party setup, and QA effort.",
    },
    {
      area: "Success Criteria & Ownership",
      detail:
        "No measurable launch goals or internal sign-off owners are specified.",
      impact: "Creates risk of misaligned expectations during review and handoff.",
    },
  ];

  const clientQuestions: ClarificationQuestion[] = [
    {
      question:
        "What is your target launch window or hard deadline, and is a phased rollout an option?",
      reason: "Aligns scope against realistic delivery milestones.",
      priority: "High",
    },
    {
      question: "What budget range has been allocated for this project?",
      reason: "Frames platform and architecture decisions early.",
      priority: "High",
    },
    {
      question:
        "Which existing tools, payment processors, or systems must this solution connect with?",
      reason: "Identifies integration dependencies and technical requirements.",
      priority: "High",
    },
    {
      question:
        "Who are the primary end users and internal stakeholders who will manage updates or approve deliverables?",
      reason: "Clarifies user workflows and stakeholder sign-off ownership.",
      priority: "Medium",
    },
    {
      question:
        "What content, branding assets, or product details do you already have ready versus needing created?",
      reason: "Establishes content readiness and design scope.",
      priority: "Medium",
    },
  ];

  const projectBrief = buildFallbackBriefSections(
    requestText,
    confirmedRequirements,
    missingDetails,
    clientQuestions
  );

  return {
    confirmedRequirements,
    missingDetails,
    clientQuestions,
    projectBrief,
  };
}

function classifyGeminiError(err: unknown): { status: number; message: string } {
  const rawMessage =
    err instanceof Error ? err.message : String(err ?? "Unknown error");
  const lower = rawMessage.toLowerCase();

  if (
    lower.includes("api_key_invalid") ||
    lower.includes("api key not valid") ||
    lower.includes("permission_denied") ||
    lower.includes("403") ||
    lower.includes("unauthorized")
  ) {
    return {
      status: 403,
      message:
        "The configured Gemini API key appears invalid or lacks permission. Please verify your key in Settings > Secrets.",
    };
  }

  if (
    lower.includes("resource_exhausted") ||
    lower.includes("429") ||
    lower.includes("quota") ||
    lower.includes("rate limit")
  ) {
    return {
      status: 429,
      message:
        "Gemini API rate limit or quota was exceeded. Please wait a moment and try again, or check your quota in Settings > Secrets.",
    };
  }

  if (lower.includes("not_found") || lower.includes("404")) {
    return {
      status: 502,
      message:
        "The requested Gemini model endpoint could not be reached. Please verify model configuration and try again.",
    };
  }

  if (
    lower.includes("json") ||
    lower.includes("missing one or more") ||
    lower.includes("incomplete brief fields") ||
    lower.includes("empty response")
  ) {
    return {
      status: 502,
      message:
        "The AI returned an invalid or incomplete JSON response. Please click Analyze Request to try again.",
    };
  }

  return {
    status: 502,
    message:
      "Unable to complete AI analysis right now. Please try again in a moment.",
  };
}

async function analyzeWithGemini(
  apiKey: string,
  requestText: string
): Promise<BriefAnalysisResult> {
  const ai = createGeminiClient(apiKey);
  let lastError: unknown;

  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const response = await ai.models.generateContent({
        model: MODEL_NAME,
        contents: `Analyze the following raw client project request. Separate explicitly stated facts from missing details, do not invent requirements, and produce the structured discovery output.\n\nCLIENT REQUEST:\n"""\n${requestText}\n"""`,
        config: {
          systemInstruction: SYSTEM_INSTRUCTION,
          responseMimeType: "application/json",
          responseSchema: BRIEF_RESPONSE_SCHEMA,
          thinkingConfig: {
            thinkingLevel: ThinkingLevel.LOW,
          },
        },
      });

      const rawText = extractResponseText(response);
      if (!rawText) {
        console.error("[BriefBridge] Gemini returned empty response text.", {
          attempt: attempt + 1,
          finishReason: response.candidates?.[0]?.finishReason,
        });
        throw new Error("Gemini returned an empty response.");
      }

      const parsed = parseGeminiJson(rawText);
      return validateAndNormalizeAnalysis(parsed, requestText);
    } catch (err) {
      lastError = err;
      const errMsg = err instanceof Error ? err.message : String(err);
      console.warn(
        `[BriefBridge] Gemini analysis attempt ${attempt + 1} failed:`,
        errMsg
      );

      const lower = errMsg.toLowerCase();
      const isAuthOrClientError =
        lower.includes("api_key_invalid") ||
        lower.includes("permission_denied") ||
        lower.includes("403") ||
        lower.includes("400");

      if (isAuthOrClientError || attempt === 1) {
        break;
      }
      await new Promise((resolve) => setTimeout(resolve, 600));
    }
  }

  throw lastError;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: "64kb" }));

  // Handle malformed JSON bodies cleanly without returning HTML error pages
  app.use(
    (err: unknown, req: Request, res: Response, next: NextFunction): void => {
      if (err instanceof SyntaxError && "body" in err) {
        console.warn("[BriefBridge] Invalid JSON request body on", req.path);
        res.status(400).json({
          error: "Invalid JSON payload sent to server.",
        });
        return;
      }
      next(err);
    }
  );

  app.get("/api/status", (_req, res) => {
    res.json({
      aiConfigured: Boolean(getConfiguredApiKey()),
    });
  });

  app.post("/api/analyze", async (req, res) => {
    const body = req.body as { requestText?: unknown; demoMode?: unknown } | null;

    if (!body || typeof body.requestText !== "string") {
      res.status(400).json({
        error: "Please enter a client project request before analyzing.",
      });
      return;
    }

    const trimmed = body.requestText.trim();
    if (trimmed.length < 15) {
      res.status(400).json({
        error:
          "Please provide at least a short sentence (15+ characters) describing the client's request.",
      });
      return;
    }

    if (trimmed.length > 15000) {
      res.status(400).json({
        error:
          "The request text exceeds the 15,000 character limit. Please shorten or summarize the client message.",
      });
      return;
    }

    const apiKey = getConfiguredApiKey();
    const forceDemo = body.demoMode === true;

    if (!apiKey || forceDemo) {
      console.info("[BriefBridge] Serving Demo Mode analysis", {
        reason: !apiKey ? "missing_api_key" : "user_requested_demo",
        inputLength: trimmed.length,
      });

      const demoAnalysis = buildDemoAnalysis(trimmed);
      const payload: AnalyzeBriefResponse = {
        mode: "demo",
        notice: !apiKey
          ? "Demo Mode active: Live AI is not configured on the server, so sample structured results are shown."
          : "Demo Mode preview: Showing sample structured results.",
        confirmedRequirements: demoAnalysis.confirmedRequirements,
        missingDetails: demoAnalysis.missingDetails,
        clientQuestions: demoAnalysis.clientQuestions,
        projectBrief: demoAnalysis.projectBrief,
      };
      res.json(payload);
      return;
    }

    try {
      const analysis = await analyzeWithGemini(apiKey, trimmed);
      const payload: AnalyzeBriefResponse = {
        mode: "live",
        confirmedRequirements: analysis.confirmedRequirements,
        missingDetails: analysis.missingDetails,
        clientQuestions: analysis.clientQuestions,
        projectBrief: analysis.projectBrief,
      };
      res.json(payload);
    } catch (err) {
      const classified = classifyGeminiError(err);
      console.error("[BriefBridge] /api/analyze failed:", {
        httpStatus: classified.status,
        userMessage: classified.message,
        errorDetail: err instanceof Error ? err.message : String(err),
        stack: err instanceof Error ? err.stack : undefined,
      });
      res.status(classified.status).json({
        error: classified.message,
      });
    }
  });

  if (process.env.NODE_ENV !== "production") {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, "dist");
    app.use(express.static(distDir));
    app.get("/{*splat}", (_req, res) => {
      const indexFile = path.join(distDir, "index.html");
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send("Application build not found.");
      }
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`BriefBridge AI server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error("Failed to start BriefBridge AI server:", err);
  process.exit(1);
});
