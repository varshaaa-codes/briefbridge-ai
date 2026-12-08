import { FileText } from "lucide-react";

interface EmptyOutputOverviewProps {
  onLoadSample: () => void;
}

const OUTPUT_STAGES = [
  {
    index: "01.",
    title: "Confirmed Requirements",
    description:
      "Extracts only facts explicitly written by the client, anchored to verbatim quotes so nothing is assumed.",
  },
  {
    index: "02.",
    title: "Missing or Unclear Details",
    description:
      "Surfaces unstated deadlines, budget gaps, integration unknowns, and scope ambiguities before estimation.",
  },
  {
    index: "03.",
    title: "Questions to Ask the Client",
    description:
      "Drafts prioritized discovery questions you can copy directly into your follow-up email or call agenda.",
  },
  {
    index: "04.",
    title: "Structured Project Brief",
    description:
      "Builds a clean, editable brief separating confirmed scope from open placeholders ready to copy and share.",
  },
];

export function EmptyOutputOverview({
  onLoadSample,
}: EmptyOutputOverviewProps) {
  return (
    <section
      id="how-it-works"
      aria-labelledby="overview-heading"
      className="space-y-4 pt-2"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <h2
            id="overview-heading"
            className="text-lg font-bold tracking-tight text-slate-900"
          >
            Four-Card Discovery Output
          </h2>
          <p className="text-sm text-slate-500">
            Enter a request above or load a sample scenario to generate all four
            structured cards.
          </p>
        </div>

        <button
          type="button"
          onClick={onLoadSample}
          className="inline-flex items-center gap-2 text-sm font-semibold text-blue-600 hover:text-blue-700 transition-colors whitespace-nowrap shrink-0 self-start sm:self-auto cursor-pointer"
        >
          <FileText className="w-4 h-4" aria-hidden="true" />
          <span>Try a sample request</span>
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {OUTPUT_STAGES.map((stage) => (
          <div
            key={stage.index}
            className="bg-white border border-slate-200 rounded-2xl p-5 space-y-2"
          >
            <p className="text-xs font-mono font-medium text-blue-700 tabular-nums">
              {stage.index}
            </p>
            <h3 className="text-sm font-bold text-slate-900">{stage.title}</h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              {stage.description}
            </p>
          </div>
        ))}
      </div>
    </section>
  );
}
