/*
 * SC4021
 * dev.to Scraper
 * SearXNG Crawler
*/

use backoff::ExponentialBackoff;
use backoff::future::retry;
use log::info;
use rand::rng;
use rand::seq::SliceRandom;
use serde::Deserialize;
use std::collections::{HashMap, HashSet, VecDeque};
use urlencoding;

/// SearXNG search result
#[derive(Deserialize)]
pub struct SearXNGResult {
    pub url: String,
    pub parsed_url: Vec<String>,
    pub score: f64,
}

/// SearXNG search response.
#[derive(Deserialize)]
pub struct SearXNGResponse {
    pub results: Vec<SearXNGResult>,
    pub suggestions: Vec<String>,
}

/// Crawl result containing URL and associated query.
pub struct CrawlResult {
    /// Article URL
    pub url: String,
    /// Direct Query used to search the article
    pub query: String,
    /// Origin query used to derive the direct query used to search for the article.
    pub origin: String,
}

/// Collection of crawled URLs mapped by their URL string to CrawlResult metadata.
type CrawlResults = HashMap<String, CrawlResult>;

/// Configuration for crawling URLs using SearXNG search.
pub struct CrawlConfig<'a> {
    /// Initial search queries to start crawling from.
    pub queries: &'a [&'a str],
    /// Maximum number of unique URLs to collect.
    pub n_urls: usize,
    /// Domain filter for search results (e.g., "dev.to").
    pub domain: &'a str,
    /// Minimum search result score threshold for inclusion.
    pub min_score: f64,
}

/// SearXNG client & crawler for searching & crawling for URLs.
pub struct SearXNG {
    pub searxng_api: String,
}
impl SearXNG {
    // Searches SearXNG for the given query and returns the search results.
    // Applies "site:" filter for the given domain when searching
    pub async fn search(&self, query: &str, domain: &str) -> reqwest::Result<SearXNGResponse> {
        let results = reqwest::get(format!(
            "{}/search?q={}&format=json",
            self.searxng_api,
            urlencoding::encode(&format!("site:{} {}", domain, query)),
        ))
        .await?
        .error_for_status()?
        .json::<SearXNGResponse>()
        .await?;
        Ok(results)
    }

    /// Crawls for unique URLs on the given starting topics searching query,
    /// Recursively explores and search engine query suggestions to crawl for more URLs
    /// Filters URLs by domain and minimum score threshold.
    /// Stops crawling when n_urls unique URLs have been found.
    pub async fn crawl<'a>(&self, config: CrawlConfig<'a>) -> reqwest::Result<CrawlResults> {
        // crawl using BFS algorithm
        let mut results: CrawlResults = HashMap::with_capacity(config.n_urls);

        // queue of queries to process as a tuple of (query, level,origin_query)
        let mut queries: VecDeque<(String, &str)> = VecDeque::from(
            config
                .queries
                .iter()
                .map(|s| (s.to_string(), *s))
                .collect::<Vec<(String, &str)>>(),
        );

        // already queried
        let mut queried = HashSet::<String>::new();

        while results.len() < config.n_urls && queries.len() > 0 {
            // next level of queries to explore in BFS
            let mut next_queries: Vec<(String, &str)> = Vec::new();

            while results.len() < config.n_urls && queries.len() > 0 {
                let (query, origin) = queries.pop_front().unwrap();
                // skip duplicate queries already searched
                if queried.contains(&query) {
                    continue;
                }

                // search for given query
                // backoff retry on failure to reduce scraping load
                let response = retry(ExponentialBackoff::default(), async || {
                    Ok(self.search(&query, config.domain).await?)
                })
                .await?;

                // extract newly scraped urls from results
                let n_remaining = config.n_urls - results.len();
                let new_results: Vec<(String, CrawlResult)> = response
                    .results
                    .into_iter()
                    .filter(|result|
                            // verify URL is from the given domain
                            result.parsed_url[1].contains(config.domain) &&
                            // verify result score is above min threshold
                            result.score >= config.min_score  &&
                            // verify result url not already crawled
                            !results.contains_key(&result.url))
                    // ensure that we don't exceed remaining urls needed to hit n_urls
                    .take(n_remaining)
                    // append new results
                    .map(|res| {
                        (
                            res.url.to_string(),
                            CrawlResult {
                                url: res.url,
                                query: query.clone(),
                                origin: origin.to_string(),
                            },
                        )
                    })
                    .collect();

                // mark query as queried
                queried.insert(query.to_string());

                // add new suggestions to next level of queries
                next_queries.extend(
                    response
                        .suggestions
                        .into_iter()
                        .filter(|s| !queried.contains(s))
                        .map(|s| (s, origin))
                        .take(n_remaining - new_results.len()),
                );

                info!(
                    "SearXNG: crawled n_urls={} total_urls={} query='{}' ",
                    new_results.len(),
                    results.len() + new_results.len(),
                    query,
                );

                // append new results
                results.extend(new_results);
            }

            // enquire next level of queries in random order to ensure
            // even exploration of the query suggestion tree
            next_queries.shuffle(&mut rng());
            queries.extend(next_queries);
        }
        Ok(results)
    }
}
