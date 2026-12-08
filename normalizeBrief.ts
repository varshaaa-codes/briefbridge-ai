import type {
  ClarificationQuestion,
  ConfirmedRequirement,
  MissingDetail,
  StructuredProjectBrief,
} from "../types/brief.ts";

function toCleanText(
  value: unknown,
  style: "plain" | "bullets" | "numbered" = "plain"
): string {
  if (typeof value === "string") {
    let text = value.trim();
    if (!text) return "";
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
        if (typeof entry === "string") return entry.trim();
        if (entry && typeof entry === "object") {
          const firstStr = Object.values(entry).find(
            (v): v is string => typeof v === "string" && v.trim().length > 0
          );
          return firstStr ? firstStr.trim() : "";
        }
        return "";
      })
      .filter((entry) => entry.length > 0);

    if (items.length === 0) return "";
    if (style === "bullets") {
      return items
        .map((item) =>
          item.startsWith("•") || item.startsWith("-") ? item : `• ${item}`
        )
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

function pickField(
  raw: Record<string, unknown>,
  keys: string[],
  style: "plain" | "bullets" | "numbered" = "plain"
): string {
  for (const key of keys) {
    if (key in raw) {
      const parsed = toCleanText(raw[key], style);
      if (parsed) return parsed;
    }
  }
  return "";
}

export function normalizeClientProjectBrief(
  rawBrief: unknown,
  confirmedRequirements: ConfirmedRequirement[],
  missingDetails: MissingDetail[],
  clientQuestions: ClarificationQuestion[]
): StructuredProjectBrief {
  let briefObj: Record<string, unknown> = {};

  if (typeof rawBrief === "string") {
    try {
      const parsed = JSON.parse(rawBrief);
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
        briefObj = parsed as Record<string, unknown>;
      }
    } catch {
      // Fall back to deterministic derivation below
    }
  } else if (rawBrief && typeof rawBrief === "object" && !Array.isArray(rawBrief)) {
    briefObj = rawBrief as Record<string, unknown>;
  }

  const fallbackTitle =
    confirmedRequirements[0]?.requirement
      ?.replace(/^Client explicitly stated:\s*/i, "")
      .replace(/\.$/, "")
      .slice(0, 80) || "Client Project Discovery Brief";

  const fallbackSummary =
    confirmedRequirements.length > 0
      ? `Project brief covering ${confirmedRequirements
          .slice(0, 2)
          .map((r) => r.requirement.replace(/\.$/, ""))
          .join("; ")}. ${missingDetails.length} open details remain to be confirmed before final scoping.`
      : "Initial discovery brief generated from the submitted client request. Open scope and constraint details require client confirmation.";

  const fallbackScope =
    confirmedRequirements.length > 0
      ? confirmedRequirements.map((r) => `• ${r.requirement}`).join("\n")
      : "• No concrete scope items confirmed yet; client clarification required.";

  const fallbackUnknowns =
    missingDetails.length > 0
      ? missingDetails
          .map((m) => `• [To be confirmed] ${m.area}: ${m.detail}`)
          .join("\n")
      : "• [To be confirmed] Target timeline, budget range, and technical constraints.";

  const fallbackAudience =
    "Unspecified in client request — confirm target audience and key stakeholders during discovery.";

  const fallbackNextSteps =
    clientQuestions.length > 0
      ? [
          `1. Share the ${clientQuestions.length} clarification questions with the client to resolve open unknowns.`,
          "2. Confirm target timeline, budget boundaries, and technical dependencies.",
          "3. Finalize the project brief with stakeholders before starting execution.",
        ].join("\n")
      : "1. Schedule a discovery call with the client.\n2. Confirm scope, timeline, and budget.\n3. Lock final project brief.";

  return {
    projectTitle:
      pickField(briefObj, ["projectTitle", "project_title", "title"]) ||
      fallbackTitle,
    executiveSummary:
      pickField(briefObj, ["executiveSummary", "executive_summary", "summary"]) ||
      fallbackSummary,
    confirmedScope:
      pickField(
        briefObj,
        ["confirmedScope", "confirmed_scope", "scope"],
        "bullets"
      ) || fallbackScope,
    openUnknownsAndConstraints:
      pickField(
        briefObj,
        [
          "openUnknownsAndConstraints",
          "open_unknowns_and_constraints",
          "openUnknowns",
          "open_unknowns",
          "unknowns",
          "constraints",
        ],
        "bullets"
      ) || fallbackUnknowns,
    targetAudienceAndStakeholders:
      pickField(briefObj, [
        "targetAudienceAndStakeholders",
        "target_audience_and_stakeholders",
        "targetAudience",
        "target_audience",
        "stakeholders",
      ]) || fallbackAudience,
    recommendedNextSteps:
      pickField(
        briefObj,
        ["recommendedNextSteps", "recommended_next_steps", "nextSteps", "next_steps"],
        "numbered"
      ) || fallbackNextSteps,
  };
}
