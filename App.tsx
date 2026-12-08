import { AlertTriangle, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { AnalysisResults } from "./components/AnalysisResults.tsx";
import { EmptyOutputOverview } from "./components/EmptyOutputOverview.tsx";
import { RequestComposer } from "./components/RequestComposer.tsx";
import { ResultsSkeleton } from "./components/ResultsSkeleton.tsx";
import { TopBar } from "./components/TopBar.tsx";
import { SAMPLE_SCENARIOS } from "./data/sampleRequests.ts";
import { normalizeClientProjectBrief } from "./lib/normalizeBrief.ts";
import type {
  AnalyzeBriefResponse,
  StructuredProjectBrief,
} from "./types/brief.ts";

export default function App() {
  const [requestText, setRequestText] = useState("");
  const [activeSampleId, setActiveSampleId] = useState<string | null>(null);
  const [sampleCursor, setSampleCursor] = useState(0);
  const [aiConfigured, setAiConfigured] = useState<boolean | null>(null);

  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<AnalyzeBriefResponse | null>(null);
  const [editedBrief, setEditedBrief] =
    useState<StructuredProjectBrief | null>(null);

  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const resultsAnchorRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/status")
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { aiConfigured?: boolean } | null) => {
        if (!cancelled && data && typeof data.aiConfigured === "boolean") {
          setAiConfigured(data.aiConfigured);
        }
      })
      .catch(() => {
        // Ignore status probe error; /api/analyze will handle actual state
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const handleChangeText = (value: string) => {
    setRequestText(value);
    if (error) {
      setError(null);
    }
    const matchingScenario = SAMPLE_SCENARIOS.find(
      (s) => s.requestText.trim() === value.trim()
    );
    setActiveSampleId(matchingScenario ? matchingScenario.id : null);
  };

  const handleLoadSample = (scenarioId?: string) => {
    let targetScenario = SAMPLE_SCENARIOS[sampleCursor % SAMPLE_SCENARIOS.length];

    if (scenarioId) {
      const found = SAMPLE_SCENARIOS.find((s) => s.id === scenarioId);
      if (found) {
        targetScenario = found;
      }
    } else {
      setSampleCursor((prev) => (prev + 1) % SAMPLE_SCENARIOS.length);
    }

    setRequestText(targetScenario.requestText);
    setActiveSampleId(targetScenario.id);
    setError(null);
    textareaRef.current?.focus();
  };

  const handleClear = () => {
    setRequestText("");
    setActiveSampleId(null);
    setError(null);
    setResult(null);
    setEditedBrief(null);
    textareaRef.current?.focus();
  };

  const runAnalysis = async (options?: { demoMode?: boolean }) => {
    const trimmed = requestText.trim();
    if (!trimmed) {
      setError("Please enter a client project request before analyzing.");
      textareaRef.current?.focus();
      return;
    }

    if (trimmed.length < 15) {
      setError(
        "Please provide at least a short sentence (15+ characters) describing the client's request."
      );
      textareaRef.current?.focus();
      return;
    }

    setIsAnalyzing(true);
    setError(null);

    try {
      const response = await fetch("/api/analyze", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          requestText: trimmed,
          demoMode: options?.demoMode === true,
        }),
      });

      const rawText = await response.text();
      let payload: (Partial<AnalyzeBriefResponse> & { error?: string }) | null =
        null;

      if (rawText) {
        try {
          payload = JSON.parse(rawText) as Partial<AnalyzeBriefResponse> & {
            error?: string;
          };
        } catch (parseErr) {
          console.error(
            "[BriefBridge] Failed to parse server JSON response:",
            parseErr,
            "Status:",
            response.status,
            "Body preview:",
            rawText.slice(0, 300)
          );
        }
      }

      if (!response.ok) {
        setError(
          payload?.error ||
            `Server returned error status ${response.status}. Please try again.`
        );
        return;
      }

      const hasValidStructure =
        Boolean(payload) &&
        typeof payload === "object" &&
        Array.isArray(payload?.confirmedRequirements) &&
        Array.isArray(payload?.missingDetails) &&
        Array.isArray(payload?.clientQuestions) &&
        Boolean(payload?.projectBrief) &&
        typeof payload?.projectBrief === "object";

      if (!hasValidStructure || !payload?.projectBrief) {
        console.error(
          "[BriefBridge] Unexpected response structure from /api/analyze:",
          payload
        );
        setError(
          "Received an unexpected response format from the server. Please try again."
        );
        return;
      }

      const normalizedBrief = normalizeClientProjectBrief(
        payload.projectBrief,
        payload.confirmedRequirements ?? [],
        payload.missingDetails ?? [],
        payload.clientQuestions ?? []
      );

      const normalizedResponse: AnalyzeBriefResponse = {
        mode: payload.mode === "demo" ? "demo" : "live",
        notice: payload.notice,
        confirmedRequirements: payload.confirmedRequirements ?? [],
        missingDetails: payload.missingDetails ?? [],
        clientQuestions: payload.clientQuestions ?? [],
        projectBrief: normalizedBrief,
      };

      setResult(normalizedResponse);
      setEditedBrief({ ...normalizedBrief });

      requestAnimationFrame(() => {
        resultsAnchorRef.current?.scrollIntoView({
          behavior: "smooth",
          block: "start",
        });
      });
    } catch (networkErr) {
      console.error("[BriefBridge] Network error calling /api/analyze:", networkErr);
      setError(
        "Network error while contacting the analysis server. Please check your connection and try again."
      );
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleUpdateBriefField = (
    field: keyof StructuredProjectBrief,
    value: string
  ) => {
    setEditedBrief((prev) => (prev ? { ...prev, [field]: value } : prev));
  };

  const handleResetBriefEdits = () => {
    if (result) {
      setEditedBrief({ ...result.projectBrief });
    }
  };

  const hasContent =
    requestText.trim().length > 0 || result !== null || error !== null;

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      <TopBar onNewAnalysis={handleClear} hasContent={hasContent} />

      <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-8">
        <RequestComposer
          requestText={requestText}
          onChangeText={handleChangeText}
          onAnalyze={() => runAnalysis()}
          onLoadSample={handleLoadSample}
          onClear={handleClear}
          isAnalyzing={isAnalyzing}
          activeSampleId={activeSampleId}
          aiConfigured={aiConfigured}
          textareaRef={textareaRef}
        />

        {error && (
          <div
            role="alert"
            className="bg-red-50 border border-red-200 rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
          >
            <div className="flex items-start gap-3">
              <AlertTriangle
                className="w-5 h-5 text-red-600 shrink-0 mt-0.5"
                aria-hidden="true"
              />
              <div className="space-y-1">
                <p className="text-sm font-semibold text-red-900">
                  Analysis could not be completed
                </p>
                <p className="text-sm text-red-800 leading-relaxed">{error}</p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
              <button
                type="button"
                onClick={() => runAnalysis({ demoMode: true })}
                className="px-3 py-1.5 text-xs font-semibold text-red-900 bg-white hover:bg-red-100/70 border border-red-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Preview Demo Output
              </button>
              <button
                type="button"
                onClick={() => setError(null)}
                aria-label="Dismiss error"
                className="p-1.5 text-red-700 hover:text-red-900 hover:bg-red-100/60 rounded-lg transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        )}

        <div
          id="brief-results"
          ref={resultsAnchorRef}
          className="scroll-mt-20 space-y-8"
        >
          {isAnalyzing ? (
            <ResultsSkeleton />
          ) : result && editedBrief ? (
            <AnalysisResults
              analysis={result}
              mode={result.mode}
              notice={result.notice}
              editedBrief={editedBrief}
              onUpdateBriefField={handleUpdateBriefField}
              onResetBriefEdits={handleResetBriefEdits}
              onClear={handleClear}
            />
          ) : (
            <EmptyOutputOverview onLoadSample={() => handleLoadSample()} />
          )}
        </div>

        {/* Concise Methodology Strip when results are already shown */}
        {result && !isAnalyzing && (
          <section
            id="how-it-works"
            aria-label="BriefBridge methodology"
            className="bg-white border border-slate-200 rounded-2xl p-6"
          >
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div className="space-y-1">
                <p className="text-sm font-semibold text-slate-900">
                  Fact-First Extraction
                </p>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Only statements written by the client enter Confirmed
                  Requirements, paired with source quotes.
                </p>
              </div>
              <div className="space-y-1">
                <p className="text-sm font-semibold text-slate-900">
                  Zero Invented Scope
                </p>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Unstated budgets, deadlines, or technical details are flagged
                  as Missing Details rather than guessed.
                </p>
              </div>
              <div className="space-y-1">
                <p className="text-sm font-semibold text-slate-900">
                  Editable Handoff Brief
                </p>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Refine any section of the Structured Project Brief inline and
                  copy it cleanly for client or team review.
                </p>
              </div>
            </div>
          </section>
        )}
      </main>

      <footer className="border-t border-slate-200 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500">
          <p className="font-medium text-slate-700">
            BriefBridge AI · Turn Vague Ideas Into Clear Project Briefs
          </p>
          <p>Server-side structured brief analysis</p>
        </div>
      </footer>
    </div>
  );
}
