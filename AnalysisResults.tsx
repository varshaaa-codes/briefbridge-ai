import {
  AlertCircle,
  Check,
  CheckCircle2,
  ClipboardCopy,
  Eraser,
  HelpCircle,
  RotateCcw,
} from "lucide-react";
import { useEffect, useState } from "react";
import { formatStructuredBriefAsText } from "../lib/briefFormatter.ts";
import { copyToClipboard } from "../lib/clipboard.ts";
import type {
  BriefAnalysisResult,
  StructuredProjectBrief,
} from "../types/brief.ts";

interface AnalysisResultsProps {
  analysis: BriefAnalysisResult;
  mode: "live" | "demo";
  notice?: string;
  editedBrief: StructuredProjectBrief;
  onUpdateBriefField: (
    field: keyof StructuredProjectBrief,
    value: string
  ) => void;
  onResetBriefEdits: () => void;
  onClear: () => void;
}

export function AnalysisResults({
  analysis,
  mode,
  notice,
  editedBrief,
  onUpdateBriefField,
  onResetBriefEdits,
  onClear,
}: AnalysisResultsProps) {
  const [copiedBrief, setCopiedBrief] = useState(false);
  const [copiedQuestions, setCopiedQuestions] = useState(false);

  const isBriefModified =
    JSON.stringify(editedBrief) !== JSON.stringify(analysis.projectBrief);

  useEffect(() => {
    setCopiedBrief(false);
    setCopiedQuestions(false);
  }, [analysis]);

  const handleCopyBrief = async () => {
    const formatted = formatStructuredBriefAsText(editedBrief);
    const ok = await copyToClipboard(formatted);
    if (ok) {
      setCopiedBrief(true);
      setTimeout(() => setCopiedBrief(false), 2200);
    }
  };

  const handleCopyQuestions = async () => {
    const text = analysis.clientQuestions
      .map((item, idx) => {
        const cleanQuestion = item.question
          .replace(/^\s*\d+[.)]\s*/, "")
          .replace(/\s+/g, " ")
          .trim();
        return `${idx + 1}. ${cleanQuestion}`;
      })
      .join("\n");
    const ok = await copyToClipboard(text);
    if (ok) {
      setCopiedQuestions(true);
      setTimeout(() => setCopiedQuestions(false), 2200);
    }
  };

  return (
    <section
      id="brief-results"
      aria-label="Brief analysis results"
      className="space-y-5"
    >
      {/* Results Section Header & Mode Notice */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-slate-900">
            Discovery Breakdown & Brief
          </h2>
          <p className="text-sm text-slate-500">
            {mode === "demo"
              ? notice ||
                "Demo Mode · Sample structured results shown because live AI is not configured."
              : "Generated from client input · Only explicit client statements are marked confirmed."}
          </p>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={handleCopyBrief}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-xl transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 cursor-pointer"
          >
            {copiedBrief ? (
              <>
                <Check className="w-4 h-4" aria-hidden="true" />
                <span>Brief Copied</span>
              </>
            ) : (
              <>
                <ClipboardCopy className="w-4 h-4" aria-hidden="true" />
                <span>Copy Brief</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={onClear}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-sm font-medium text-slate-600 hover:text-slate-900 bg-white hover:bg-slate-50 border border-slate-200 rounded-xl transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 cursor-pointer"
          >
            <Eraser className="w-4 h-4" aria-hidden="true" />
            <span>Clear</span>
          </button>
        </div>
      </div>

      {/* 4 Separate Cards Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
        {/* Card 1: Confirmed Requirements */}
        <article className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
          <header className="px-6 py-4 bg-blue-50/40 border-b border-slate-200 flex items-start justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <CheckCircle2
                  className="w-4 h-4 text-emerald-600 shrink-0"
                  aria-hidden="true"
                />
                <h3 className="text-base font-bold text-slate-900">
                  Confirmed Requirements
                </h3>
              </div>
              <p className="text-xs text-slate-500 font-mono tabular-nums">
                {analysis.confirmedRequirements.length} verified{" "}
                {analysis.confirmedRequirements.length === 1 ? "fact" : "facts"}{" "}
                · Explicitly stated
              </p>
            </div>
          </header>

          <div className="px-6 py-2">
            {analysis.confirmedRequirements.length === 0 ? (
              <p className="py-5 text-sm text-slate-600 leading-relaxed">
                No concrete, verifiable requirements were explicitly stated in
                the client request. Review the Missing or Unclear Details card
                before committing scope.
              </p>
            ) : (
              <ul className="divide-y divide-slate-100">
                {analysis.confirmedRequirements.map((item, idx) => (
                  <li key={idx} className="py-4 space-y-1.5">
                    <p className="text-sm font-medium text-slate-900 leading-relaxed">
                      {item.requirement}
                    </p>
                    {item.sourceQuote && (
                      <p className="text-xs text-slate-500 leading-relaxed">
                        <span className="font-medium text-slate-600">
                          Client quote:
                        </span>{" "}
                        “{item.sourceQuote}”
                      </p>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </article>

        {/* Card 2: Missing or Unclear Details */}
        <article className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
          <header className="px-6 py-4 bg-blue-50/40 border-b border-slate-200 flex items-start justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <AlertCircle
                  className="w-4 h-4 text-amber-600 shrink-0"
                  aria-hidden="true"
                />
                <h3 className="text-base font-bold text-slate-900">
                  Missing or Unclear Details
                </h3>
              </div>
              <p className="text-xs text-slate-500 font-mono tabular-nums">
                {analysis.missingDetails.length} open{" "}
                {analysis.missingDetails.length === 1 ? "gap" : "gaps"}{" "}
                · Not assumed
              </p>
            </div>
          </header>

          <div className="px-6 py-2">
            <ul className="divide-y divide-slate-100">
              {analysis.missingDetails.map((gap, idx) => (
                <li key={idx} className="py-4 space-y-1.5">
                  <p className="text-sm font-semibold text-slate-900">
                    {gap.area}
                  </p>
                  <p className="text-sm text-slate-700 leading-relaxed">
                    {gap.detail}
                  </p>
                  <p className="text-xs text-slate-500 leading-relaxed">
                    <span className="font-medium text-amber-700">Impact:</span>{" "}
                    {gap.impact}
                  </p>
                </li>
              ))}
            </ul>
          </div>
        </article>

        {/* Card 3: Questions to Ask the Client */}
        <article className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
          <header className="px-4 sm:px-6 py-4 bg-blue-50/40 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-1 min-w-0">
              <div className="flex items-center gap-2">
                <HelpCircle
                  className="w-4 h-4 text-blue-600 shrink-0"
                  aria-hidden="true"
                />
                <h3 className="text-base font-bold text-slate-900">
                  Questions to Ask the Client
                </h3>
              </div>
              <p className="text-xs text-slate-500 font-mono tabular-nums">
                {analysis.clientQuestions.length} clarification{" "}
                {analysis.clientQuestions.length === 1
                  ? "question"
                  : "questions"}
              </p>
            </div>

            <button
              type="button"
              onClick={handleCopyQuestions}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 hover:text-slate-900 bg-white hover:bg-slate-50 border border-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 cursor-pointer"
            >
              {copiedQuestions ? (
                <>
                  <Check
                    className="w-3.5 h-3.5 text-emerald-600"
                    aria-hidden="true"
                  />
                  <span>Copied</span>
                </>
              ) : (
                <>
                  <ClipboardCopy className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Copy List</span>
                </>
              )}
            </button>
          </header>

          <div className="p-4 sm:p-6">
            <ol className="space-y-3.5">
              {analysis.clientQuestions.map((item, idx) => {
                const cleanQuestion = item.question
                  .replace(/^\s*\d+[.)]\s*/, "")
                  .trim();
                return (
                  <li
                    key={idx}
                    className="rounded-xl border border-slate-200/90 bg-slate-50/50 p-4 sm:p-4.5 space-y-3"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-start gap-3 min-w-0">
                        <span className="font-mono text-xs font-semibold text-blue-700 tabular-nums shrink-0 pt-0.5 min-w-[1.6rem]">
                          {String(idx + 1).padStart(2, "0")}.
                        </span>
                        <p className="text-sm font-medium text-slate-900 leading-relaxed break-words">
                          {cleanQuestion}
                        </p>
                      </div>
                    </div>

                    <div className="pt-2.5 border-t border-slate-200/70 flex flex-col gap-1.5 sm:pl-9">
                      <div className="text-xs font-semibold">
                        <span
                          className={
                            item.priority === "High"
                              ? "text-blue-700"
                              : "text-slate-600"
                          }
                        >
                          {item.priority} Priority
                        </span>
                      </div>
                      <p className="text-xs text-slate-600 leading-relaxed">
                        {item.reason}
                      </p>
                    </div>
                  </li>
                );
              })}
            </ol>
          </div>
        </article>

        {/* Card 4: Structured Project Brief (Editable) */}
        <article className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
          <header className="px-6 py-4 bg-blue-50/60 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-1">
              <h3 className="text-base font-bold text-slate-900">
                Structured Project Brief
              </h3>
              <p className="text-xs text-slate-500">
                Editable draft · {isBriefModified ? "Edited by you" : "Ready to customize and copy"}
              </p>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {isBriefModified && (
                <button
                  type="button"
                  onClick={onResetBriefEdits}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 bg-white hover:bg-slate-50 border border-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" aria-hidden="true" />
                  <span>Reset</span>
                </button>
              )}
              <button
                type="button"
                onClick={handleCopyBrief}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 cursor-pointer"
              >
                {copiedBrief ? (
                  <>
                    <Check className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Copied Brief</span>
                  </>
                ) : (
                  <>
                    <ClipboardCopy className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Copy Brief</span>
                  </>
                )}
              </button>
            </div>
          </header>

          <div className="px-4 sm:px-6 py-4 divide-y divide-slate-100">
            <div className="pb-4 space-y-1.5">
              <label
                htmlFor="brief-project-title"
                className="block text-xs font-semibold text-slate-600"
              >
                Project Title
              </label>
              <textarea
                id="brief-project-title"
                rows={2}
                value={editedBrief.projectTitle ?? ""}
                onChange={(e) =>
                  onUpdateBriefField("projectTitle", e.target.value)
                }
                className="w-full text-base font-bold text-slate-900 bg-slate-50/50 border border-slate-200/80 hover:border-slate-300 focus:border-blue-500 focus:bg-white rounded-xl px-3.5 py-2.5 focus:outline-none focus:ring-2 focus:ring-blue-500/15 resize-y transition-colors"
              />
            </div>

            <div className="py-4 space-y-1.5">
              <label
                htmlFor="brief-executive-summary"
                className="block text-xs font-semibold text-slate-600"
              >
                Executive Summary
              </label>
              <textarea
                id="brief-executive-summary"
                rows={3}
                value={editedBrief.executiveSummary ?? ""}
                onChange={(e) =>
                  onUpdateBriefField("executiveSummary", e.target.value)
                }
                className="w-full text-sm leading-relaxed text-slate-800 bg-slate-50/50 border border-slate-200/80 hover:border-slate-300 focus:border-blue-500 focus:bg-white rounded-xl px-3.5 py-2.5 focus:outline-none focus:ring-2 focus:ring-blue-500/15 resize-y transition-colors"
              />
            </div>

            <div className="py-4 space-y-1.5">
              <label
                htmlFor="brief-confirmed-scope"
                className="block text-xs font-semibold text-slate-600"
              >
                Confirmed Scope
              </label>
              <textarea
                id="brief-confirmed-scope"
                rows={5}
                value={editedBrief.confirmedScope ?? ""}
                onChange={(e) =>
                  onUpdateBriefField("confirmedScope", e.target.value)
                }
                className="w-full text-sm leading-relaxed text-slate-800 bg-slate-50/50 border border-slate-200/80 hover:border-slate-300 focus:border-blue-500 focus:bg-white rounded-xl px-3.5 py-2.5 focus:outline-none focus:ring-2 focus:ring-blue-500/15 resize-y transition-colors"
              />
            </div>

            <div className="py-4 space-y-1.5">
              <label
                htmlFor="brief-open-unknowns"
                className="block text-xs font-semibold text-slate-600"
              >
                Open Unknowns & Constraints
              </label>
              <textarea
                id="brief-open-unknowns"
                rows={5}
                value={editedBrief.openUnknownsAndConstraints ?? ""}
                onChange={(e) =>
                  onUpdateBriefField(
                    "openUnknownsAndConstraints",
                    e.target.value
                  )
                }
                className="w-full text-sm leading-relaxed text-slate-800 bg-slate-50/50 border border-slate-200/80 hover:border-slate-300 focus:border-blue-500 focus:bg-white rounded-xl px-3.5 py-2.5 focus:outline-none focus:ring-2 focus:ring-blue-500/15 resize-y transition-colors"
              />
            </div>

            <div className="py-4 space-y-1.5">
              <label
                htmlFor="brief-stakeholders"
                className="block text-xs font-semibold text-slate-600"
              >
                Target Audience & Stakeholders
              </label>
              <textarea
                id="brief-stakeholders"
                rows={3}
                value={editedBrief.targetAudienceAndStakeholders ?? ""}
                onChange={(e) =>
                  onUpdateBriefField(
                    "targetAudienceAndStakeholders",
                    e.target.value
                  )
                }
                className="w-full text-sm leading-relaxed text-slate-800 bg-slate-50/50 border border-slate-200/80 hover:border-slate-300 focus:border-blue-500 focus:bg-white rounded-xl px-3.5 py-2.5 focus:outline-none focus:ring-2 focus:ring-blue-500/15 resize-y transition-colors"
              />
            </div>

            <div className="pt-4 space-y-1.5">
              <label
                htmlFor="brief-next-steps"
                className="block text-xs font-semibold text-slate-600"
              >
                Recommended Next Steps
              </label>
              <textarea
                id="brief-next-steps"
                rows={4}
                value={editedBrief.recommendedNextSteps ?? ""}
                onChange={(e) =>
                  onUpdateBriefField("recommendedNextSteps", e.target.value)
                }
                className="w-full text-sm leading-relaxed text-slate-800 bg-slate-50/50 border border-slate-200/80 hover:border-slate-300 focus:border-blue-500 focus:bg-white rounded-xl px-3.5 py-2.5 focus:outline-none focus:ring-2 focus:ring-blue-500/15 resize-y transition-colors"
              />
            </div>
          </div>
        </article>
      </div>
    </section>
  );
}
