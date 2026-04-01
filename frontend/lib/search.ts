import type { SearchResponse } from "@/types/search";

const BASE_URL = process.env.NEXT_PUBLIC_SEARCH_URL!;
const API_KEY = process.env.NEXT_PUBLIC_TYPESENSE_API_KEY!;

export const PER_PAGE = 20;

export async function fetchResults(
  query: string,
  page: number = 1,
  sortBy?: string
): Promise<SearchResponse> {
  const params = new URLSearchParams({
    q: query,
    query_by: "chunk_text",
    page: String(page),
    per_page: String(PER_PAGE),
  });

  if (sortBy) params.set("sort_by", sortBy);

  const res = await fetch(`${BASE_URL}?${params.toString()}`, {
    headers: { "X-TYPESENSE-API-KEY": API_KEY },
  });

  if (!res.ok) {
    throw new Error(`Search failed: ${res.status} ${res.statusText}`);
  }

  return res.json() as Promise<SearchResponse>;
}