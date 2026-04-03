import type { SearchHit, FacetCount } from "@/types/search";

interface StatsRowProps {
  hits: SearchHit[];
  found: number;
  searchTimeMs: number;
  facetCounts: FacetCount[];
}

const STOPWORDS = new Set([
  "the",
  "a",
  "an",
  "and",
  "or",
  "but",
  "in",
  "on",
  "at",
  "to",
  "for",
  "of",
  "with",
  "it",
  "is",
  "are",
  "was",
  "be",
  "i",
  "you",
  "my",
  "that",
  "this",
  "not",
  "have",
  "has",
  "can",
  "do",
  "as",
  "by",
  "from",
  "they",
  "we",
  "its",
  "so",
  "if",
  "more",
  "also",
  "very",
  "than",
  "just",
  "use",
  "using",
  "used",
  "when",
  "which",
  "been",
  "will",
  "would",
  "could",
  "should",
  "their",
  "there",
  "like",
  "get",
  "your",
  "our",
  "about",
  "what",
  "how",
  "had",
  "were",
  "one",
  "all",
  "into",
  "then",
  "them",
]);

function buildWordCloud(hits: SearchHit[]) {
  const freq: Record<string, number> = {};
  hits.forEach(({ document: doc }) => {
    (doc.chunk_text.toLowerCase().match(/\b[a-z]{4,}\b/g) ?? []).forEach(
      (w) => {
        if (!STOPWORDS.has(w)) freq[w] = (freq[w] ?? 0) + 1;
      },
    );
  });
  return Object.entries(freq)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 60)
    .map(([word, count]) => ({ word, count }));
}

function getFacetCounts(facetCounts: FacetCount[], field: string) {
  return facetCounts.find((f) => f.field_name === field)?.counts ?? [];
}

interface DonutSlice {
  value: string;
  count: number;
  color: string;
}

function DonutChart({ slices }: { slices: DonutSlice[] }) {
  const total = slices.reduce((s, x) => s + x.count, 0);
  if (total === 0)
    return <div className="w-20 h-20 rounded-full bg-gray-100" />;

  let cumPct = 0;
  const gradient = slices
    .map(({ count, color }) => {
      const pct = (count / total) * 100;
      const segment = `${color} ${cumPct}% ${cumPct + pct}%`;
      cumPct += pct;
      return segment;
    })
    .join(", ");

  return (
    <div
      className="w-20 h-20 rounded-full shrink-0"
      style={{
        background: `conic-gradient(${gradient})`,
        WebkitMask: "radial-gradient(circle, transparent 38%, black 39%)",
        mask: "radial-gradient(circle, transparent 38%, black 39%)",
      }}
    />
  );
}

export default function StatsRow({
  hits,
  found,
  searchTimeMs,
  facetCounts,
}: StatsRowProps) {
  const wordCloud = buildWordCloud(hits);
  const maxCount = wordCloud[0]?.count ?? 1;

  const polarityCounts = getFacetCounts(facetCounts, "polarity");
  const positiveCount =
    polarityCounts.find((c) => c.value === "positive")?.count ?? 0;
  const negativeCount =
    polarityCounts.find((c) => c.value === "negative")?.count ?? 0;

  const subjectivityCounts = getFacetCounts(facetCounts, "subjectivity");
  const subjectiveCount =
    subjectivityCounts.find((c) => c.value === "subjective")?.count ?? 0;
  const objectiveCount =
    subjectivityCounts.find((c) => c.value === "objective")?.count ?? 0;

  const tagCounts = Object.values(
    getFacetCounts(facetCounts, "tag_list").reduce<
      Record<string, { value: string; count: number }>
    >((acc, { value, count }) => {
      const key = value.toLowerCase().trim();
      if (!acc[key]) acc[key] = { value, count };
      else acc[key].count += count;
      return acc;
    }, {}),
  )
    .sort((a, b) => b.count - a.count)
    .slice(0, 8);
  const maxTagCount = tagCounts[0]?.count ?? 1;

  const WORD_COLORS = [
    "text-violet-600",
    "text-gray-500",
    "text-indigo-500",
    "text-gray-700",
    "text-violet-400",
  ];

  return (
    <div className="space-y-4 mb-6">
      {/* ── Row 1: Polarity · Subjectivity · Query Speed ── */}
      <div className="grid grid-cols-3 gap-4">
        {/* Polarity */}
        <div className="bg-white border border-gray-100 rounded-2xl p-5 shadow-sm">
          <p className="text-xs font-semibold text-gray-400 tracking-widest uppercase mb-3">
            Polarity Distribution
          </p>
          <div className="flex items-center gap-4">
            <DonutChart
              slices={[
                { value: "positive", count: positiveCount, color: "#22c55e" },
                { value: "negative", count: negativeCount, color: "#ef4444" },
              ]}
            />
            <div className="space-y-2 text-sm">
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-green-500 shrink-0" />
                <span className="text-gray-600">
                  Positive{" "}
                  <span className="font-medium text-gray-800">
                    ({positiveCount})
                  </span>
                </span>
              </div>
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-red-500 shrink-0" />
                <span className="text-gray-600">
                  Negative{" "}
                  <span className="font-medium text-gray-800">
                    ({negativeCount})
                  </span>
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Subjectivity */}
        <div className="bg-white border border-gray-100 rounded-2xl p-5 shadow-sm">
          <p className="text-xs font-semibold text-gray-400 tracking-widest uppercase mb-3">
            Subjectivity
          </p>
          <div className="flex items-center gap-4">
            <DonutChart
              slices={[
                {
                  value: "subjective",
                  count: subjectiveCount,
                  color: "#8b5cf6",
                },
                { value: "objective", count: objectiveCount, color: "#06b6d4" },
              ]}
            />
            <div className="space-y-2 text-sm">
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-violet-500 shrink-0" />
                <span className="text-gray-600">
                  Subjective{" "}
                  <span className="font-medium text-gray-800">
                    ({subjectiveCount})
                  </span>
                </span>
              </div>
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-cyan-500 shrink-0" />
                <span className="text-gray-600">
                  Objective{" "}
                  <span className="font-medium text-gray-800">
                    ({objectiveCount})
                  </span>
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Query Speed */}
        <div className="bg-white border border-gray-100 rounded-2xl p-5 shadow-sm">
          <p className="text-xs font-semibold text-gray-400 tracking-widest uppercase mb-3">
            Avg Query Speed
          </p>
          <div className="flex items-baseline gap-1.5">
            <svg
              className="w-4 h-4 text-gray-400 shrink-0 self-center"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              strokeWidth={2}
            >
              <circle cx="12" cy="12" r="10" />
              <polyline points="12 6 12 12 16 14" />
            </svg>
            <span className="text-4xl font-bold text-gray-900">
              {searchTimeMs}
            </span>
            <span className="text-sm text-gray-400">ms</span>
          </div>
          <p className="text-xs text-gray-400 mt-1">across {found} results</p>
        </div>
      </div>

      {/* ── Row 2: Word Cloud · Tags ── */}
      <div className="grid grid-cols-2 gap-4">
        {/* Word Cloud */}
        <div className="bg-white border border-gray-100 rounded-2xl p-5 shadow-sm">
          <p className="text-xs font-semibold text-gray-400 tracking-widest uppercase mb-3">
            Word Cloud
          </p>
          <div className="flex flex-wrap gap-x-2 gap-y-1 leading-snug">
            {wordCloud.map(({ word, count }, i) => (
              <span
                key={word}
                className={WORD_COLORS[i % WORD_COLORS.length]}
                style={{ fontSize: `${0.65 + (count / maxCount) * 0.7}rem` }}
              >
                {word}
              </span>
            ))}
          </div>
        </div>

        {/* Tags bar chart */}
        {tagCounts.length > 0 && (
          <div className="bg-white border border-gray-100 rounded-2xl p-5 shadow-sm">
            <p className="text-xs font-semibold text-gray-400 tracking-widest uppercase mb-4">
              Top Tags
            </p>
            <div className="flex flex-col gap-2.5">
              {tagCounts.map(({ value, count }) => (
                <div key={value} className="flex items-center gap-3">
                  <span className="text-xs text-gray-600 w-24 shrink-0 truncate capitalize">
                    {value}
                  </span>
                  <div className="flex-1 h-2 bg-gray-100 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-violet-400 rounded-full transition-all duration-500"
                      style={{ width: `${(count / maxTagCount) * 100}%` }}
                    />
                  </div>
                  <span className="text-xs font-medium text-gray-500 w-6 text-right shrink-0">
                    {count}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}