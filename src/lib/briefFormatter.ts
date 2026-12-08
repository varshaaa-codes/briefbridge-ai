import type { StructuredProjectBrief } from "../types/brief.ts";

export function formatStructuredBriefAsText(
  brief: StructuredProjectBrief
): string {
  const sections = [
    "PROJECT BRIEF",
    `Project Title: ${brief.projectTitle.trim() || "Untitled Project"}`,
    "",
    "1. EXECUTIVE SUMMARY",
    brief.executiveSummary.trim(),
    "",
    "2. CONFIRMED SCOPE",
    brief.confirmedScope.trim(),
    "",
    "3. OPEN UNKNOWNS & CONSTRAINTS",
    brief.openUnknownsAndConstraints.trim(),
    "",
    "4. TARGET AUDIENCE & STAKEHOLDERS",
    brief.targetAudienceAndStakeholders.trim(),
    "",
    "5. RECOMMENDED NEXT STEPS",
    brief.recommendedNextSteps.trim(),
  ];

  return sections.join("\n");
}
