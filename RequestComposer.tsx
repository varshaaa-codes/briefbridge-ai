import { ArrowRight, Eraser, FileText, Loader2 } from "lucide-react";
import type { KeyboardEvent, RefObject } from "react";
import { SAMPLE_SCENARIOS } from "../data/sampleRequests.ts";

interface RequestComposerProps {
  requestText: string;
  onChangeText: (value: string) => void;
  onAnalyze: () => void;
  onLoadSample: (scenarioId?: string) => void;
  onClear: () => void;
  isAnalyzing: boolean;
  activeSampleId: string | null;
  aiConfigured: boolean | null;
  textareaRef: RefObject<HTMLTextAreaElement | null>;
}

export function RequestComposer({
  requestText,
  onChangeText,
  onAnalyze,
  onLoadSample,
  onClear,
  isAnalyzing,
  activeSampleId,
  aiConfigured,
  textareaRef,
}: RequestComposerProps) {
  const trimmedLength = requestText.trim().length;
  const wordCount = requestText.trim()
    ? requestText.trim().split(/\s+/).length
    : 0;

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
      e.preventDefault();
      if (!isAnalyzing) {
        onAnalyze();
      }
    }
  };

  return (
    <section
      id="analyzer"
      aria-labelledby="workspace-heading"
      className="space-y-6"
    >
      {/* Hero / Workspace Heading */}
      <div className="max-w-3xl space-y-2.5">
        <h1
          id="workspace-heading"
          className="text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 text-balance leading-[1.15]"
        >
          Turn Vague Ideas Into Clear Project Briefs
        </h1>
        <p className="text-base text-slate-600 leading-relaxed">
          Paste a messy client email, chat message, or discovery note. BriefBridge AI
          separates stated facts from missing details, prepares client clarification
          questions, and drafts an editable project brief.
        </p>
      </div>

      {/* Main Input Card */}
      <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
        {/* Card Header Bar */}
        <div className="px-5 sm:px-6 py-4 bg-blue-50/60 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <label
              htmlFor="client-request-input"
              className="text-sm font-semibold text-slate-900"
            >
              Client Project Request
            </label>
          </div>
          <div className="flex items-center gap-2 text-xs text-slate-500 font-mono tabular-nums">
            <span>{wordCount} words</span>
            <span aria-hidden="true">·</span>
            <span>{trimmedLength} chars</span>
          </div>
        </div>

        {/* Textarea Body */}
        <div className="p-5 sm:p-6 space-y-4">
          <textarea
            ref={textareaRef}
            id="client-request-input"
            value={requestText}
            onChange={(e) => onChangeText(e.target.value)}
            onKeyDown={handleKeyDown}
            disabled={isAnalyzing}
            rows={7}
            placeholder="Paste the client's raw request here — e.g. 'Hey team, we need to redo our website before Q3. Wholesalers can't easily reorder bulk items right now and we use Shopify and NetSuite...'"
            className="w-full min-h-[180px] resize-y rounded-xl border border-slate-200 bg-slate-50/40 px-4 py-3.5 text-[15px] leading-relaxed text-slate-900 placeholder:text-slate-400 focus:bg-white focus:border-blue-500 focus:outline-none focus:ring-4 focus:ring-blue-500/10 disabled:opacity-60 transition-colors"
          />

          {/* Sample Scenarios Bar */}
          <div
            id="samples"
            className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1"
          >
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => onLoadSample()}
                disabled={isAnalyzing}
                className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-lg border border-blue-200/80 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 disabled:opacity-50 cursor-pointer"
              >
                <FileText className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Load Sample Request</span>
              </button>

              <div
                role="group"
                aria-label="Sample client scenarios"
                className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg"
              >
                {SAMPLE_SCENARIOS.map((scenario) => {
                  const isActive = activeSampleId === scenario.id;
                  return (
                    <button
                      key={scenario.id}
                      type="button"
                      disabled={isAnalyzing}
                      onClick={() => onLoadSample(scenario.id)}
                      className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                        isActive
                          ? "bg-white text-slate-900 shadow-xs"
                          : "text-slate-600 hover:text-slate-900"
                      }`}
                    >
                      {scenario.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Primary & Secondary Actions */}
            <div className="flex items-center justify-end gap-2.5 shrink-0">
              <button
                type="button"
                onClick={onClear}
                disabled={isAnalyzing && !requestText}
                className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-slate-600 hover:text-slate-900 bg-white hover:bg-slate-50 border border-slate-200 rounded-xl transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 cursor-pointer"
              >
                <Eraser className="w-4 h-4" aria-hidden="true" />
                <span>Clear</span>
              </button>

              <button
                type="button"
                onClick={onAnalyze}
                disabled={isAnalyzing}
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 active:bg-blue-800 rounded-xl shadow-xs transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2 disabled:opacity-70 cursor-pointer min-w-[164px]"
              >
                {isAnalyzing ? (
                  <>
                    <Loader2
                      className="w-4 h-4 animate-spin"
                      aria-hidden="true"
                    />
                    <span>Analyzing Request...</span>
                  </>
                ) : (
                  <>
                    <span>Analyze Request</span>
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </>
                )}
              </button>
            </div>
          </div>

          {aiConfigured === false && (
            <p className="text-xs text-slate-600 pt-1">
              Demo Mode enabled: Live AI key is not configured on the server, so
              analyzing will produce grounded sample results.
            </p>
          )}
        </div>
      </div>
    </section>
  );
}
