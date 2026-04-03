import DOMPurify from "dompurify";
import type { SearchHit } from "@/types/search";

interface ResultCardProps {
  hit: SearchHit;
}

const POLARITY_STYLE = {
  positive: { dot: "bg-green-500", label: "text-green-700", bg: "bg-green-50" },
  negative: { dot: "bg-red-500", label: "text-red-700", bg: "bg-red-50" },
};

function formatDate(unix: number): string {
  return new Date(unix * 1000).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export default function ResultCard({ hit }: ResultCardProps) {
  const { document: doc, highlight } = hit;
  const snippet = highlight?.chunk_text?.snippet ?? doc.chunk_text;

  const safeSnippet =
    typeof window !== "undefined"
      ? DOMPurify.sanitize(snippet)
      : snippet.replace(/<(?!\/?mark\b)[^>]*>/g, "");

  const style = POLARITY_STYLE[doc.polarity];

  return (
    <article className="bg-white rounded-xl border border-gray-100 shadow-sm hover:shadow-md transition-shadow overflow-hidden flex">
      {/* Left accent border — green for positive, red for negative */}
      <div className={`w-1 shrink-0 ${style.dot}`} />

      <div className="flex flex-col gap-3 p-5 flex-1 min-w-0">
        {/* Row 1: Author + polarity badge */}
        <div className="flex items-start justify-between gap-2">
          <h3 className="text-sm font-semibold text-gray-900 leading-tight">
            {doc.author || "Unknown"}
          </h3>
          <span
            className={`flex items-center gap-1 text-xs font-medium px-2 py-0.5 rounded-full shrink-0 ${style.label} ${style.bg}`}
          >
            <span className={`w-1.5 h-1.5 rounded-full ${style.dot}`} />
            {doc.polarity.charAt(0).toUpperCase() + doc.polarity.slice(1)}
          </span>
        </div>

        {/* Row 2: Subjectivity pill + date */}
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-xs font-medium text-violet-700 bg-violet-50 px-2.5 py-0.5 rounded-full capitalize">
            {doc.subjectivity}
          </span>
          <span className="text-xs text-gray-400">
            {formatDate(doc.created_at)}
          </span>
        </div>

        {/* Row 3: Highlighted snippet */}
        <p
          className="text-sm text-gray-600 leading-relaxed line-clamp-3
                     [&_mark]:bg-violet-100 [&_mark]:text-violet-800
                     [&_mark]:rounded [&_mark]:px-0.5"
          dangerouslySetInnerHTML={{ __html: safeSnippet }}
        />

        {/* Row 4: Tags */}
        {(doc.tag_list ?? []).length > 0 && (
          <div className="flex flex-wrap gap-1 mt-auto pt-1">
            {(doc.tag_list ?? []).slice(0, 4).map((tag) => (
              <span
                key={tag}
                className="text-xs text-gray-500 bg-gray-100 px-2 py-0.5 rounded-md"
              >
                {tag}
              </span>
            ))}
          </div>
        )}
      </div>
    </article>
  );
}
