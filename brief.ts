export interface ConfirmedRequirement {
  requirement: string;
  sourceQuote: string;
}

export interface MissingDetail {
  area: string;
  detail: string;
  impact: string;
}

export interface ClarificationQuestion {
  question: string;
  reason: string;
  priority: "High" | "Medium";
}

export interface StructuredProjectBrief {
  projectTitle: string;
  executiveSummary: string;
  confirmedScope: string;
  openUnknownsAndConstraints: string;
  targetAudienceAndStakeholders: string;
  recommendedNextSteps: string;
}

export interface BriefAnalysisResult {
  confirmedRequirements: ConfirmedRequirement[];
  missingDetails: MissingDetail[];
  clientQuestions: ClarificationQuestion[];
  projectBrief: StructuredProjectBrief;
}

export interface AnalyzeBriefResponse extends BriefAnalysisResult {
  mode: "live" | "demo";
  notice?: string;
}

export interface SampleRequestScenario {
  id: string;
  label: string;
  context: string;
  requestText: string;
}
