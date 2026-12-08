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
        "A clean, factual project brief based strictly on the client's stated information plus explicit placeholders for unknowns.",
      properties: {
        projectTitle: {
          type: Type.STRING,
          description: "Concise, descriptive project title.",
        },
        executiveSummary: {
          type: Type.STRING,
          description:
            "2-3 sentence summary grounded only in what the client asked for.",
        },
        confirmedScope: {
          type: Type.STRING,
          description:
            "Bullet-pointed list (using •) of explicitly confirmed scope items.",
        },
        openUnknownsAndConstraints: {
          type: Type.STRING,
          description:
            "Bullet-pointed list (using •) of unconfirmed areas prefixed with [To be confirmed].",
        },
        targetAudienceAndStakeholders: {
          type: Type.STRING,
          description:
            "Users and stakeholders mentioned in the request, noting any unstated audience details.",
        },
        recommendedNextSteps: {
          type: Type.STRING,
          description:
            "Numbered list (1., 2., 3.) of immediate discovery next steps.",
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
6. "projectBrief" must remain strictly grounded in confirmed facts under "confirmedScope" and explicitly list unconfirmed items under "openUnknownsAndConstraints" prefixed with "[To be confirmed]".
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

function validateAndNormalizeAnalysis(raw: unknown): BriefAnalysisResult {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    console.error("[BriefBridge] Parsed Gemini payload is not an object:", {
      payloadType: Array.isArray(raw) ? "array" : typeof raw,
    });
    throw new Error("Model response was not a valid JSON object.");
  }

  const data = raw as Record<string, unknown>;

  const rawConfirmed = data.confirmedRequirements;
  const rawMissing = data.missingDetails ?? data.missingOrUnclearDetails;
  const rawQuestions = data.clientQuestions ?? data.questionsToAskClient;
  const rawBrief = data.projectBrief ?? data.structuredProjectBrief;

  if (
    !Array.isArray(rawConfirmed) ||
    !Array.isArray(rawMissing) ||
    !Array.isArray(rawQuestions) ||
    !rawBrief ||
    typeof rawBrief !== "object" ||
    Array.isArray(rawBrief)
  ) {
    console.error("[BriefBridge] Model response missing expected top-level keys:", {
      receivedKeys: Object.keys(data),
      hasConfirmedRequirements: Array.isArray(rawConfirmed),
      hasMissingDetails: Array.isArray(rawMissing),
      hasClientQuestions: Array.isArray(rawQuestions),
      hasProjectBrief: Boolean(
        rawBrief && typeof rawBrief === "object" && !Array.isArray(rawBrief)
      ),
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

  const briefRaw = rawBrief as Record<string, unknown>;
  const projectBrief: StructuredProjectBrief = {
    projectTitle: isNonEmptyString(briefRaw.projectTitle)
      ? briefRaw.projectTitle.trim()
      : "Client Project Discovery Brief",
    executiveSummary: isNonEmptyString(briefRaw.executiveSummary)
      ? briefRaw.executiveSummary.trim()
      : "",
    confirmedScope: isNonEmptyString(briefRaw.confirmedScope)
      ? briefRaw.confirmedScope.trim()
      : "",
    openUnknownsAndConstraints: isNonEmptyString(
      briefRaw.openUnknownsAndConstraints
    )
      ? briefRaw.openUnknownsAndConstraints.trim()
      : "",
    targetAudienceAndStakeholders: isNonEmptyString(
      briefRaw.targetAudienceAndStakeholders
    )
      ? briefRaw.targetAudienceAndStakeholders.trim()
      : "To be confirmed during client discovery.",
    recommendedNextSteps: isNonEmptyString(briefRaw.recommendedNextSteps)
      ? briefRaw.recommendedNextSteps.trim()
      : "1. Review clarification questions with the client.\n2. Confirm scope boundaries and target timeline.",
  };

  if (
    missingDetails.length === 0 ||
    clientQuestions.length === 0 ||
    !projectBrief.executiveSummary ||
    !projectBrief.confirmedScope
  ) {
    console.error("[BriefBridge] Normalized Gemini payload had empty required content:", {
      confirmedCount: confirmedRequirements.length,
      missingCount: missingDetails.length,
      questionsCount: clientQuestions.length,
      hasExecutiveSummary: Boolean(projectBrief.executiveSummary),
      hasConfirmedScope: Boolean(projectBrief.confirmedScope),
    });
    throw new Error(
      "Model response returned incomplete brief fields. Please try analyzing again."
    );
  }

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
  const sentences = requestText
    .split(/(?<=[.!?])\s+|\n+/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 10)
    .slice(0, 5);

  const confirmedRequirements: ConfirmedRequirement[] =
    sentences.length > 0
      ? sentences.map((sentence) => ({
          requirement: `Client explicitly stated: ${sentence.replace(/[.!?]+$/, "")}.`,
          sourceQuote:
            sentence.length > 110
              ? `${sentence.slice(0, 107)}...`
              : sentence,
        }))
      : [
          {
            requirement: "Client submitted an initial exploratory project note.",
            sourceQuote: requestText.trim().slice(0, 100),
          },
        ];

  const missingDetails: MissingDetail[] = [
    {
      area: "Target Timeline & Milestones",
      detail:
        "No concrete launch date, review checkpoints, or phasing expectations are confirmed.",
      impact: "Prevents building an accurate delivery schedule or staffing plan.",
    },
    {
      area: "Budget & Commercial Constraints",
      detail:
        "Approved budget range or fixed-bid vs. phased investment limits are not specified.",
      impact:
        "Determines build vs. buy recommendations and overall feature prioritization.",
    },
    {
      area: "Technical & Integration Boundaries",
      detail:
        "Existing systems, hosting preferences, authentication, and data migration needs are unspecified.",
      impact: "Directly governs architecture, security model, and QA effort.",
    },
    {
      area: "Measurable Success Criteria",
      detail:
        "No target KPIs or acceptance criteria are defined for project sign-off.",
      impact: "Creates risk of misaligned expectations at final handoff.",
    },
  ];

  const clientQuestions: ClarificationQuestion[] = [
    {
      question:
        "What is your target launch window or hard external deadline, and is a phased rollout an option?",
      reason: "Aligns scope against realistic delivery milestones.",
      priority: "High",
    },
    {
      question: "What budget range has been allocated for this initiative?",
      reason: "Frames architecture and third-party tool choices early.",
      priority: "High",
    },
    {
      question:
        "Which existing tools, databases, or platforms must this solution connect with on day one?",
      reason: "Identifies integration dependencies and potential API bottlenecks.",
      priority: "High",
    },
    {
      question:
        "Who are the primary end users and internal decision-makers who will review and approve deliverables?",
      reason: "Clarifies user personas and stakeholder sign-off ownership.",
      priority: "Medium",
    },
    {
      question:
        "How will your team measure whether this project is successful 90 days after launch?",
      reason: "Establishes concrete acceptance criteria.",
      priority: "Medium",
    },
  ];

  const bulletScope = confirmedRequirements
    .map(
      (item) =>
        `• ${item.requirement.replace(/^Client explicitly stated:\s*/i, "")}`
    )
    .join("\n");

  return {
    confirmedRequirements,
    missingDetails,
    clientQuestions,
    projectBrief: {
      projectTitle: "Sample Discovery Project Brief (Demo Mode)",
      executiveSummary:
        "Initial structured brief generated in Demo Mode from the submitted client note. Confirmed statements are preserved verbatim below, while unstated timeline, budget, and technical details are flagged for discovery.",
      confirmedScope: bulletScope,
      openUnknownsAndConstraints:
        "• [To be confirmed] Target launch date and milestone cadence\n• [To be confirmed] Budget range and phasing boundaries\n• [To be confirmed] Required third-party integrations and hosting environment\n• [To be confirmed] Quantitative success metrics and sign-off owners",
      targetAudienceAndStakeholders:
        "Primary End Users & Approvers: [To be confirmed during client discovery call].",
      recommendedNextSteps:
        "1. Share the clarification questions above with the client prior to estimating.\n2. Confirm technical dependencies and mandatory launch deadlines.\n3. Lock confirmed v1 scope before moving into design or engineering.",
    },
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
      return validateAndNormalizeAnalysis(parsed);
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
