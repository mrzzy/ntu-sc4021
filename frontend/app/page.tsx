"use client";

import { useState, useMemo } from "react";
import SearchBar from "@/components/SearchBar";
import ResultCard from "@/components/ResultCard";
import { fetchResults, PER_PAGE } from "@/lib/search";
import type { SearchHit, FacetCount } from "@/types/search";
import StatsRow from "@/components/StatsRow";

export default function Home() {
  const [results, setResults] = useState<SearchHit[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [searchTime, setSearchTime] = useState<number | null>(null);
  const [resultCount, setResultCount] = useState<number | null>(null);
  const [currentQuery, setCurrentQuery] = useState("");
  const [page, setPage] = useState(1);
  const [sentimentFilter, setSentimentFilter] = useState("all");
  const [activeTag, setActiveTag] = useState<string | null>(null);
  const [facetCounts, setFacetCounts] = useState<FacetCount[]>([]);
  const [showStats, setShowStats] = useState(false);
  const [subjectivityFilter, setSubjectivityFilter] = useState("all");

  // ─────────────────────────────────────────────────────────────────

  const totalPages = resultCount ? Math.ceil(resultCount / PER_PAGE) : 1;

  const allTags = useMemo(() => {
    if (!results) return [];
    const tags = new Set<string>();
    results.forEach(({ document: doc }) =>
      (doc.tag_list ?? []).forEach((t) => tags.add(t)),
    );
    return Array.from(tags).sort();
  }, [results]);

  const filteredResults = useMemo(() => {
    if (!results) return [];
    return results.filter(({ document: doc }) => {
      const matchPolarity =
        sentimentFilter === "all" || doc.polarity === sentimentFilter;
      const matchSubjectivity =
        subjectivityFilter === "all" || doc.subjectivity === subjectivityFilter;
      const matchTag = !activeTag || (doc.tag_list ?? []).includes(activeTag);
      return matchPolarity && matchSubjectivity && matchTag;
    });
  }, [results, sentimentFilter, subjectivityFilter, activeTag]);

  const hasResults = results !== null && results.length > 0;

  // ── Handlers ──────────────────────────────────────────────────────────────

  async function loadPage(query: string, targetPage: number) {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchResults(query, targetPage);
      setResults(data.hits ?? []);
      setSearchTime(data.search_time_ms);
      setResultCount(data.found);
      setFacetCounts(data.facet_counts ?? []);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
      setResults(null);
    } finally {
      setLoading(false);
    }
  }

  async function handleSearch(query: string) {
    setCurrentQuery(query);
    setSentimentFilter("all");
    setActiveTag(null);
    setSubjectivityFilter("all");
    setShowStats(false);
    setPage(1);
    await loadPage(query, 1);
  }

  async function handlePageChange(newPage: number) {
    setPage(newPage);
    await loadPage(currentQuery, newPage);
  }

  // ── Pagination helper ─────────────────────────────────────────────────────

  function getPageNumbers(current: number, total: number): (number | "…")[] {
    if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);
    if (current <= 4) return [1, 2, 3, 4, 5, "…", total];
    if (current >= total - 3)
      return [1, "…", total - 4, total - 3, total - 2, total - 1, total];
    return [1, "…", current - 1, current, current + 1, "…", total];
  }

  function handleReset() {
    setResults(null);
    setResultCount(null);
    setSearchTime(null);
    setCurrentQuery("");
    setPage(1);
    setSentimentFilter("all");
    setSubjectivityFilter("all");
    setActiveTag(null);
    setFacetCounts([]);
    setShowStats(false);
    setError(null);
  }
  // ── Render ────────────────────────────────────────────────────────────────

  return (
    <div className="min-h-screen bg-white">
      {/* Navbar */}
      <nav className="border-b border-gray-100 px-6 py-3 flex items-center justify-between">
        <button
          onClick={() => {
            handleReset();
          }}
          className="flex items-center gap-2.5 cursor-pointer focus:outline-none"
        >
          <div className="w-8 h-8 rounded-lg flex items-center justify-center">
            <img
              src="/logo.jpg"
              alt="AI/LLM Insights"
              className="h-4 w-auto object-contain"
            />
          </div>
          <span className="text-sm font-semibold text-gray-900">
            AI/LLM Dev Opinion Retrieval System
          </span>
        </button>
        <div className="flex items-center gap-3">
          <span className="text-sm text-gray-400">SC4021 - Group 31</span>
        </div>
      </nav>

      {/* Hero + Search + Empty state */}
      <div
        className={`flex flex-col items-center px-4 transition-all duration-300 ${
          hasResults || loading
            ? "pt-10 pb-8"
            : "justify-center min-h-[calc(100vh-52px)]"
        }`}
      >
        <button
          onClick={() => {
            handleReset();
          }}
          className="flex flex-col items-center mb-0 cursor-pointer"
        >
          <img
            src="/logo.jpg"
            alt="AI/LLM Insights"
            className="mb-4 h-16 w-auto object-contain"
          />
          <h1 className="text-3xl font-bold text-gray-900 mb-8 text-center">
            Dev Opinions on AI/LLM Tools
          </h1>
        </button>
        <SearchBar onSearch={handleSearch} isLoading={loading} />

        {/* Empty state — tucked right below the search bar */}
        {results === null && !loading && !error && (
          <div className="flex flex-col items-center mt-8 text-gray-400">
            <svg
              className="w-10 h-10 mb-2"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              strokeWidth={1.5}
            >
              <circle cx="11" cy="11" r="8" />
              <path d="m21 21-4.35-4.35" />
            </svg>
            <p className="text-sm">Enter a query above to search opinions</p>
          </div>
        )}

        {/* Loading spinner */}
        {loading && (
          <div className="flex justify-center py-20">
            <div className="w-8 h-8 border-4 border-violet-100 border-t-violet-600 rounded-full animate-spin" />
          </div>
        )}

        {/* Error */}
        {error && !loading && (
          <div className="max-w-2xl mx-auto px-4">
            <div className="bg-red-50 border border-red-200 text-red-700 rounded-lg px-4 py-3 text-sm">
              {error}
            </div>
          </div>
        )}

        {/* No results */}
        {results !== null && results.length === 0 && !loading && (
          <div className="text-center py-20">
            <p className="text-sm text-gray-400">
              No results found. Try a different query.
            </p>
          </div>
        )}
      </div>

      {/* Results section */}
      {hasResults && !loading && (
        <div className="max-w-5xl mx-auto px-4 pb-16">
          {/* Stats toggle */}
          <div className="mb-6">
            <button
              onClick={() => setShowStats((v) => !v)}
              className="flex items-center gap-2 px-4 py-2 rounded-lg border border-violet-200
                         bg-violet-50 text-violet-700 text-sm font-medium
                         hover:bg-violet-100 hover:border-violet-300 transition-colors"
            >
              <svg
                className={`w-4 h-4 transition-transform duration-200 ${showStats ? "rotate-90" : ""}`}
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
                strokeWidth={2}
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M9 5l7 7-7 7"
                />
              </svg>
              {showStats ? "Hide Result Statistics" : "Show Result Statistics"}
            </button>
            {showStats && (
              <div className="mt-4">
                <StatsRow
                  hits={results}
                  found={resultCount ?? 0}
                  searchTimeMs={searchTime ?? 0}
                  facetCounts={facetCounts}
                />
              </div>
            )}
          </div>

          <div className="flex gap-6">
            {/* Sidebar */}
            <div className="w-44 shrink-0">
              <div className="bg-white border border-gray-100 rounded-2xl p-4 shadow-sm space-y-6">
                <div>
                  <p className="text-xs font-semibold text-gray-400 tracking-widest uppercase mb-2">
                    Sentiment
                  </p>
                  <div className="space-y-0.5">
                    {(["all", "positive", "negative"] as const).map((s) => (
                      <button
                        key={s}
                        onClick={() => setSentimentFilter(s)}
                        className={`w-full text-left px-3 py-1.5 rounded-lg text-sm transition-colors ${
                          sentimentFilter === s
                            ? "bg-violet-50 text-violet-700 font-medium"
                            : "text-gray-600 hover:bg-gray-50"
                        }`}
                      >
                        {s.charAt(0).toUpperCase() + s.slice(1)}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Subjectivity filter */}
                <div>
                  <p className="text-xs font-semibold text-gray-400 tracking-widest uppercase mb-2">
                    Subjectivity
                  </p>
                  <div className="space-y-0.5">
                    {(["all", "subjective", "objective"] as const).map((s) => (
                      <button
                        key={s}
                        onClick={() => setSubjectivityFilter(s)}
                        className={`w-full text-left px-3 py-1.5 rounded-lg text-sm transition-colors ${
                          subjectivityFilter === s
                            ? "bg-violet-50 text-violet-700 font-medium"
                            : "text-gray-600 hover:bg-gray-50"
                        }`}
                      >
                        {s.charAt(0).toUpperCase() + s.slice(1)}
                      </button>
                    ))}
                  </div>
                </div>

                {allTags.length > 0 && (
                  <div>
                    <p className="text-xs font-semibold text-gray-400 tracking-widest uppercase mb-2">
                      Tags
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {allTags.map((tag) => (
                        <button
                          key={tag}
                          onClick={() =>
                            setActiveTag(activeTag === tag ? null : tag)
                          }
                          className={`text-xs px-2 py-0.5 rounded-md transition-colors ${
                            activeTag === tag
                              ? "bg-violet-100 text-violet-700 font-medium"
                              : "bg-gray-100 text-gray-600 hover:bg-gray-200"
                          }`}
                        >
                          {tag}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Results grid */}
            <div className="flex-1 min-w-0">
              {/* Stats bar */}
              <div className="flex items-center justify-between mb-4 px-0.5">
                <p className="text-sm text-gray-400">
                  Showing {(page - 1) * PER_PAGE + 1}–
                  {Math.min(page * PER_PAGE, resultCount ?? 0)} of {resultCount}{" "}
                  results
                </p>
                {searchTime !== null && (
                  <p className="text-xs text-gray-400 flex items-center gap-1">
                    <svg
                      className="w-3.5 h-3.5"
                      fill="none"
                      viewBox="0 0 24 24"
                      stroke="currentColor"
                      strokeWidth={2}
                    >
                      <circle cx="12" cy="12" r="10" />
                      <polyline points="12 6 12 12 16 14" />
                    </svg>
                    {searchTime}ms
                  </p>
                )}
              </div>

              {filteredResults.length === 0 ? (
                <p className="text-sm text-gray-400 py-8 text-center">
                  No results match the current filter.
                </p>
              ) : (
                <div className="grid grid-cols-2 gap-3">
                  {filteredResults.map((hit, i) => (
                    <ResultCard key={`${hit.document.id}-${i}`} hit={hit} />
                  ))}
                </div>
              )}

              {/* Pagination */}
              {totalPages > 1 && (
                <div className="flex items-center justify-center gap-1 mt-8">
                  {/* Prev */}
                  <button
                    onClick={() => handlePageChange(page - 1)}
                    disabled={page === 1}
                    className="px-3 py-1.5 rounded-lg text-sm text-gray-600 hover:bg-gray-100
                               disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
                  >
                    ←
                  </button>

                  {/* Page numbers */}
                  {getPageNumbers(page, totalPages).map((p, i) =>
                    p === "…" ? (
                      <span
                        key={`ellipsis-${i}`}
                        className="px-2 py-1.5 text-sm text-gray-400"
                      >
                        …
                      </span>
                    ) : (
                      <button
                        key={p}
                        onClick={() => handlePageChange(p)}
                        className={`w-8 h-8 rounded-lg text-sm transition-colors ${
                          page === p
                            ? "bg-violet-600 text-white font-medium"
                            : "text-gray-600 hover:bg-gray-100"
                        }`}
                      >
                        {p}
                      </button>
                    ),
                  )}

                  {/* Next */}
                  <button
                    onClick={() => handlePageChange(page + 1)}
                    disabled={page === totalPages}
                    className="px-3 py-1.5 rounded-lg text-sm text-gray-600 hover:bg-gray-100
                               disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
                  >
                    →
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
