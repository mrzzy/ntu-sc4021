import type { SearchResponse } from "@/types/search";

const BASE_URL = process.env.NEXT_PUBLIC_SEARCH_URL!;
const API_KEY = process.env.NEXT_PUBLIC_TYPESENSE_API_KEY!;

export const PER_PAGE = 20;

export interface SearchFilters {
  polarity?: "positive" | "negative";
  subjectivity?: "subjective" | "objective";
  tag?: string;
  dateFrom?: number;
  dateTo?: number;
}

export async function fetchResults(
  query: string,
  page: number = 1,
  filters: SearchFilters = {},
): Promise<SearchResponse> {
  const clauses: string[] = [];

  if (filters.polarity) clauses.push(`polarity:=${filters.polarity}`);
  if (filters.subjectivity)
    clauses.push(`subjectivity:=${filters.subjectivity}`);
  if (filters.tag) clauses.push(`tag_list:=${filters.tag}`);
  if (filters.dateFrom) clauses.push(`created_at:>=${filters.dateFrom}`);
  if (filters.dateTo) clauses.push(`created_at:<=${filters.dateTo}`);

  const params = new URLSearchParams({
    q: query,
    query_by: "chunk_text",
    page: String(page),
    per_page: String(PER_PAGE),
    facet_by: "polarity,subjectivity,tag_list",
  });

  if (clauses.length > 0) {
    params.set("filter_by", clauses.join(" && "));
  }

  const res = await fetch(`${BASE_URL}?${params.toString()}`, {
    headers: { "X-TYPESENSE-API-KEY": API_KEY },
  });

  if (!res.ok)
    throw new Error(`Search failed: ${res.status} ${res.statusText}`);
  return res.json() as Promise<SearchResponse>;
}
