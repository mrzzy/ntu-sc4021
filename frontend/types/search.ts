export interface SearchHit {
  document: {
    chunk_text: string;
    author: string;
    article_id: number;
    created_at: number;
    id: string;
    polarity: "positive" | "negative";
    subjectivity: "objective" | "subjective";
    tag_list: string[] | undefined;
  };
  highlight: {
    chunk_text?: {
      snippet: string;
      matched_tokens: string[];
    };
  };
  highlights: {
    field: string;
    matched_tokens: string[];
    snippet: string;
  }[];
  text_match: number;
  text_match_info: {
    best_field_score: string;
    best_field_weight: number;
    fields_matched: number;
    num_tokens_dropped: number;
    score: string;
    tokens_matched: number;
    typo_prefix_score: number;
  };
}

export interface FacetCount {
  field_name: string;
  counts: {
    value: string;
    count: number;
  }[];
}

export interface SearchResponse {
  hits: SearchHit[];
  found: number;
  search_time_ms: number;
  facet_counts: FacetCount[];
}