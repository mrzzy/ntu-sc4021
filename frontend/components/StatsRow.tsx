import type { SearchHit } from "@/types/search";

interface StatsRowProps {
  hits: SearchHit[];
  found: number;
  searchTimeMs: number;
}

// ── Word cloud ────────────────────────────────────────────────────────────────

const STOPWORDS = new Set([
  "the","a","an","and","or","but","in","on","at","to","for","of","with","it",
  "is","are","was","be","i","you","my","that","this","not","have","has","can",
  "do","as","by","from","they","we","its","so","if","more","also","very","than",
  "just","use","using","used","when","which","been","will","would","could",
  "should","their","there","like","get","your","our","about","what","how",
  "been","has","had","were","one","all","its","into","than","then","them",
]);

function buildWordCloud(hits: SearchHit[]) {
  const freq: Record<string, number> = {};
  hits.forEach(({ document: doc }) => {
    (doc.chunk_text.toLowerCase().match(/\b[a-z]{4,}\b/g) ?? []).forEach((w) => {
      if (!STOPWORDS.has(w)) freq[w] = (freq[w] ?? 0) + 1;
    });
  });
  return Object.entries(freq)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 20)
    .map(([word, count]) => ({ word, count }));
}

// ── Polarity donut (CSS conic-gradient, no library) ───────────────────────────

function PolarityDonut({ positive, negative }: { positive: number; negative: number }) {
  const total = positive + negative;
  if (total === 0) return <div className="w-20 h-20 rounded-full bg-gray-100" />;

  const posPct = (positive / total) * 100;

  return (
    <div
      className="w-20 h-20 rounded-full shrink-0"
      style={{
        background: `conic-gradient(
          #22c55e 0% ${posPct}%,
          #ef4444 ${posPct}% 100%
        )`,
        WebkitMask: "radial-gradient(circle, transparent 38%, black 39%)",
        mask:       "radial-gradient(circle, transparent 38%, black 39%)",
      }}
    />
  );
}

// ── Main component ────────────────────────────────────────────────────────────

export default function StatsRow({ hits, found, searchTimeMs }: StatsRowProps) {
  const wordCloud = buildWordCloud(hits);
  const maxCount  = wordCloud[0]?.count ?? 1;

  const positive = hits.filter((h) => h.document.polarity === "positive").length;
  const negative = hits.filter((h) => h.document.polarity === "negative").length;

  const WORD_COLORS = [
    "text-violet-600", "text-gray-500", "text-indigo-500",
    "text-gray-700",   "text-violet-400",
  ];

  return (
    <div className="grid grid-cols-3 gap-4 mb-6 p-1">

      {/* ── Word Cloud ── */}
      <div className="bg-white border border-gray-100 rounded-2xl p-5 shadow-sm">
        <p className="text-xs font-semibold text-gray-400 tracking-widest uppercase mb-3">
          Word Cloud
        </p>
        <div className="flex flex-wrap gap-x-2 gap-y-1 leading-snug">
          {wordCloud.map(({ word, count }, i) => {
            const size = 0.65 + (count / maxCount) * 0.7;
            return (
              <span
                key={word}
                className={`${WORD_COLORS[i % WORD_COLORS.length]}`}
                style={{ fontSize: `${size}rem` }}
              >
                {word}
              </span>
            );
          })}
        </div>
      </div>

      {/* ── Polarity Distribution ── */}
      <div className="bg-white border border-gray-100 rounded-2xl p-5 shadow-sm">
        <p className="text-xs font-semibold text-gray-400 tracking-widest uppercase mb-3">
          Polarity Distribution
        </p>
        <div className="flex items-center gap-5">
          <PolarityDonut positive={positive} negative={negative} />
          <div className="space-y-2 text-sm">
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-green-500 shrink-0" />
              <span className="text-gray-600">
                Positive <span className="font-medium text-gray-800">({positive})</span>
              </span>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-red-500 shrink-0" />
              <span className="text-gray-600">
                Negative <span className="font-medium text-gray-800">({negative})</span>
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* ── Avg Query Speed ── */}
      <div className="bg-white border border-gray-100 rounded-2xl p-5 shadow-sm">
        <p className="text-xs font-semibold text-gray-400 tracking-widest uppercase mb-3">
          Avg Query Speed
        </p>
        <div className="flex items-baseline gap-1.5">
          <svg
            className="w-4 h-4 text-gray-400 shrink-0 self-center"
            fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}
          >
            <circle cx="12" cy="12" r="10" />
            <polyline points="12 6 12 12 16 14" />
          </svg>
          <span className="text-4xl font-bold text-gray-900">{searchTimeMs}</span>
          <span className="text-sm text-gray-400">ms</span>
        </div>
        <p className="text-xs text-gray-400 mt-1">across {found} results</p>
      </div>

    </div>
  );
}