/*
 * SC4021
 * dev.to Scraper
*/

use clap::Parser;
use devto::dataset::write_dataset;
use devto::devto_api::DevTo;
use devto::searxng::{CrawlConfig, SearXNG};
use std::collections::HashMap;
use std::path::PathBuf;

/// Classification of search queries by desired sentiment.
#[derive(Debug)]
pub enum QueryClass {
    /// Subjective positive sentiment
    SubjectivePositive,
    /// Subjective negative sentiment
    SubjectiveNegative,
    /// Objective/factual content
    SubjectiveObjective,
}
impl std::fmt::Display for QueryClass {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        match self {
            QueryClass::SubjectivePositive => f.write_str("subjective_positive"),
            QueryClass::SubjectiveNegative => f.write_str("subjective_negative"),
            QueryClass::SubjectiveObjective => f.write_str("subjective_objective"),
        }
    }
}

/// Returns the initial search queries with their sentiment classifications.
///
/// # Returns
///
/// A HashMap mapping query strings to their `QueryClass` sentiment category.
pub fn queries() -> HashMap<&'static str, QueryClass> {
    HashMap::from([
        (
            "developer enthusiasm LLM tools",
            QueryClass::SubjectivePositive,
        ),
        (
            "software engineer satisfaction AI assistants",
            QueryClass::SubjectivePositive,
        ),
        (
            "positive experiences LLM coding tools",
            QueryClass::SubjectivePositive,
        ),
        (
            "benefits perceived AI-assisted programming",
            QueryClass::SubjectivePositive,
        ),
        (
            "developer concerns LLM adoption",
            QueryClass::SubjectiveNegative,
        ),
        (
            "software engineer skepticism AI coding tools",
            QueryClass::SubjectiveNegative,
        ),
        (
            "risks of LLM in programming",
            QueryClass::SubjectiveNegative,
        ),
        (
            "LLM adoption challenges software engineers",
            QueryClass::SubjectiveNegative,
        ),
        (
            "LLM software engineering workflow",
            QueryClass::SubjectiveObjective,
        ),
        (
            "AI coding tools best practices",
            QueryClass::SubjectiveObjective,
        ),
        (
            "AI-assisted software development techniques",
            QueryClass::SubjectiveObjective,
        ),
        (
            "LLM code generation guidelines",
            QueryClass::SubjectiveObjective,
        ),
        (
            "AI impact productivity software development",
            QueryClass::SubjectiveObjective,
        ),
        (
            "LLM adoption metrics software engineers",
            QueryClass::SubjectiveObjective,
        ),
        (
            "benefits of AI programming",
            QueryClass::SubjectiveObjective,
        ),
        (
            "LLM software engineer survey results",
            QueryClass::SubjectiveObjective,
        ),
    ])
}

/// SC4021 Group Project: "Developer Opinion on Gen AI" dev.to Dataset Scraper.
/// Scrapes n_samples articles from dev.to API by:
/// 1. Searching SearXNG for dev.to artcles matching the topic.
/// 2. Fetching article content from the dev.to API.
/// Writes scrapped content to out.json as JSON lines. Appends to the output file if it already exists.
#[derive(Parser)]
#[command(version, about)]
struct Cli {
    /// dev.to API base URL to scrape from
    #[arg(short, long, default_value = "https://dev.to/api")]
    devto_api: String,

    /// SearXNG API base URL to search for dev.to articles to scrape
    #[arg(short, long, default_value = "http://localhost:8080")]
    seaxng_api: String,

    /// Number of articles to scrape
    #[arg(short, long, default_value_t = 10000)]
    n_samples: usize,

    /// Minimum SearXNG result score threshold that results have to match
    /// to be considered for scraping. This is to filter out low quality search results.
    #[arg(short, long, default_value_t = 0.0)]
    min_score: f64,

    /// Output path to write the scraped dataset.
    #[arg(short, long, default_value = "out.json")]
    output: PathBuf,
}

/// Main entry point for the dev.to scraper.
///
/// Parses CLI arguments, crawls dev.to articles via SearXNG,
/// creates output directories, and fetches article content.
#[tokio::main]
async fn main() {
    // setup env logger as default logging implementation
    env_logger::init();

    let cli = Cli::parse();

    // create SearXNG client and crawl for dev.to articles
    let search = SearXNG {
        searxng_api: cli.seaxng_api,
    };
    let results = search
        .crawl(CrawlConfig {
            queries: queries().keys().map(|s| *s).collect::<Vec<_>>().as_slice(),
            n_urls: cli.n_samples,
            domain: "dev.to",
            min_score: cli.min_score,
        })
        .await
        .unwrap_or_else(|e| {
            panic!("Failed to crawl for dev.to articles via SearXNG: err={}", e);
        });

    // write dataset to output directory
    // use dev.to API client to fetch article content / comments
    let devto_api = DevTo::new(cli.devto_api);
    write_dataset(&results, &devto_api, &cli.output)
        .await
        .unwrap_or_else(|e| {
            panic!("Failed to write dataset: err={}", e);
        });
}
