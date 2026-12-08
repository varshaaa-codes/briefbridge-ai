export function ResultsSkeleton() {
  const cardTitles = [
    "Confirmed Requirements",
    "Missing or Unclear Details",
    "Questions to Ask the Client",
    "Structured Project Brief",
  ];

  return (
    <section
      aria-label="Analyzing project request"
      aria-busy="true"
      className="space-y-4"
    >
      <div className="flex items-center justify-between text-sm text-slate-600">
        <span className="font-medium">
          Extracting explicitly stated facts, surfacing missing details, and
          drafting your project brief...
        </span>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {cardTitles.map((title) => (
          <div
            key={title}
            className="bg-white border border-slate-200 rounded-2xl p-6 space-y-5"
          >
            <div className="flex items-center justify-between pb-4 border-b border-slate-100">
              <div className="space-y-2">
                <p className="text-base font-semibold text-slate-900">{title}</p>
                <div className="h-3 w-36 bg-slate-100 rounded animate-pulse" />
              </div>
              <div className="h-8 w-24 bg-slate-100 rounded-lg animate-pulse" />
            </div>

            <div className="space-y-4">
              <div className="space-y-2">
                <div className="h-4 w-5/6 bg-slate-100 rounded animate-pulse" />
                <div className="h-3 w-2/3 bg-slate-50 rounded animate-pulse" />
              </div>
              <div className="space-y-2 pt-3 border-t border-slate-100">
                <div className="h-4 w-full bg-slate-100 rounded animate-pulse" />
                <div className="h-3 w-3/4 bg-slate-50 rounded animate-pulse" />
              </div>
              <div className="space-y-2 pt-3 border-t border-slate-100">
                <div className="h-4 w-4/5 bg-slate-100 rounded animate-pulse" />
                <div className="h-3 w-1/2 bg-slate-50 rounded animate-pulse" />
              </div>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
