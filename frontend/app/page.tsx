"use client";

import { useState, useMemo } from "react";
import SearchBar from "@/components/SearchBar";
import ResultCard from "@/components/ResultCard";
import { fetchResults, PER_PAGE } from "@/lib/search";
import type { SearchHit } from "@/types/search";
import StatsRow from "@/components/StatsRow";

export default function Home() {
  const [results, setResults]                 = useState<SearchHit[] | null>(null);
  const [loading, setLoading]                 = useState(false);
  const [loadingMore, setLoadingMore]         = useState(false);
  const [error, setError]                     = useState<string | null>(null);
  const [searchTime, setSearchTime]           = useState<number | null>(null);
  const [resultCount, setResultCount]         = useState<number | null>(null);
  const [currentQuery, setCurrentQuery]       = useState("");
  const [page, setPage]                       = useState(1);
  const [hasMore, setHasMore]                 = useState(false);
  const [sentimentFilter, setSentimentFilter] = useState("all");
  const [activeTag, setActiveTag]             = useState<string | null>(null);

  // ── Handlers ──────────────────────────────────────────────────────────────

  async function handleSearch(query: string) {
    setLoading(true);
    setError(null);
    setCurrentQuery(query);
    setSentimentFilter("all");
    setActiveTag(null);
    setPage(1);
    try {
      const data = await fetchResults(query, 1);
      const hits = data.hits ?? [];
      setResults(hits);
      setSearchTime(data.search_time_ms);
      setResultCount(data.found);
      setHasMore(hits.length === PER_PAGE);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
      setResults(null);
    } finally {
      setLoading(false);
    }
  }

  async function handleLoadMore() {
    const nextPage = page + 1;
    setLoadingMore(true);
    try {
      const data = await fetchResults(currentQuery, nextPage);
      const newHits = data.hits ?? [];
      setResults((prev) => [...(prev ?? []), ...newHits]);
      setPage(nextPage);
      setHasMore(newHits.length === PER_PAGE);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load more.");
    } finally {
      setLoadingMore(false);
    }
  }

  // ── Derived data ──────────────────────────────────────────────────────────

  const allTags = useMemo(() => {
    if (!results) return [];
    const tags = new Set<string>();
    results.forEach(({ document: doc }) => (doc.tag_list ?? []).forEach((t) => tags.add(t)));
    return Array.from(tags).sort();
  }, [results]);

  const filteredResults = useMemo(() => {
    if (!results) return [];
    return results.filter(({ document: doc }) => {
      const matchPolarity = sentimentFilter === "all" || doc.polarity === sentimentFilter;
      const matchTag = !activeTag || (doc.tag_list ?? []).includes(activeTag);
      return matchPolarity && matchTag;
    });
  }, [results, sentimentFilter, activeTag]);

  const hasResults = results !== null && results.length > 0;

  // ── Render ────────────────────────────────────────────────────────────────

  return (
    <div className="min-h-screen bg-white">

      {/* Navbar */}
      <nav className="border-b border-gray-100 px-6 py-3 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-violet-100 flex items-center justify-center">
            <svg className="w-4 h-4 text-violet-600" viewBox="0 0 24 24" fill="currentColor">
              <path d="M13 2L3 14h9l-1 8 10-12h-9l1-8z" />
            </svg>
          </div>
          <span className="text-sm font-semibold text-gray-900">AI/LLM Insights</span>
        </div>
        <div className="flex items-center gap-3">
          {resultCount !== null && (
            <span className="text-sm text-gray-400">{resultCount} opinions indexed</span>
          )}
          <button
            className="p-1.5 rounded-md hover:bg-gray-100 text-gray-400 transition-colors"
            aria-label="Toggle view"
          >
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <line x1="8"  y1="6"  x2="21" y2="6"  />
              <line x1="8"  y1="12" x2="21" y2="12" />
              <line x1="8"  y1="18" x2="21" y2="18" />
              <line x1="3"  y1="6"  x2="3.01" y2="6"  />
              <line x1="3"  y1="12" x2="3.01" y2="12" />
              <line x1="3"  y1="18" x2="3.01" y2="18" />
            </svg>
          </button>
        </div>
      </nav>

      {/* Hero + Search */}
      <div
        className={`flex flex-col items-center px-4 transition-all duration-300 ${
          hasResults || loading
            ? "pt-10 pb-8"
            : "justify-center min-h-[calc(100vh-52px)]"
        }`}
      >
        <h1 className="text-3xl font-bold text-gray-900 mb-2 text-center">
          Dev Opinions on AI/LLM Tools
        </h1>
        <p className="text-gray-500 text-sm mb-8 text-center">
          Exploring developer sentiment across roles — speed, quality, and real-world usage.
        </p>
        <SearchBar onSearch={handleSearch} isLoading={loading} />
      </div>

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

      {/* Empty state — before any search */}
      {results === null && !loading && !error && (
        <div className="flex flex-col items-center py-16">
          <svg
            className="w-12 h-12 mb-3 text-gray-200"
            fill="none" viewBox="0 0 24 24"
            stroke="currentColor" strokeWidth={1.5}
          >
            <circle cx="11" cy="11" r="8" />
            <path d="m21 21-4.35-4.35" />
          </svg>
          <p className="text-sm text-gray-400">Enter a query above to search opinions</p>
        </div>
      )}

      {/* No results */}
      {results !== null && results.length === 0 && !loading && (
        <div className="text-center py-20">
          <p className="text-sm text-gray-400">No results found. Try a different query.</p>
        </div>
      )}

      {/* Results section */}
      {hasResults && !loading && (
        <div className="max-w-5xl mx-auto px-4 pb-16">

          {/* ── Stats row ── */}
          <StatsRow
            hits={results}
            found={resultCount ?? 0}
            searchTimeMs={searchTime ?? 0}
          />

          <div className="flex gap-6">

            {/* ── Left Sidebar ── */}
            <div className="w-44 shrink-0">
              <div className="bg-white border border-gray-100 rounded-2xl p-4 shadow-sm space-y-6">

                {/* Polarity filter */}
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

                {/* Tags filter */}
                {allTags.length > 0 && (
                  <div>
                    <p className="text-xs font-semibold text-gray-400 tracking-widest uppercase mb-2">
                      Tags
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {allTags.map((tag) => (
                        <button
                          key={tag}
                          onClick={() => setActiveTag(activeTag === tag ? null : tag)}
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

            {/* ── Results grid ── */}
            <div className="flex-1 min-w-0">

              {/* Stats bar */}
              <div className="flex items-center justify-between mb-4 px-0.5">
                <p className="text-sm text-gray-400">
                  {filteredResults.length} result{filteredResults.length !== 1 ? "s" : ""}
                </p>
                {searchTime !== null && (
                  <p className="text-xs text-gray-400 flex items-center gap-1">
                    <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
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
                <>
                  <div className="grid grid-cols-2 gap-3">
                    {filteredResults.map((hit, i) => (
                      <ResultCard key={`${hit.document.id}-${i}`} hit={hit} />
                    ))}
                  </div>

                  {/* Load more */}
                  {hasMore && (
                    <div className="flex justify-center mt-8">
                      <button
                        onClick={handleLoadMore}
                        disabled={loadingMore}
                        className="px-6 py-2.5 rounded-full border border-gray-200 bg-white text-sm
                                   font-medium text-gray-600 shadow-sm hover:bg-gray-50
                                   hover:border-gray-300 disabled:opacity-50 disabled:cursor-not-allowed
                                   transition-colors flex items-center gap-2"
                      >
                        {loadingMore ? (
                          <>
                            <span className="w-4 h-4 border-2 border-gray-300 border-t-violet-600 rounded-full animate-spin" />
                            Loading…
                          </>
                        ) : "Load more"}
                      </button>
                    </div>
                  )}

                  {!hasMore && filteredResults.length > PER_PAGE && (
                    <p className="text-center text-xs text-gray-400 mt-8">
                      All {resultCount} results loaded
                    </p>
                  )}
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}